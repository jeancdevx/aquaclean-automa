from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations

from mcp_server.core.config import settings
from mcp_server.core.database import tenant_connection
from mcp_server.core.errors import action_error, validate_tenant_id

READ_ONLY_HINTS = ToolAnnotations(
    readOnlyHint=True,
    destructiveHint=False,
    idempotentHint=True,
    openWorldHint=False,
)

WRITE_IDEMPOTENT_HINTS = ToolAnnotations(
    readOnlyHint=False,
    destructiveHint=False,
    idempotentHint=True,
    openWorldHint=False,
)

IRREVERSIBLE_HINTS = ToolAnnotations(
    readOnlyHint=False,
    destructiveHint=True,
    idempotentHint=False,
    openWorldHint=False,
)


def register_laundry_tools(
    mcp: FastMCP,
    conn_factory: Callable = tenant_connection,
    http_post: Callable | None = None,
) -> None:
    @mcp.tool(annotations=READ_ONLY_HINTS)
    def consultar_estado_orden(
        tenant_id: str,
        numero_orden: str,
        cliente_ref: str = "",
    ) -> dict[str, Any]:
        """Consulta el estado real de una orden de lavandería dentro del tenant.

        Usar cuando el usuario pregunte por el estado, saldo o fecha de entrega de su pedido.
        NO usar para modificar órdenes ni para consultar pedidos de otro tenant.
        """
        invalid = validate_tenant_id(tenant_id)
        if invalid:
            return invalid

        try:
            with conn_factory(tenant_id) as conn:
                row = conn.execute(
                    """
                    SELECT id::text, numero_orden, estado, modalidad,
                           cantidad_prendas, peso_kg::float,
                           total_monto::float, anticipo_monto::float, saldo_monto::float,
                           fecha_prometida_sla::text, cliente_ref
                    FROM ordenes
                    WHERE numero_orden = %s
                    """,
                    (numero_orden.strip().upper(),),
                ).fetchone()

            if not row:
                return action_error(
                    "ORDEN_NO_ENCONTRADA",
                    f"No existe la orden {numero_orden} en el tenant {tenant_id}.",
                    "Pedir al cliente verificar el código de ticket (formato ORD-AA-####).",
                )

            if cliente_ref and row["cliente_ref"] != cliente_ref.strip():
                return action_error(
                    "CLIENTE_NO_COINCIDE",
                    "La orden existe pero no corresponde al teléfono o referencia proporcionada.",
                    (
                        "No revelar detalles de terceros; solicitar verificación "
                        "presencial en mostrador."
                    ),
                )

            return {"ok": True, "orden": row}
        except Exception as exc:
            return action_error(
                "ERROR_CONSULTA_ORDEN",
                f"Fallo temporal consultando la orden: {exc}",
                "Reintentar una vez o derivar a recepción indicando el código de orden.",
            )

    @mcp.tool(annotations=READ_ONLY_HINTS)
    def consultar_trazas_qr_prenda(tenant_id: str, numero_orden: str) -> dict[str, Any]:
        """Obtiene el historial cronológico de escaneos QR en planta para auditoría e incidencias.

        Usar durante investigaciones de prendas extraviadas o reclamos de demora.
        NO usar para alterar estados ni para consultas comerciales generales sin orden.
        """
        invalid = validate_tenant_id(tenant_id)
        if invalid:
            return invalid

        try:
            with conn_factory(tenant_id) as conn:
                rows = conn.execute(
                    """
                    SELECT e.codigo_qr, e.estado_actual, t.estacion, t.nota, t.escaneado_en::text
                    FROM ordenes o
                    JOIN prenda_etiquetas_qr e ON e.orden_id = o.id
                    LEFT JOIN trazas_planta_qr t ON t.etiqueta_qr_id = e.id
                    WHERE o.numero_orden = %s
                    ORDER BY t.escaneado_en DESC NULLS LAST
                    """,
                    (numero_orden.strip().upper(),),
                ).fetchall()

            if not rows:
                return action_error(
                    "SIN_TRAZAS_QR",
                    f"No se encontraron etiquetas ni trazas QR para {numero_orden}.",
                    "Verificar si la orden fue registrada correctamente o revisar la cola DLQ.",
                )

            return {"ok": True, "numero_orden": numero_orden, "trazas": rows}
        except Exception as exc:
            return action_error(
                "ERROR_TRAZAS_QR",
                f"No fue posible leer trazas QR: {exc}",
                "Escalar la auditoría a supervisión con el número de orden.",
            )

    @mcp.tool(annotations=READ_ONLY_HINTS)
    def buscar_conocimiento_rag(
        tenant_id: str,
        consulta: str,
        categoria: str = "",
    ) -> dict[str, Any]:
        """Busca políticas, guías textiles o tarifas en el corpus aislado del tenant.

        Usar antes de responder sobre desmanchado, descargos, plazos o compensaciones.
        NO usar para inventar reglas si no existen fragmentos coincidentes.
        """
        invalid = validate_tenant_id(tenant_id)
        if invalid:
            return invalid

        terminos = [tok for tok in consulta.lower().split() if len(tok) >= 3][:6]
        try:
            with conn_factory(tenant_id) as conn:
                sql = """
                    SELECT documento_nombre, categoria, contenido
                    FROM rag_documentos_chunks
                    WHERE (%s = '' OR categoria = %s)
                """
                rows = conn.execute(sql, (categoria, categoria)).fetchall()

            scored = []
            for r in rows:
                body = r["contenido"].lower()
                hits = sum(1 for t in terminos if t in body)
                if hits > 0 or not terminos:
                    scored.append({**r, "relevancia": hits})
            scored.sort(key=lambda x: x["relevancia"], reverse=True)

            if not scored:
                return action_error(
                    "SIN_POLITICA_ENCONTRADA",
                    "No se encontraron fragmentos de política para la consulta indicada.",
                    (
                        "Declarar explícitamente que no existe política documentada y "
                        "derivar a recepción/administración."
                    ),
                )

            return {"ok": True, "fragmentos": scored[:5]}
        except Exception as exc:
            return action_error(
                "ERROR_RAG",
                f"Error consultando base de conocimiento: {exc}",
                "Derivar al personal del mostrador sin especular.",
            )

    @mcp.tool(annotations=WRITE_IDEMPOTENT_HINTS)
    def registrar_orden_detalle_e2(payload_orden: dict[str, Any]) -> dict[str, Any]:
        """Invoca el flujo determinista E2 (n8n) para validar, tarifar y registrar una orden.

        Usar únicamente cuando todos los datos obligatorios del pedido estén confirmados.
        NO usar si tiene_riesgo_mancha es true y descargo_aceptado es false.
        NO invocar con datos incompletos ni inventar pesos o montos.
        """
        tenant_id = str(payload_orden.get("tenant_id", ""))
        invalid = validate_tenant_id(tenant_id)
        if invalid:
            return invalid

        if (
            payload_orden.get("tiene_riesgo_mancha") is True
            and payload_orden.get("descargo_aceptado") is not True
        ):
            return action_error(
                "DESCARGO_OBLIGATORIO",
                "La orden presenta riesgo de mancha/tela delicada sin descargo aceptado.",
                (
                    "Solicitar la aceptación del descargo digital al cliente antes de "
                    "invocar esta herramienta."
                ),
            )

        try:
            if http_post is not None:
                status, body = http_post(settings.n8n_webhook_e2_url, payload_orden)
            else:
                resp = httpx.post(settings.n8n_webhook_e2_url, json=payload_orden, timeout=15.0)
                status = resp.status_code
                body = resp.json() if resp.content else {}

            if status >= 400:
                return action_error(
                    f"E2_HTTP_{status}",
                    f"El flujo determinista E2 rechazó la orden ({status}): {body}",
                    (
                        "Corregir los campos indicados en 'errores' junto con el "
                        "usuario antes de reenviar."
                    ),
                )

            return {"ok": True, "status": status, "resultado": body}
        except Exception as exc:
            return action_error(
                "E2_NO_DISPONIBLE",
                f"Error de red contactando al flujo E2: {exc}",
                "Informar indisponibilidad temporal y no prometer registro confirmado.",
            )

    @mcp.tool(annotations=WRITE_IDEMPOTENT_HINTS)
    def preparar_accion_irreversible(
        tenant_id: str,
        accion: str,
        orden_id: str,
        payload: dict[str, Any],
    ) -> dict[str, Any]:
        """Paso 1 de 2: registra un testigo criptográfico de un solo uso (TTL 10 min).

        Prepara la confirmación de acciones irreversibles.

        Usar antes de reprogramar definitivamente un retiro, aprobar compensación
        o cerrar por abandono.
        NO ejecuta la acción: solo devuelve el testigo_id que deberá confirmar una persona.
        """
        invalid = validate_tenant_id(tenant_id)
        if invalid:
            return invalid

        acciones_permitidas = {
            "REPROGRAMAR_RETIRO",
            "APROBAR_COMPENSACION",
            "CERRAR_ABANDONO",
            "CANCELAR_ORDEN",
        }
        if accion not in acciones_permitidas:
            return action_error(
                "ACCION_NO_PERMITIDA",
                f"Acción '{accion}' fuera del catálogo permitido.",
                f"Usar una acción válida: {sorted(acciones_permitidas)}.",
            )

        expira = datetime.now(UTC) + timedelta(minutes=10)
        try:
            with conn_factory(tenant_id) as conn:
                row = conn.execute(
                    """
                    INSERT INTO confirmacion_tokens
                        (tenant_id, orden_id, accion, payload_firmado, expira_en)
                    VALUES (%s, %s::uuid, %s, %s::jsonb, %s)
                    RETURNING testigo_id::text, expira_en::text
                    """,
                    (tenant_id, orden_id, accion, httpx.Response(200, json=payload).text, expira),
                ).fetchone()

            return {
                "ok": True,
                "requiere_confirmacion_humana": True,
                "testigo_id": row["testigo_id"],
                "expira_en": row["expira_en"],
                "accion": accion,
            }
        except Exception as exc:
            return action_error(
                "ERROR_PREPARAR_TESTIGO",
                f"No se pudo emitir testigo de confirmación: {exc}",
                "Verificar que orden_id sea un UUID válido perteneciente al tenant.",
            )

    @mcp.tool(annotations=IRREVERSIBLE_HINTS)
    def ejecutar_accion_con_testigo(
        tenant_id: str,
        testigo_id: str,
        aprobador_id: str,
    ) -> dict[str, Any]:
        """Paso 2 de 2: consume atómicamente un testigo de un solo uso.

        Requiere confirmación humana explícita.

        Usar ÚNICAMENTE después de que la persona haya aprobado la acción y entregado el testigo_id.
        NO usar sin confirmación explícita ni reutilizar testigos ya consumidos.
        """
        invalid = validate_tenant_id(tenant_id)
        if invalid:
            return invalid

        try:
            with conn_factory(tenant_id) as conn:
                token = conn.execute(
                    """
                    UPDATE confirmacion_tokens
                    SET consumido = TRUE, consumido_por = %s
                    WHERE testigo_id = %s::uuid
                      AND consumido = FALSE
                      AND expira_en > NOW()
                    RETURNING testigo_id::text, orden_id::text, accion, payload_firmado
                    """,
                    (aprobador_id, testigo_id),
                ).fetchone()

            if not token:
                return action_error(
                    "TESTIGO_INVALIDO_O_EXPIRADO",
                    "El testigo no existe, ya fue consumido o expiró.",
                    (
                        "Solicitar nueva preparación con preparar_accion_irreversible y "
                        "confirmación humana."
                    ),
                )

            return {
                "ok": True,
                "ejecutado": True,
                "accion": token["accion"],
                "orden_id": token["orden_id"],
                "payload": token["payload_firmado"],
            }
        except Exception as exc:
            return action_error(
                "ERROR_EJECUTAR_TESTIGO",
                f"Error consumiendo testigo: {exc}",
                "No reintentar automáticamente; escalar a administración.",
            )
