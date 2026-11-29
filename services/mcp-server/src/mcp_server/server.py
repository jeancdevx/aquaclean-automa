from collections.abc import Callable

from mcp.server.fastmcp import FastMCP

from mcp_server.core.config import logger, settings
from mcp_server.core.database import tenant_connection
from mcp_server.resources.tenant_resources import register_tenant_resources
from mcp_server.tools.laundry_tools import register_laundry_tools


def create_mcp_server(
    conn_factory: Callable = tenant_connection,
    http_post: Callable | None = None,
) -> FastMCP:
    mcp = FastMCP(
        "aquaclean-laundry-mcp",
        host=settings.mcp_host,
        port=settings.mcp_port,
    )
    register_tenant_resources(mcp, conn_factory=conn_factory)
    register_laundry_tools(mcp, conn_factory=conn_factory, http_post=http_post)
    return mcp


mcp = create_mcp_server()


def main() -> None:
    logger.info(
        "Iniciando servidor FastMCP aquaclean-laundry-mcp (transport=%s, port=%s)",
        settings.mcp_transport,
        settings.mcp_port,
    )
    mcp.run(transport=settings.mcp_transport)


if __name__ == "__main__":
    main()
