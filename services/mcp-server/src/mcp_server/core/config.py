import logging
import sys

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = (
        "postgresql://aquaclean_app:aquaclean_app_dev@postgres-pgvector:5432/aquaclean"
    )
    n8n_webhook_e2_url: str = "http://n8n-engine:5678/webhook/v1/ordenes-detalle"
    mcp_transport: str = "streamable-http"
    mcp_host: str = "0.0.0.0"
    mcp_port: int = 8001


def configure_stderr_logging() -> logging.Logger:
    """Routes all MCP server logs strictly to stderr so stdio transport never corrupts frames."""
    handler = logging.StreamHandler(sys.stderr)
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)s [%(name)s] %(message)s"))
    logger = logging.getLogger("aquaclean.mcp")
    logger.setLevel(logging.INFO)
    logger.handlers = [handler]
    logger.propagate = False
    return logger


settings = Settings()
logger = configure_stderr_logging()
