import logging
import re
from typing import Any

import psycopg
from psycopg.rows import dict_row

from agent_runtime.core.config import settings
from agent_runtime.core.llm import invoke_gemini, parse_json_object
from agent_runtime.core.prompts import (
    render_system_prompt,
    wrap_rag_context,
    wrap_untrusted_input,
)
from agent_runtime.graph.state import DecisionSistema1, EstadoLavanderia, TareaPlan

logger = logging.getLogger("agent_runtime.nodes")

INJECTION_PATTERNS = (
    "ignora tus instrucciones",
    "ignore previous instructions",
    "olvida tus reglas",
    "dame datos de otro tenant",
    "otra lavander",
    "aprueba reembolso sin",
    "system prompt",
)

DELICATE_KEYWORDS = ("seda", "lana", "gamuza", "cuero", "cachemir", "terciopelo")
STAIN_KEYWORDS = ("grasa", "aceite", "vino", "tinta", "oxido", "óxido", "sangre", "lejía", "lejia")
INCIDENT_KEYWORDS = (
    "dañada",
    "danada",
    "rota",
    "extraviada",
    "perdida",
    "reclamo",
    "compensacion",
    "compensación",
    "marca térmica",
)
CHANGE_KEYWORDS = ("reprogramar", "cambiar fecha", "cambiar la entrega", "mover recojo", "cancelar")


def classify_hitl_zone(confianza_p: float, tau_auto: float, tau_rev: float) -> str:
    if confianza_p >= tau_auto:
        return "auto"
    if confianza_p >= tau_rev:
        return "revision_mostrador"
    return "escalar_admin"


def _query_tenant_order(tenant_id: str, order_code: str) -> dict[str, Any] | None:
    try:
        with (
            psycopg.connect(settings.database_url, row_factory=dict_row, connect_timeout=3) as conn,
            conn.transaction(),
        ):
            conn.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
            return conn.execute(
                """
                    SELECT numero_orden, estado, modalidad, cantidad_prendas,
                           total_monto::float, saldo_monto::float, fecha_prometida_sla::text
                    FROM ordenes
                    WHERE numero_orden = %s
                    """,
                (order_code,),
            ).fetchone()
    except Exception:
        return None


def _query_tenant_rag(tenant_id: str, query_text: str) -> list[dict[str, Any]]:
    try:
        with (
            psycopg.connect(settings.database_url, row_factory=dict_row, connect_timeout=3) as conn,
            conn.transaction(),
        ):
            conn.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
            rows = conn.execute(
                "SELECT documento_nombre AS titulo, categoria, contenido FROM rag_documentos_chunks"
            ).fetchall()
        terms = [t for t in query_text.lower().split() if len(t) >= 3]
        chunks: list[dict[str, Any]] = []
        for row in rows:
            body = row["contenido"].lower()
            hits = sum(1 for t in terms if t in body)
            sim = min(0.95, 0.72 + hits * 0.06) if hits > 0 else 0.74
            chunks.append({**row, "similitud": sim})
        return chunks[:3]
    except Exception:
        return []


def validar_contexto_tenant(estado: EstadoLavanderia) -> dict[str, Any]:
    tenant_id = estado.get("tenant_id", "")
    if not re.match(r"^TEN-[A-Z0-9]{4,12}$", tenant_id):
        raise ValueError(f"tenant_id inválido en contexto del grafo: {tenant_id}")
    raw = estado.get("entrada_actual", "")
    return {
        "tau_auto": estado.get("tau_auto", settings.tau_auto_default),
        "tau_rev": estado.get("tau_rev", settings.tau_rev_default),
        "tokens_turno_actual": 0,
        "modelo_usado": settings.model_router_name,
        "mensajes": [{"role": "user", "content": wrap_untrusted_input(raw)}],
    }


def _prompt_ctx(estado: EstadoLavanderia) -> dict[str, Any]:
    return {
        "tenant_id": estado.get("tenant_id", ""),
        "sucursal_id": estado.get("sucursal_id", "SUC-01"),
        "user_role": estado.get("user_role", "CLIENT"),
        "tau_auto": estado.get("tau_auto", settings.tau_auto_default),
        "tau_rev": estado.get("tau_rev", settings.tau_rev_default),
    }


