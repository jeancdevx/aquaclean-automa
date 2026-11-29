from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = (
        "postgresql://aquaclean_app:aquaclean_app_dev@postgres-pgvector:5432/aquaclean"
    )
    mcp_server_url: str = "http://mcp-server:8001/mcp"
    google_api_key: str = ""
    internal_service_token: str = ""
    enable_postgres_checkpointer: bool = True
    model_router_name: str = "gemini-3.1-flash-lite"
    model_deep_agent_name: str = "gemini-3.1-flash-lite"
    model_fallback_name: str = "gemini-3.1-flash-lite"
    max_deep_agent_iterations: int = 3
    max_tokens_per_run: int = 25000
    tau_auto_default: float = 0.90
    tau_rev_default: float = 0.65


settings = Settings()
