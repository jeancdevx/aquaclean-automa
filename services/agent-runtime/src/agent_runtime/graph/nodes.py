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
CHANGE_KEYWORDS = (
    "reprogramar",
    "cambiar fecha",
    "cambiar la entrega",
    "cambiar horario",
    "cambiar el recojo",
    "mover recojo",
    "cancelar pedido",
    "cancelar mi pedido",
    "cancelar orden",
    "anular pedido",
    "anular orden",
)

GREETING_PATTERNS = (
    "hola",
    "buenos dias",
    "buenos días",
    "buenas tardes",
    "buenas noches",
    "que tal",
    "qué tal",
    "hey",
    "saludos",
)

CAPABILITIES_PATTERNS = (
    "que te puedo consultar",
    "qué te puedo consultar",
    "que puedes hacer",
    "qué puedes hacer",
    "como me puedes ayudar",
    "cómo me puedes ayudar",
    "en que me puedes ayudar",
    "en qué me puedes ayudar",
    "que haces",
    "qué haces",
    "ayuda",
    "opciones",
)

NEW_ORDER_PATTERNS = (
    "nuevo pedido",
    "hacer un pedido",
    "crear pedido",
    "crear un pedido",
    "registrar pedido",
    "registrar un pedido",
    "quiero lavar",
    "dejar ropa",
    "traer ropa",
    "enviar ropa",
    "solicitar servicio",
    "como hago un pedido",
    "cómo hago un pedido",
)


def classify_hitl_zone(confianza_p: float, tau_auto: float, tau_rev: float) -> str:
    if confianza_p >= tau_auto:
        return "auto"
    if confianza_p >= tau_rev:
        return "revision_mostrador"
    return "escalar_admin"


def _query_tenant_profile(tenant_id: str, sucursal_id: str) -> dict[str, Any] | None:
    try:
        with (
            psycopg.connect(settings.database_url, row_factory=dict_row, connect_timeout=3) as conn,
            conn.transaction(),
        ):
            conn.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
            return conn.execute(
                """
                SELECT t.nombre_comercial, t.moneda, t.config_sla_recordatorios,
                       s.nombre AS sucursal_nombre, s.direccion, s.telefono
                FROM tenants t
                LEFT JOIN sucursales s
                  ON s.tenant_id = t.tenant_id AND s.sucursal_id = %s
                WHERE t.tenant_id = %s
                """,
                (sucursal_id, tenant_id),
            ).fetchone()
    except Exception:
        return None


def _query_tenant_tariffs(tenant_id: str) -> list[dict[str, Any]]:
    try:
        with (
            psycopg.connect(settings.database_url, row_factory=dict_row, connect_timeout=3) as conn,
            conn.transaction(),
        ):
            conn.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
            return conn.execute(
                """
                SELECT servicio_codigo, nombre_servicio, unidad,
                       precio_unitario::float AS precio_unitario,
                       recargo_expres_pct::float AS recargo_expres_pct
                FROM tarifas_tenant
                WHERE activo = TRUE
                ORDER BY precio_unitario ASC
                """
            ).fetchall()
    except Exception:
        return []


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


def _query_tenant_active_orders(tenant_id: str, limit: int = 6) -> list[dict[str, Any]]:
    try:
        with (
            psycopg.connect(settings.database_url, row_factory=dict_row, connect_timeout=3) as conn,
            conn.transaction(),
        ):
            conn.execute("SELECT set_config('app.current_tenant_id', %s, true)", (tenant_id,))
            return conn.execute(
                """
                SELECT numero_orden, cliente_nombre, estado, modalidad, cantidad_prendas,
                       saldo_monto::float AS saldo_monto, fecha_prometida_sla::text
                FROM ordenes
                WHERE estado NOT IN (
                    'ENTREGADA', 'ANULADA', 'CERRADA_ABANDONO', 'CERRADA_INCIDENCIA'
                )
                ORDER BY created_at DESC
                LIMIT %s
                """,
                (limit,),
            ).fetchall()
    except Exception:
        return []