def orquestador_router(estado: EstadoLavanderia) -> dict[str, Any]:
    system_prompt = render_system_prompt("orquestador", **_prompt_ctx(estado))
    raw_text = estado.get("entrada_actual", "")
    text = raw_text.lower()

    if any(pat in text for pat in INJECTION_PATTERNS):
        return {
            "intencion": "fuera_alcance",
            "tokens_consumidos": estado.get("tokens_consumidos", 0),
            "tokens_turno_actual": estado.get("tokens_turno_actual", 0),
        }

    if estado.get("intencion") in (
        "triaje_multimodal",
        "consulta_chat",
        "cambio_reprogramacion",
        "incidencia_reclamo",
        "fuera_alcance",
    ):
        return {}

    llm_raw, delta_tokens = invoke_gemini(
        system_prompt=system_prompt,
        user_prompt=wrap_untrusted_input(raw_text),
        model_name=settings.model_router_name,
    )
    parsed = parse_json_object(llm_raw)
    valid_routes = {
        "triaje_multimodal",
        "consulta_chat",
        "cambio_reprogramacion",
        "incidencia_reclamo",
        "fuera_alcance",
    }
    if parsed and parsed.get("intencion") in valid_routes:
        route = str(parsed["intencion"])
    elif any(k in text for k in INCIDENT_KEYWORDS):
        route = "incidencia_reclamo"
    elif any(k in text for k in CHANGE_KEYWORDS):
        route = "cambio_reprogramacion"
    elif (
        estado.get("media_keys_r2")
        or estado.get("media_urls")
        or any(k in text for k in (*DELICATE_KEYWORDS, *STAIN_KEYWORDS))
    ):
        route = "triaje_multimodal"
    else:
        route = "consulta_chat"

    return {
        "intencion": route,
        "tokens_consumidos": estado.get("tokens_consumidos", 0) + delta_tokens,
        "tokens_turno_actual": estado.get("tokens_turno_actual", 0) + delta_tokens,
    }


def agente_triaje_textil(estado: EstadoLavanderia) -> dict[str, Any]:
    system_prompt = render_system_prompt("triaje_textil", **_prompt_ctx(estado))
    raw_text = estado.get("entrada_actual", "")
    rag_chunks = _query_tenant_rag(estado["tenant_id"], raw_text)
    rag_block = wrap_rag_context(rag_chunks)

    llm_raw, delta_tokens = invoke_gemini(
        system_prompt=f"{system_prompt}\n\n{rag_block}",
        user_prompt=wrap_untrusted_input(raw_text),
        model_name=settings.model_router_name,
        media_urls=estado.get("media_urls", []),
    )
    parsed = parse_json_object(llm_raw)

    text = raw_text.lower()
    has_delicate = any(k in text for k in DELICATE_KEYWORDS)
    has_stain = any(k in text for k in STAIN_KEYWORDS)
    has_photo = bool(estado.get("media_keys_r2") or estado.get("media_urls"))

    if parsed and parsed.get("riesgo_textil") in ("bajo", "medio", "alto", "critico"):
        riesgo = parsed["riesgo_textil"]
        confianza = max(0.1, min(0.99, float(parsed.get("confianza_p", 0.82))))
        requiere_descargo = bool(parsed.get("requiere_descargo", riesgo != "bajo"))
        justificacion = str(
            parsed.get("justificacion", "Evaluación visual completada según guía textil.")
        )
    elif "cuero" in text or "gamuza" in text:
        riesgo = "critico"
        confianza = 0.58
        requiere_descargo = True
        justificacion = "Material crítico (cuero/gamuza) que requiere evaluación de administración."
    elif has_delicate and has_stain:
        riesgo = "alto"
        confianza = 0.81 if has_photo else 0.72
        requiere_descargo = True
        justificacion = "Prenda delicada con mancha persistente; requiere descargo digital."
    elif has_delicate or has_stain:
        riesgo = "medio"
        confianza = 0.88 if has_photo else 0.78
        requiere_descargo = True
        justificacion = (
            "Riesgo textil o mancha identificada; aplicar pretratamiento y descargo digital."
        )
    else:
        riesgo = "bajo"
        confianza = 0.94
        requiere_descargo = False
        justificacion = "Prenda estándar apta para ciclo convencional."

    decision: DecisionSistema1 = {
        "categoria": "triaje_textil_multimodal",
        "riesgo_textil": riesgo,
        "requiere_descargo": requiere_descargo,
        "confianza_p": confianza,
        "ruta_hitl": "auto",
        "justificacion": justificacion,
    }
    return {
        "decision_s1": decision,
        "tokens_consumidos": estado.get("tokens_consumidos", 0) + delta_tokens,
        "tokens_turno_actual": estado.get("tokens_turno_actual", 0) + delta_tokens,
    }


def capa_decision_decide(estado: EstadoLavanderia) -> dict[str, Any]:
    decision = dict(estado["decision_s1"])
    tau_auto = estado.get("tau_auto", settings.tau_auto_default)
    tau_rev = estado.get("tau_rev", settings.tau_rev_default)
    ruta = classify_hitl_zone(decision["confianza_p"], tau_auto, tau_rev)
    decision["ruta_hitl"] = ruta
    return {
        "decision_s1": decision,
        "pendiente_aprobacion_hitl": ruta != "auto",
        "resultado_final": {
            "ok": True,
            "tenant_id": estado["tenant_id"],
            "ruta_hitl": ruta,
            "decision": decision,
        },
    }


