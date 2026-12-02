import json
import logging
import re
from contextlib import asynccontextmanager
from typing import Any, Literal

from fastapi import FastAPI, Header, HTTPException, Response
from fastapi.responses import StreamingResponse
from prometheus_client import CONTENT_TYPE_LATEST, Counter, generate_latest
from pydantic import BaseModel, Field

from agent_runtime.core.config import settings
from agent_runtime.graph.builder import build_laundry_graph

logger = logging.getLogger("agent_runtime.main")

LLM_TOKENS_TOTAL = Counter(
    "aquaclean_llm_tokens_total",
    "Total LLM tokens accounted per tenant and model role",
    ["tenant_id", "model"],
)

compiled_graph = build_laundry_graph()
_pg_pool: Any = None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global compiled_graph, _pg_pool
    if settings.enable_postgres_checkpointer:
        try:
            from langgraph.checkpoint.postgres import PostgresSaver
            from psycopg_pool import ConnectionPool

            _pg_pool = ConnectionPool(
                conninfo=settings.database_url,
                max_size=10,
                kwargs={"autocommit": True, "prepare_threshold": 0},
            )
            saver = PostgresSaver(_pg_pool)
            saver.setup()
            compiled_graph = build_laundry_graph(checkpointer=saver)
            logger.info("PostgresSaver checkpointer initialized successfully")
        except Exception as exc:
            logger.warning("Falling back to MemorySaver checkpointer: %s", exc)
    yield
    if _pg_pool is not None:
        _pg_pool.close()


app = FastAPI(title="AquaClean Agent Runtime", version="0.2.0", lifespan=lifespan)


def _verify_internal_token(x_internal_token: str | None) -> None:
    expected = settings.internal_service_token.strip()
    if expected and x_internal_token != expected:
        raise HTTPException(status_code=401, detail="Token interno inválido.")


class TriageRequest(BaseModel):
    tenant_id: str = Field(pattern=r"^TEN-[A-Z0-9]{4,12}$")
    sucursal_id: str = "SUC-01"
    user_role: Literal["CLIENT", "RECEPTION", "PLANT", "TENANT_ADMIN"] = "RECEPTION"
    session_id: str
    descripcion: str = Field(min_length=2, max_length=600)
    media_key: str | None = None
    media_url: str | None = None
    canal: str = "mostrador"


class ChatStreamRequest(BaseModel):
    tenant_id: str = Field(pattern=r"^TEN-[A-Z0-9]{4,12}$")
    sucursal_id: str = "SUC-01"
    user_role: Literal["CLIENT", "RECEPTION", "PLANT", "TENANT_ADMIN"] = "CLIENT"
    thread_id: str
    message: str = Field(min_length=1, max_length=2000)
    media_keys: list[str] = Field(default_factory=list)
    media_urls: list[str] = Field(default_factory=list)


class IncidentStartRequest(BaseModel):
    tenant_id: str = Field(pattern=r"^TEN-[A-Z0-9]{4,12}$")
    sucursal_id: str = "SUC-01"
    thread_id: str
    descripcion: str = Field(min_length=4, max_length=1000)
    media_keys: list[str] = Field(default_factory=list)
    media_urls: list[str] = Field(default_factory=list)


class IncidentResumeRequest(BaseModel):
    tenant_id: str = Field(pattern=r"^TEN-[A-Z0-9]{4,12}$")
    thread_id: str
    testigo_id: str
    aprobado: bool
    compensacion_aprobada: float = Field(ge=0)


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "ok": True,
        "service": "agent-runtime",
        "router_model": settings.model_router_name,
        "checkpointer": "postgres" if _pg_pool is not None else "memory",
        "llm_live": bool(settings.google_api_key.strip()),
    }


@app.get("/metrics")
def metrics() -> Response:
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.post("/ai/triage")
def run_triage(
    req: TriageRequest,
    x_internal_token: str | None = Header(default=None),
) -> dict[str, Any]:
    _verify_internal_token(x_internal_token)
    thread_id = f"{req.tenant_id}:triage:{req.session_id}"
    state = compiled_graph.invoke(
        {
            "tenant_id": req.tenant_id,
            "sucursal_id": req.sucursal_id,
            "user_role": req.user_role,
            "thread_id": thread_id,
            "entrada_actual": req.descripcion,
            "media_keys_r2": [req.media_key] if req.media_key else [],
            "media_urls": [req.media_url] if req.media_url else [],
            "intencion": "triaje_multimodal",
        },
        config={"configurable": {"thread_id": thread_id}, "recursion_limit": 12},
    )
    delta = int(state.get("tokens_turno_actual", 0))
    if delta > 0:
        LLM_TOKENS_TOTAL.labels(
            tenant_id=req.tenant_id,
            model=state.get("modelo_usado", settings.model_router_name),
        ).inc(delta)
    return state["resultado_final"]


