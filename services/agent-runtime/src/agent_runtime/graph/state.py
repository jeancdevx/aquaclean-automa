from operator import add
from typing import Annotated, Any, Literal, TypedDict


class TareaPlan(TypedDict):
    id: str
    contenido: str
    estado: Literal["pendiente", "en_curso", "hecha"]


class DecisionSistema1(TypedDict):
    categoria: str
    riesgo_textil: Literal["bajo", "medio", "alto", "critico"]
    requiere_descargo: bool
    confianza_p: float
    ruta_hitl: Literal["auto", "revision_mostrador", "escalar_admin"]
    justificacion: str


class EstadoLavanderia(TypedDict, total=False):
    tenant_id: str
    sucursal_id: str
    user_role: Literal["CLIENT", "RECEPTION", "PLANT", "TENANT_ADMIN"]
    thread_id: str

    mensajes: Annotated[list[dict[str, Any]], add]
    entrada_actual: str
    media_keys_r2: list[str]
    media_urls: list[str]
    intencion: str | None

    tau_auto: float
    tau_rev: float
    decision_s1: DecisionSistema1 | None

    plan: list[TareaPlan]
    archivos: dict[str, str]
    iteraciones_da: int
    tokens_consumidos: int
    tokens_turno_actual: int
    modelo_usado: str
    dictamen_valido: bool

    pendiente_aprobacion_hitl: bool
    aprobacion_hitl_recibida: bool
    compensacion_aprobada: float | None
    testigo_confirmacion_id: str | None
    resultado_final: dict[str, Any] | None