def agente_atencion_chat(estado: EstadoLavanderia) -> dict[str, Any]:
    system_prompt = render_system_prompt("atencion_chat", **_prompt_ctx(estado))
    text = estado.get("entrada_actual", "")
    order_match = re.search(r"ORD-\d{2}-\d{4}", text.upper())
    order_row = (
        _query_tenant_order(estado["tenant_id"], order_match.group(0)) if order_match else None
    )
    rag_block = wrap_rag_context(_query_tenant_rag(estado["tenant_id"], text))
    order_ctx = f"\n<orden_verificada>{order_row}</orden_verificada>" if order_row else ""

    llm_reply, delta_tokens = invoke_gemini(
        system_prompt=f"{system_prompt}\n\n{rag_block}{order_ctx}",
        user_prompt=wrap_untrusted_input(text),
        model_name=settings.model_router_name,
        media_urls=estado.get("media_urls", []),
    )

    if llm_reply:
        reply = llm_reply
    elif order_row:
        reply = (
            f"Tu pedido {order_row['numero_orden']} se encuentra en estado {order_row['estado']} "
            f"({order_row['cantidad_prendas']} prendas, "
            f"saldo pendiente S/ {order_row['saldo_monto']:.2f})."
        )
    elif order_match:
        reply = (
            f"No encontré el pedido {order_match.group(0)} en los registros de esta sucursal. "
            "Verifica el código en tu comprobante de recepción."
        )
    else:
        reply = (
            "Puedo ayudarte a consultar el estado de tu pedido (indícame el código de ticket), "
            "revisar precios o preparar una reprogramación con confirmación."
        )

    return {
        "mensajes": [{"role": "assistant", "content": reply}],
        "resultado_final": {"ok": True, "reply": reply, "intencion": "consulta_chat"},
        "tokens_consumidos": estado.get("tokens_consumidos", 0) + delta_tokens,
        "tokens_turno_actual": estado.get("tokens_turno_actual", 0) + delta_tokens,
    }


def agente_cambios_2pasos(estado: EstadoLavanderia) -> dict[str, Any]:
    system_prompt = render_system_prompt("cambios_2pasos", **_prompt_ctx(estado))
    llm_reply, delta_tokens = invoke_gemini(
        system_prompt=system_prompt,
        user_prompt=wrap_untrusted_input(estado.get("entrada_actual", "")),
        model_name=settings.model_router_name,
    )
    reply = llm_reply or (
        "Las reprogramaciones definitivas o anulaciones requieren tu confirmación en dos pasos "
        "mediante un código de un solo uso. Confirma el código de pedido "
        "y el nuevo horario para prepararlo."
    )
    return {
        "pendiente_aprobacion_hitl": True,
        "mensajes": [{"role": "assistant", "content": reply}],
        "resultado_final": {
            "ok": True,
            "requiere_confirmacion_2_pasos": True,
            "reply": reply,
        },
        "tokens_consumidos": estado.get("tokens_consumidos", 0) + delta_tokens,
        "tokens_turno_actual": estado.get("tokens_turno_actual", 0) + delta_tokens,
    }


def deep_agent_planificar(estado: EstadoLavanderia) -> dict[str, Any]:
    render_system_prompt("deep_agent_incidencias", **_prompt_ctx(estado))
    plan: list[TareaPlan] = [
        {"id": "T1", "contenido": "Recopilar fotos de recepción y salida", "estado": "en_curso"},
        {
            "id": "T2",
            "contenido": "Auditar trazas QR de planta y conformidad digital",
            "estado": "pendiente",
        },
        {
            "id": "T3",
            "contenido": "Contrastar política de reclamos de la empresa",
            "estado": "pendiente",
        },
        {
            "id": "T4",
            "contenido": "Validar dictamen con revisor y pausar autorización",
            "estado": "pendiente",
        },
    ]
    return {
        "plan": plan,
        "archivos": {},
        "iteraciones_da": 0,
        "dictamen_valido": False,
        "modelo_usado": settings.model_deep_agent_name,
    }


