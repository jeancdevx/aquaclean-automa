import json
import logging
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any

import httpx
from mcp.server.fastmcp import FastMCP
from mcp.types import ToolAnnotations

from mcp_server.core.config import settings
from mcp_server.core.database import tenant_connection
from mcp_server.core.errors import action_error, validate_tenant_id

logger = logging.getLogger("mcp_server.tools")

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

PREPARE_ACTION_HINTS = ToolAnnotations(
    readOnlyHint=False,
    destructiveHint=False,
    idempotentHint=False,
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
                    f"No existe la orden {numero_orden} en la sucursal activa.",
                    "Pedir al cliente verificar el código de ticket (formato ORD-AA-####).",
                )

            if cliente_ref and row["cliente_ref"] != cliente_ref.strip():
                return action_error(
                    "CLIENTE_NO_COINCIDE",
                    "La orden no corresponde a la referencia proporcionada.",
                    "No revelar detalles de terceros; "
                    "solicitar verificación presencial en mostrador.",
                )

            return {"ok": True, "orden": row}
        except Exception as exc:
            logger.error("Error consultando orden %s: %s", numero_orden, exc)
            return action_error(
                "ERROR_CONSULTA_ORDEN",
                "Fallo temporal consultando la orden.",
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
                    "Verificar si la orden fue registrada correctamente o revisar incidencias.",
                )

            return {"ok": True, "numero_orden": numero_orden, "trazas": rows}
        except Exception as exc:
            logger.error("Error leyendo trazas QR %s: %s", numero_orden, exc)
            return action_error(
                "ERROR_TRAZAS_QR",
                "No fue posible leer trazas QR en este momento.",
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

        normalized_cat = "textil" if categoria == "guias_textiles" else categoria
        terminos = [tok for tok in consulta.lower().split() if len(tok) >= 3][:6]
        try:
            with conn_factory(tenant_id) as conn:
                sql = """
                    SELECT documento_nombre AS titulo, categoria, contenido
                    FROM rag_documentos_chunks
                    WHERE (%s = '' OR categoria = %s)
                """
                rows = conn.execute(sql, (normalized_cat, normalized_cat)).fetchall()

            scored = []
            for r in rows:
                body = r["contenido"].lower()
                hits = sum(1 for t in terminos if t in body)
                if hits > 0 or not terminos:
                    similitud = round(min(0.97, 0.72 + hits * 0.06), 2)
                    scored.append({**r, "relevancia": hits, "similitud": similitud})
            scored.sort(key=lambda x: x["similitud"], reverse=True)

            if not scored:
                return action_error(
                    "SIN_POLITICA_ENCONTRADA",
                    "No se encontraron fragmentos de política para la consulta indicada.",
                    "Declarar explícitamente que no existe política documentada "
                    "y derivar a recepción.",
                )

            return {"ok": True, "fragmentos": scored[:5]}
        except Exception as exc:
            logger.error("Error RAG tenant %s: %s", tenant_id, exc)
            return action_error(
                "ERROR_RAG",
                "Error temporal consultando base de conocimiento.",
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
                "Solicitar la aceptación del descargo digital al cliente "
                "antes de invocar esta herramienta.",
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
                    f"El flujo determinista E2 rechazó la orden ({status}).",
                    "Corregir los campos indicados junto con el usuario antes de reenviar.",
                )

            return {"ok": True, "status": status, "resultado": body}
        except Exception as exc:
            logger.error("Error red E2: %s", exc)
            return action_error(
                "E2_NO_DISPONIBLE",
                "Servicio de registro temporalmente no disponible.",
                "Informar indisponibilidad temporal y no prometer registro confirmado.",
            )

    @mcp.tool(annotations=PREPARE_ACTION_HINTS)
    def preparar_accion_irreversible(
        tenant_id: str,
        accion: str,
        orden_id: str,
        payload: dict[str, Any],
    ) -> dict[str, Any]:
        """Paso 1 de 2: registra un testigo criptográfico de un solo uso (TTL 10 min).

        Prepara la confirmación de acciones irreversibles.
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
                order = conn.execute(
                    "SELECT id::text, estado FROM ordenes WHERE id = %s::uuid",
                    (orden_id,),
                ).fetchone()
                if not order:
                    return action_error(
                        "ORDEN_NO_ENCONTRADA",
                        "La orden no existe en la empresa activa.",
                        "Verificar el identificador de orden antes de preparar la acción.",
                    )
                if accion == "CANCELAR_ORDEN" and order["estado"] in (
                    "ENTREGADA",
                    "ANULADA",
                    "CERRADA_ABANDONO",
                ):
                    return action_error(
                        "ESTADO_NO_PERMITIDO",
                        f"No se puede anular una orden en estado {order['estado']}.",
                        "Informar al usuario que la orden ya está cerrada.",
                    )

                row = conn.execute(
                    """
                    INSERT INTO confirmacion_tokens
                        (tenant_id, orden_id, accion, payload_firmado, expira_en)
                    VALUES (%s, %s::uuid, %s, %s::jsonb, %s)
                    RETURNING testigo_id::text, expira_en::text
                    """,
                    (tenant_id, orden_id, accion, json.dumps(payload, ensure_ascii=False), expira),
                ).fetchone()

            return {
                "ok": True,
                "requiere_confirmacion_humana": True,
                "testigo_id": row["testigo_id"],
                "expira_en": row["expira_en"],
                "accion": accion,
            }
        except Exception as exc:
            logger.error("Error preparando testigo %s: %s", orden_id, exc)
            return action_error(
                "ERROR_PREPARAR_TESTIGO",
                "No se pudo emitir el código de confirmación.",
                "Verificar que orden_id sea un UUID válido perteneciente a la empresa.",
            )

    @mcp.tool(annotations=IRREVERSIBLE_HINTS)
    def ejecutar_accion_con_testigo(
        tenant_id: str,
        testigo_id: str,
        aprobador_id: str,
    ) -> dict[str, Any]:
        """Paso 2 de 2: consume atómicamente un testigo de un solo uso y ejecuta la mutación real.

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
                        "Solicitar nueva preparación con preparar_accion_irreversible "
                        "y confirmación humana.",
                    )

                accion = token["accion"]
                orden_id = token["orden_id"]
                payload = token["payload_firmado"] or {}

                if accion == "CANCELAR_ORDEN" and orden_id:
                    conn.execute(
                        """
                        UPDATE ordenes
                        SET estado = 'ANULADA', saldo_monto = 0, updated_at = NOW()
                        WHERE id = %s::uuid
                        """,
                        (orden_id,),
                    )
                elif accion == "CERRAR_ABANDONO" and orden_id:
                    conn.execute(
                        """
                        UPDATE ordenes
                        SET estado = 'CERRADA_ABANDONO', updated_at = NOW()
                        WHERE id = %s::uuid
                        """,
                        (orden_id,),
                    )
                elif accion == "REPROGRAMAR_RETIRO" and orden_id:
                    nueva_fecha = payload.get("fecha_prometida_sla")
                    if nueva_fecha:
                        conn.execute(
                            """
                            UPDATE ordenes
                            SET fecha_prometida_sla = %s::timestamptz, updated_at = NOW()
                            WHERE id = %s::uuid
                            """,
                            (nueva_fecha, orden_id),
                        )
                elif accion == "APROBAR_COMPENSACION" and orden_id:
                    monto = float(payload.get("compensacion_aprobada", 0))
                    if monto > 0:
                        conn.execute(
                            """
                            INSERT INTO pagos_comprobantes
                                (tenant_id, orden_id, tipo_pago, metodo_pago,
                                 monto, comprobante_codigo)
                            VALUES (%s, %s::uuid, 'AJUSTE_COMP', 'COMPENSACION', %s, %s)
                            """,
                            (tenant_id, orden_id, monto, f"COMP-{testigo_id[:8].upper()}"),
                        )

            return {
                "ok": True,
                "ejecutado": True,
                "accion": accion,
                "orden_id": orden_id,
                "payload": payload,
            }
        except Exception as exc:
            logger.error("Error ejecutando testigo %s: %s", testigo_id, exc)
            return action_error(
                "ERROR_EJECUTAR_TESTIGO",
                "Error aplicando la acción confirmada.",
                "No reintentar automáticamente; escalar a administración.",
            )
