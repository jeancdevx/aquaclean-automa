import json
from collections.abc import Callable

from mcp.server.fastmcp import FastMCP

from mcp_server.core.database import tenant_connection
from mcp_server.core.errors import action_error, validate_tenant_id


def register_tenant_resources(
    mcp: FastMCP,
    conn_factory: Callable = tenant_connection,
) -> None:
    @mcp.resource("tenant://{tenant_id}/tarifario")
    def leer_tarifario_tenant(tenant_id: str) -> str:
        """Devuelve en solo lectura el tarifario activo y recargo exprés del tenant."""
        invalid = validate_tenant_id(tenant_id)
        if invalid:
            return json.dumps(invalid, ensure_ascii=False)

        try:
            with conn_factory(tenant_id) as conn:
                rows = conn.execute(
                    """
                    SELECT servicio_codigo, nombre_servicio, unidad,
                           precio_unitario::float, recargo_expres_pct::float
                    FROM tarifas_tenant
                    WHERE activo = TRUE
                    ORDER BY servicio_codigo
                    """
                ).fetchall()
            return json.dumps(
                {"ok": True, "tenant_id": tenant_id, "tarifas": rows}, ensure_ascii=False
            )
        except Exception as exc:
            return json.dumps(
                action_error(
                    "ERROR_LECTURA_TARIFARIO",
                    f"No se pudo consultar el tarifario: {exc}",
                    (
                        "Informar al usuario que no se puede confirmar el precio en "
                        "este momento y derivar a mostrador."
                    ),
                ),
                ensure_ascii=False,
            )

    @mcp.resource("tenant://{tenant_id}/politicas")
    def leer_politicas_tenant(tenant_id: str) -> str:
        """Devuelve en solo lectura las políticas de descargo, reclamos y abandono del tenant."""
        invalid = validate_tenant_id(tenant_id)
        if invalid:
            return json.dumps(invalid, ensure_ascii=False)

        try:
            with conn_factory(tenant_id) as conn:
                rows = conn.execute(
                    """
                    SELECT documento_nombre, categoria, contenido
                    FROM rag_documentos_chunks
                    WHERE categoria IN ('politica_descargo', 'politica_reclamo', 'tarifario')
                    ORDER BY categoria, documento_nombre
                    """
                ).fetchall()
            return json.dumps(
                {"ok": True, "tenant_id": tenant_id, "politicas": rows}, ensure_ascii=False
            )
        except Exception as exc:
            return json.dumps(
                action_error(
                    "ERROR_LECTURA_POLITICAS",
                    f"No se pudieron consultar las políticas: {exc}",
                    "No inventar políticas comerciales; derivar la consulta a administración.",
                ),
                ensure_ascii=False,
            )
