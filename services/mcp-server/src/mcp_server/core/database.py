from collections.abc import Iterator
from contextlib import contextmanager

import psycopg
from psycopg.rows import dict_row

from mcp_server.core.config import settings


@contextmanager
def tenant_connection(tenant_id: str) -> Iterator[psycopg.Connection]:
    """Opens a transaction scoped via SET LOCAL app.current_tenant_id for PostgreSQL RLS."""
    with (
        psycopg.connect(settings.database_url, row_factory=dict_row) as conn,
        conn.transaction(),
    ):
        conn.execute(
            "SELECT set_config('app.current_tenant_id', %s, true)",
            (tenant_id,),
        )
        yield conn