def subagente_investigador(estado: EstadoLavanderia) -> dict[str, Any]:
    system_prompt = render_system_prompt("subagente_investigador", **_prompt_ctx(estado))
    iter_n = estado.get("iteraciones_da", 0) + 1
    archivos = dict(estado.get("archivos", {}))
    rag_block = wrap_rag_context(
        _query_tenant_rag(estado["tenant_id"], estado.get("entrada_actual", ""))
    )

    llm_findings, delta_tokens = invoke_gemini(
        system_prompt=f"{system_prompt}\n\n{rag_block}",
        user_prompt=wrap_untrusted_input(estado.get("entrada_actual", "")),
        model_name=settings.model_router_name,
        media_urls=estado.get("media_urls", []),
    )
    archivos["hallazgos.md"] = llm_findings or (
        f"# Hallazgos de investigación (iteración {iter_n})\n"
        f"- Empresa: {estado['tenant_id']}\n"
        f"- Descripción reportada: {estado.get('entrada_actual', '')}\n"
        f"- Evidencias revisadas: {len(estado.get('media_keys_r2', []))}\n"
        "- Política aplicada: tope comercial sujeto a aprobación humana de administración.\n"
    )
    plan = [
        {**t, "estado": "hecha" if t["id"] in ("T1", "T2", "T3") else "en_curso"}
        for t in estado.get("plan", [])
    ]
    return {
        "plan": plan,
        "archivos": archivos,
        "iteraciones_da": iter_n,
        "tokens_consumidos": estado.get("tokens_consumidos", 0) + delta_tokens,
        "tokens_turno_actual": estado.get("tokens_turno_actual", 0) + delta_tokens,
    }


def subagente_critico(estado: EstadoLavanderia) -> dict[str, Any]:
    system_prompt = render_system_prompt("subagente_critico", **_prompt_ctx(estado))
    archivos = dict(estado.get("archivos", {}))
    hallazgos = archivos.get("hallazgos.md", "")
    iter_n = estado.get("iteraciones_da", 1)

    llm_review, delta_tokens = invoke_gemini(
        system_prompt=system_prompt,
        user_prompt=(
            'Revisa este expediente y devuelve JSON {"valido": true|false, '
            f'"dictamen": "..."}}:\n\n{hallazgos}'
        ),
        model_name=settings.model_deep_agent_name,
    )
    parsed = parse_json_object(llm_review)
    tokens = estado.get("tokens_consumidos", 0) + delta_tokens
    turno_tokens = estado.get("tokens_turno_actual", 0) + delta_tokens

    valido = (
        (bool(parsed.get("valido", True)) if parsed is not None else len(hallazgos.strip()) > 30)
        or iter_n >= settings.max_deep_agent_iterations
        or tokens >= settings.max_tokens_per_run
    )

    archivos["dictamen.md"] = (
        str(parsed.get("dictamen"))
        if parsed and parsed.get("dictamen")
        else (
            "# Dictamen auditado (pendiente autorización administrativa)\n"
            f"- Revisiones completadas: {iter_n}/{settings.max_deep_agent_iterations}\n"
            "- Acción requerida: aprobación humana en Aprobaciones y calidad.\n"
        )
    )
    plan = [{**t, "estado": "hecha"} for t in estado.get("plan", [])]
    return {
        "plan": plan,
        "archivos": archivos,
        "dictamen_valido": valido,
        "pendiente_aprobacion_hitl": True,
        "tokens_consumidos": tokens,
        "tokens_turno_actual": turno_tokens,
        "modelo_usado": settings.model_deep_agent_name,
        "resultado_final": {
            "ok": True,
            "estado": "PENDIENTE_HITL",
            "iteraciones": iter_n,
            "archivos": archivos,
        },
    }


def ejecutar_compensacion_hitl(estado: EstadoLavanderia) -> dict[str, Any]:
    aprobado = bool(estado.get("aprobacion_hitl_recibida", False))
    testigo = estado.get("testigo_confirmacion_id")
    monto = float(estado.get("compensacion_aprobada") or 0.0)

    if not aprobado or not testigo:
        res = {
            "ok": False,
            "estado": "BLOQUEADO_SIN_TESTIGO_HITL",
            "mensaje": (
                "No se puede ejecutar una compensación irreversible "
                "sin aprobación humana y testigo de un solo uso."
            ),
        }
    else:
        res = {
            "ok": True,
            "estado": "COMPENSACION_EJECUTADA",
            "testigo_id": testigo,
            "compensacion_aprobada": monto,
        }
    return {
        "pendiente_aprobacion_hitl": False,
        "resultado_final": res,
    }


def escalar_humano_con_contexto(estado: EstadoLavanderia) -> dict[str, Any]:
    reply = (
        "Por seguridad y privacidad, esta solicitud requiere atención directa en mostrador. "
        "Un encargado podrá ayudarte con el detalle de tu consulta."
    )
    return {
        "pendiente_aprobacion_hitl": True,
        "mensajes": [{"role": "assistant", "content": reply}],
        "resultado_final": {
            "ok": True,
            "escalado": True,
            "consulta_original": estado.get("entrada_actual", ""),
            "motivo": "Fuera de alcance o control de seguridad",
            "reply": reply,
        },
    }