@app.post("/ai/chat/stream")
def chat_stream(
    req: ChatStreamRequest,
    x_internal_token: str | None = Header(default=None),
) -> StreamingResponse:
    _verify_internal_token(x_internal_token)
    if not req.thread_id.startswith(f"{req.tenant_id}:"):
        raise HTTPException(status_code=403, detail="thread_id debe ir prefijado con el tenant_id.")

    state = compiled_graph.invoke(
        {
            "tenant_id": req.tenant_id,
            "sucursal_id": req.sucursal_id,
            "user_role": req.user_role,
            "thread_id": req.thread_id,
            "entrada_actual": req.message,
            "media_keys_r2": req.media_keys,
            "media_urls": req.media_urls,
            "intencion": None,
        },
        config={"configurable": {"thread_id": req.thread_id}, "recursion_limit": 12},
    )
    delta = int(state.get("tokens_turno_actual", 0))
    if delta > 0:
        LLM_TOKENS_TOTAL.labels(
            tenant_id=req.tenant_id,
            model=state.get("modelo_usado", settings.model_router_name),
        ).inc(delta)

    result = state.get("resultado_final") or {}
    reply = result.get("reply") or (
        "He procesado tu solicitud. Si necesitas más detalles, indícame el código de tu pedido "
        "o cuéntame en qué más puedo ayudarte."
    )

    def event_generator():
        tokens = re.findall(r"\S+\s*", reply) or [reply]
        for token in tokens:
            chunk = json.dumps({"type": "token", "content": token}, ensure_ascii=False)
            yield f"data: {chunk}\n\n"
        done = json.dumps({"type": "done", "metadata": result}, ensure_ascii=False)
        yield f"data: {done}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.post("/ai/incidents/start")
def start_incident(
    req: IncidentStartRequest,
    x_internal_token: str | None = Header(default=None),
) -> dict[str, Any]:
    _verify_internal_token(x_internal_token)
    if not req.thread_id.startswith(f"{req.tenant_id}:"):
        raise HTTPException(status_code=403, detail="thread_id debe ir prefijado con el tenant_id.")

    cfg = {"configurable": {"thread_id": req.thread_id}, "recursion_limit": 15}
    state = compiled_graph.invoke(
        {
            "tenant_id": req.tenant_id,
            "sucursal_id": req.sucursal_id,
            "user_role": "TENANT_ADMIN",
            "thread_id": req.thread_id,
            "entrada_actual": req.descripcion,
            "media_keys_r2": req.media_keys,
            "media_urls": req.media_urls,
            "intencion": "incidencia_reclamo",
        },
        config=cfg,
    )
    delta = int(state.get("tokens_turno_actual", 0))
    if delta > 0:
        LLM_TOKENS_TOTAL.labels(
            tenant_id=req.tenant_id,
            model=state.get("modelo_usado", settings.model_deep_agent_name),
        ).inc(delta)

    snapshot = compiled_graph.get_state(cfg)
    next_nodes = list(snapshot.next or [])
    return {
        "ok": True,
        "paused_before": next_nodes[0] if next_nodes else None,
        "thread_id": req.thread_id,
        "plan": state.get("plan", []),
        "archivos": state.get("archivos", {}),
        "iteraciones": state.get("iteraciones_da", 0),
        "resultado": state.get("resultado_final"),
    }


@app.post("/ai/incidents/resume")
def resume_incident(
    req: IncidentResumeRequest,
    x_internal_token: str | None = Header(default=None),
) -> dict[str, Any]:
    _verify_internal_token(x_internal_token)
    if not req.thread_id.startswith(f"{req.tenant_id}:"):
        raise HTTPException(status_code=403, detail="thread_id debe ir prefijado con el tenant_id.")

    cfg = {"configurable": {"thread_id": req.thread_id}, "recursion_limit": 10}
    compiled_graph.update_state(
        cfg,
        {
            "aprobacion_hitl_recibida": req.aprobado,
            "testigo_confirmacion_id": req.testigo_id,
            "compensacion_aprobada": req.compensacion_aprobada,
        },
    )
    resumed = compiled_graph.invoke(None, config=cfg)
    return {"ok": True, "thread_id": req.thread_id, "resultado": resumed.get("resultado_final")}
