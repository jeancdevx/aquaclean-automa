import re
from typing import Any

TENANT_PATTERN = re.compile(r"^TEN-[A-Z0-9]{4,12}$")


def action_error(codigo: str, error: str, que_hacer: str) -> dict[str, Any]:
    """Structured error contract readable by LLM agents instead of uncaught exceptions."""
    return {
        "ok": False,
        "codigo": codigo,
        "error": error,
        "que_hacer": que_hacer,
    }


def validate_tenant_id(tenant_id: str) -> dict[str, Any] | None:
    if not isinstance(tenant_id, str) or not TENANT_PATTERN.match(tenant_id.strip()):
        return action_error(
            "TENANT_INVALIDO",
            f"El identificador '{tenant_id}' no cumple el patrón TEN-XXXX.",
            "Solicitar o verificar el tenant_id autenticado en la sesión antes de reintentar.",
        )
    return None
