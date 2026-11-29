"""Unit tests for the FastMCP server without LLM calls or external network."""

from contextlib import contextmanager
from typing import Any

from mcp_server.core.errors import action_error, validate_tenant_id


class _FakeResult:
    def __init__(self, rows: list[dict[str, Any]]):
        self._rows = rows

    def fetchone(self):
        return self._rows[0] if self._rows else None

    def fetchall(self):
        return list(self._rows)


class _FakeConn:
    def __init__(self, responses: list[list[dict[str, Any]]]):
        self._responses = list(responses)
        self.queries: list[tuple[str, Any]] = []

    def execute(self, sql: str, params: Any = None):
        self.queries.append((sql, params))
        return _FakeResult(self._responses.pop(0) if self._responses else [])


def test_validate_tenant_id_enforces_pattern():
    assert validate_tenant_id("TEN-LAVA01") is None
    err = validate_tenant_id("tenant_invalido")
    assert err is not None
    assert err["ok"] is False
    assert err["codigo"] == "TENANT_INVALIDO"
    assert "que_hacer" in err


def test_action_error_structure_never_raises():
    res = action_error("ORDEN_NO_ENCONTRADA", "No existe", "Pedir código de ticket.")
    assert set(res.keys()) == {"ok", "codigo", "error", "que_hacer"}
    assert res["ok"] is False


def test_mcp_tool_blocks_risk_order_without_disclaimer():
    try:
        from mcp_server.server import create_mcp_server
    except ImportError:
        return

    @contextmanager
    def fake_conn(_tenant_id: str):
        yield _FakeConn([])

    server = create_mcp_server(conn_factory=fake_conn)
    tools = {t.name: t for t in server._tool_manager.list_tools()}
    assert "registrar_orden_detalle_e2" in tools
    assert "ejecutar_accion_con_testigo" in tools
    res = tools["registrar_orden_detalle_e2"].fn(
        payload_orden={
            "tenant_id": "TEN-LAVA01",
            "tiene_riesgo_mancha": True,
            "descargo_aceptado": False,
        }
    )
    assert res["ok"] is False
    assert res["codigo"] == "DESCARGO_OBLIGATORIO"


def test_mcp_tool_executes_real_mutation_with_valid_witness():
    try:
        from mcp_server.server import create_mcp_server
    except ImportError:
        return

    fake_conn_instance = _FakeConn(
        [
            [
                {
                    "testigo_id": "00000000-0000-0000-0000-000000000001",
                    "orden_id": "00000000-0000-0000-0000-000000000002",
                    "accion": "CANCELAR_ORDEN",
                    "payload_firmado": {"motivo": "Prueba"},
                }
            ],
            [],
        ]
    )

    @contextmanager
    def fake_conn(_tenant_id: str):
        yield fake_conn_instance

    server = create_mcp_server(conn_factory=fake_conn)
    tools = {t.name: t for t in server._tool_manager.list_tools()}
    res = tools["ejecutar_accion_con_testigo"].fn(
        tenant_id="TEN-LAVA01",
        testigo_id="00000000-0000-0000-0000-000000000001",
        aprobador_id="admin-1",
    )
    assert res["ok"] is True
    assert res["ejecutado"] is True
    assert res["accion"] == "CANCELAR_ORDEN"
    assert any("UPDATE ordenes" in sql for sql, _ in fake_conn_instance.queries)