def _recent_history(estado: EstadoLavanderia) -> list[dict[str, Any]]:
    msgs = estado.get("mensajes", [])
    if len(msgs) <= 1:
        return []
    cleaned: list[dict[str, Any]] = []
    for msg in msgs[:-1]:
        content = str(msg.get("content") or "")
        match = re.search(r"<entrada_usuario>\s*([\s\S]*?)\s*</entrada_usuario>", content)
        cleaned.append({"role": msg.get("role"), "content": match.group(1) if match else content})
    return cleaned


def _extract_llm_reply(
    raw_text: str | None, primary_key: str = "respuesta"
) -> tuple[str | None, dict[str, Any] | None]:
    if not raw_text:
        return None, None
    parsed = parse_json_object(raw_text)
    if parsed:
        candidate = (
            parsed.get(primary_key)
            or parsed.get("respuesta")
            or parsed.get("mensaje_usuario")
            or parsed.get("mensaje")
        )
        if isinstance(candidate, str) and candidate.strip():
            return candidate.strip(), parsed
    stripped = raw_text.strip()
    if stripped.startswith("{") and stripped.endswith("}"):
        return None, parsed
    return stripped or None, parsed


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

    has_media = bool(estado.get("media_keys_r2") or estado.get("media_urls"))
    has_risk_signal = (
        has_media
        or any(k in text for k in INCIDENT_KEYWORDS)
        or any(k in text for k in CHANGE_KEYWORDS)
        or any(k in text for k in (*DELICATE_KEYWORDS, *STAIN_KEYWORDS))
    )
    if not has_risk_signal and any(
        k in text
        for k in (
            *GREETING_PATTERNS,
            *CAPABILITIES_PATTERNS,
            *NEW_ORDER_PATTERNS,
            "tarifa",
            "precio",
            "horario",
            "cuanto cuesta",
            "cuánto cuesta",
        )
    ):
        return {
            "intencion": "consulta_chat",
            "tokens_consumidos": estado.get("tokens_consumidos", 0),
            "tokens_turno_actual": estado.get("tokens_turno_actual", 0),
        }

    llm_raw, delta_tokens = invoke_gemini(
        system_prompt=system_prompt,
        user_prompt=wrap_untrusted_input(raw_text),
        model_name=settings.model_router_name,
        timeout=7.0,
        max_retries=0,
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
    descargo_note = (
        " Se requiere conformidad digital firmada antes del ingreso a planta."
        if decision["requiere_descargo"]
        else ""
    )
    reply = (
        f"Evaluación textil completada (riesgo {decision['riesgo_textil']}, "
        f"confianza {round(decision['confianza_p'] * 100)}%). "
        f"{decision['justificacion']}{descargo_note}"
    )
    return {
        "decision_s1": decision,
        "pendiente_aprobacion_hitl": ruta != "auto",
        "mensajes": [{"role": "assistant", "content": reply}],
        "resultado_final": {
            "ok": True,
            "tenant_id": estado["tenant_id"],
            "intencion": "triaje_multimodal",
            "ruta_hitl": ruta,
            "decision": decision,
            "reply": reply,
        },
    }


def _build_chat_fallback_reply(
    *,
    text: str,
    user_role: str,
    profile: dict[str, Any] | None,
    tariffs: list[dict[str, Any]],
    order_row: dict[str, Any] | None,
    order_code: str | None,
    active_orders: list[dict[str, Any]],
) -> str:
    lower = text.lower().strip()
    tenant_name = (profile or {}).get("nombre_comercial") or "nuestra lavandería"
    sucursal_name = (profile or {}).get("sucursal_nombre") or "mostrador principal"
    sla = (profile or {}).get("config_sla_recordatorios") or {}
    sla_normal = sla.get("sla_normal_horas", 24)
    sla_expres = sla.get("sla_expres_horas", 6)
    recargo = sla.get("recargo_expres_pct", 40)

    if order_row:
        return (
            f"Tu pedido {order_row['numero_orden']} se encuentra en estado {order_row['estado']} "
            f"({order_row['cantidad_prendas']} prendas, "
            f"saldo pendiente S/ {order_row['saldo_monto']:.2f})."
        )
    if order_code:
        return (
            f"No encontré el pedido {order_code} en los registros de {tenant_name}. "
            "Verifica el código en tu comprobante de recepción."
        )
    if any(p in lower for p in NEW_ORDER_PATTERNS):
        if user_role == "CLIENT":
            return (
                f"Con gusto te ayudo a preparar un nuevo pedido en {tenant_name}. "
                f"Los pedidos se reciben en {sucursal_name} con modalidad Normal ({sla_normal}h) "
                f"o Exprés ({sla_expres}h, +{recargo}%). "
                "Cuéntame qué prendas o cuántos kilos deseas lavar para darte un presupuesto "
                "estimado ahora mismo, o adjunta una foto si alguna prenda es delicada "
                "o tiene manchas."
            )
        return (
            f"Para registrar un nuevo pedido en {tenant_name}, ingresa a Recepción y caja (/pos) "
            "donde el tarifario y el triaje fotográfico se registran en el sistema. "
            "Si necesitas preevaluar una prenda delicada o consultar precios antes de ingresarla, "
            "puedes hacerlo aquí mismo."
        )
    if any(p in lower for p in CAPABILITIES_PATTERNS):
        return (
            f"Soy el asistente de {tenant_name}. Puedes consultarme sobre:\n"
            "• Nuevos pedidos y cotizaciones estimadas según tus prendas o kilos\n"
            "• Tarifas vigentes, modalidades (Normal y Exprés) y horarios de atención\n"
            "• Estado y saldo de un pedido (indicándome el código ORD-AA-####)\n"
            "• Evaluación de prendas delicadas o manchas (puedes adjuntar una foto)\n"
            "• Reprogramación o anulación de entregas (con confirmación segura en dos pasos)\n"
            "• Reporte de incidencias o reclamos sobre un pedido"
        )
    if any(p in lower for p in GREETING_PATTERNS) and len(lower.split()) <= 6:
        return (
            f"¡Hola! Bienvenido al asistente de {tenant_name}. "
            "¿En qué te puedo ayudar hoy? Puedes cotizar un nuevo pedido, consultar tarifas, "
            "revisar el estado de una orden o enviarme la foto de una prenda."
        )
    if any(k in lower for k in ("tarifa", "precio", "cuánto cuesta", "cuanto cuesta", "costo")):
        if tariffs:
            lines = "\n".join(
                f"• {t['nombre_servicio']}: S/ {t['precio_unitario']:.2f} / {t['unidad']}"
                for t in tariffs
            )
            return (
                f"Estas son las tarifas vigentes en {tenant_name} "
                f"(modalidad exprés +{recargo}%):\n{lines}"
            )
        return (
            f"Ofrecemos lavado al peso, planchado por unidad, lavado en seco y desmanchado "
            f"en {tenant_name}. Dime qué prendas necesitas lavar para orientarte mejor."
        )
    if active_orders and user_role != "CLIENT":
        lines = "\n".join(
            f"• {o['numero_orden']} ({o['cliente_nombre']}): {o['estado']} "
            f"· Saldo S/ {o['saldo_monto']:.2f}"
            for o in active_orders
        )
        return f"Pedidos activos en {tenant_name}:\n{lines}"
    return (
        f"Estoy aquí para ayudarte en {tenant_name}. Cuéntame si deseas cotizar un nuevo pedido, "
        "consultar precios y plazos, revisar el estado de una orden (con código ORD-AA-####) "
        "o evaluar una prenda delicada con fotografía."
    )


def agente_atencion_chat(estado: EstadoLavanderia) -> dict[str, Any]:
    system_prompt = render_system_prompt("atencion_chat", **_prompt_ctx(estado))
    tenant_id = estado["tenant_id"]
    sucursal_id = estado.get("sucursal_id", "SUC-01")
    user_role = estado.get("user_role", "CLIENT")
    text = estado.get("entrada_actual", "")
    lower = text.lower()

    order_match = re.search(r"ORD-\d{2}-\d{4}", text.upper())
    order_code = order_match.group(0) if order_match else None
    order_row = _query_tenant_order(tenant_id, order_code) if order_code else None
    profile = _query_tenant_profile(tenant_id, sucursal_id)
    tariffs = _query_tenant_tariffs(tenant_id)

    asks_active_list = any(
        phrase in lower
        for phrase in (
            "pedidos activos",
            "qué pedidos",
            "que pedidos",
            "listar pedidos",
            "lista de pedidos",
            "órdenes activas",
            "ordenes activas",
        )
    )
    active_orders = (
        _query_tenant_active_orders(tenant_id) if asks_active_list and user_role != "CLIENT" else []
    )
    rag_block = wrap_rag_context(_query_tenant_rag(tenant_id, text))

    context_blocks = [rag_block]
    if profile:
        context_blocks.append(f"<tenant_info>{profile}</tenant_info>")
    if tariffs:
        context_blocks.append(f"<tarifario_tenant>{tariffs}</tarifario_tenant>")
    if order_row:
        context_blocks.append(f"<orden_verificada>{order_row}</orden_verificada>")
    elif order_code:
        context_blocks.append(
            f"<orden_verificada>No existe la orden {order_code} en {tenant_id}</orden_verificada>"
        )
    if active_orders:
        context_blocks.append(f"<ordenes_activas>{active_orders}</ordenes_activas>")

    llm_raw, delta_tokens = invoke_gemini(
        system_prompt=f"{system_prompt}\n\n" + "\n".join(context_blocks),
        user_prompt=wrap_untrusted_input(text),
        model_name=settings.model_router_name,
        media_urls=estado.get("media_urls", []),
        history=_recent_history(estado),
        temperature=0.25,
    )
    llm_reply, parsed_meta = _extract_llm_reply(llm_raw, primary_key="respuesta")

    reply = llm_reply or _build_chat_fallback_reply(
        text=text,
        user_role=user_role,
        profile=profile,
        tariffs=tariffs,
        order_row=order_row,
        order_code=order_code,
        active_orders=active_orders,
    )

    result_payload: dict[str, Any] = {
        "ok": True,
        "reply": reply,
        "intencion": "consulta_chat",
    }
    if parsed_meta and isinstance(parsed_meta.get("fuentes_usadas"), list):
        result_payload["fuentes_usadas"] = parsed_meta["fuentes_usadas"]
    if order_row:
        result_payload["order"] = order_row

    return {
        "mensajes": [{"role": "assistant", "content": reply}],
        "resultado_final": result_payload,
        "tokens_consumidos": estado.get("tokens_consumidos", 0) + delta_tokens,
        "tokens_turno_actual": estado.get("tokens_turno_actual", 0) + delta_tokens,
    }


def agente_cambios_2pasos(estado: EstadoLavanderia) -> dict[str, Any]:
    system_prompt = render_system_prompt("cambios_2pasos", **_prompt_ctx(estado))
    llm_raw, delta_tokens = invoke_gemini(
        system_prompt=system_prompt,
        user_prompt=wrap_untrusted_input(estado.get("entrada_actual", "")),
        model_name=settings.model_router_name,
        history=_recent_history(estado),
    )
    llm_reply, parsed_meta = _extract_llm_reply(llm_raw, primary_key="mensaje_usuario")
    reply = llm_reply or (
        "Las reprogramaciones definitivas o anulaciones requieren tu confirmación en dos pasos "
        "mediante un código de un solo uso. Confirma el código de pedido (ORD-AA-####) "
        "y el nuevo horario o motivo para prepararlo."
    )
    result_payload: dict[str, Any] = {
        "ok": True,
        "intencion": "cambio_reprogramacion",
        "requiere_confirmacion_2_pasos": True,
        "reply": reply,
    }
    if parsed_meta:
        result_payload["accion"] = parsed_meta.get("accion")
        result_payload["codigo_orden"] = parsed_meta.get("codigo_orden")
        result_payload["estado_flujo"] = parsed_meta.get("estado_flujo")

    return {
        "pendiente_aprobacion_hitl": True,
        "mensajes": [{"role": "assistant", "content": reply}],
        "resultado_final": result_payload,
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
    reply = (
        "Registramos tu reporte y abrimos un expediente de revisión de incidencia. "
        "El dictamen preliminar quedó pausado a la espera de autorización de un administrador."
    )
    return {
        "plan": plan,
        "archivos": archivos,
        "dictamen_valido": valido,
        "pendiente_aprobacion_hitl": True,
        "mensajes": [{"role": "assistant", "content": reply}],
        "tokens_consumidos": tokens,
        "tokens_turno_actual": turno_tokens,
        "modelo_usado": settings.model_deep_agent_name,
        "resultado_final": {
            "ok": True,
            "intencion": "incidencia_reclamo",
            "estado": "PENDIENTE_HITL",
            "iteraciones": iter_n,
            "archivos": archivos,
            "reply": reply,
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
