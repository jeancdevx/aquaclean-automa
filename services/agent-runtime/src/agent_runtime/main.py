import json
from typing import Any, Literal

from fastapi import FastAPI, HTTPException, Response
from fastapi.responses import StreamingResponse
from prometheus_client import CONTENT_TYPE_LATEST, Counter, generate_latest
from pydantic import BaseModel, Field

from agent_runtime.core.config import settings
from agent_runtime.graph.builder import build_laundry_graph

LLM_TOKENS_TOTAL = Counter(
    "aquaclean_llm_tokens_total",
    "Total LLM tokens accounted per tenant and model role",
    ["tenant_id", "model"],
)

app = FastAPI(title="AquaClean Agent Runtime", version="0.1.0")
compiled_graph = build_laundry_graph()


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


class IncidentResumeRequest(BaseModel):
    tenant_id: str = Field(pattern=r"^TEN-[A-Z0-9]{4,12}$")
    thread_id: str
    testigo_id: str
    aprobado: bool
    compensacion_aprobada: float = Field(ge=0)


@app.get("/health")
def health() -> dict[str, Any]:
    return {"ok": True, "service": "agent-runtime", "router_model": settings.model_router_name}


@app.get("/metrics")
def metrics() -> Response:
    return Response(generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.post("/ai/triage")
def run_triage(req: TriageRequest) -> dict[str, Any]:
    thread_id = f"{req.tenant_id}:triage:{req.session_id}"
    state = compiled_graph.invoke(
        {
            "tenant_id": req.tenant_id,
            "sucursal_id": req.sucursal_id,
            "user_role": req.user_role,
            "thread_id": thread_id,
            "entrada_actual": req.descripcion,
            "media_keys_r2": [req.media_key] if req.media_key else [],
            "intencion": "triaje_multimodal",
        },
        config={"configurable": {"thread_id": thread_id}, "recursion_limit": 12},
    )
    LLM_TOKENS_TOTAL.labels(tenant_id=req.tenant_id, model=settings.model_router_name).inc(
        state.get("tokens_consumidos", 0)
    )
    return state["resultado_final"]


@app.post("/ai/chat/stream")
def chat_stream(req: ChatStreamRequest) -> StreamingResponse:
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
        },
        config={"configurable": {"thread_id": req.thread_id}, "recursion_limit": 12},
    )
    LLM_TOKENS_TOTAL.labels(tenant_id=req.tenant_id, model=settings.model_router_name).inc(
        state.get("tokens_consumidos", 0)
    )
    result = state.get("resultado_final") or {}
    reply = result.get("reply") or json.dumps(result, ensure_ascii=False)

    def event_generator():
        for word in reply.split(" "):
            chunk = json.dumps({"type": "token", "content": f"{word} "}, ensure_ascii=False)
            yield f"data: {chunk}\n\n"
        done = json.dumps({"type": "done", "metadata": result}, ensure_ascii=False)
        yield f"data: {done}\n\n"

    return StreamingResponse(event_generator(), media_type="text/event-stream")


@app.post("/ai/incidents/start")
def start_incident(req: IncidentStartRequest) -> dict[str, Any]:
    if not req.thread_id.startswith(f"{req.tenant_id}:"):
        raise HTTPException(status_code=403, detail="thread_id debe ir prefijado con el tenant_id.")

    state = compiled_graph.invoke(
        {
            "tenant_id": req.tenant_id,
            "sucursal_id": req.sucursal_id,
            "user_role": "TENANT_ADMIN",
            "thread_id": req.thread_id,
            "entrada_actual": req.descripcion,
            "media_keys_r2": req.media_keys,
            "intencion": "incidencia_reclamo",
        },
        config={"configurable": {"thread_id": req.thread_id}, "recursion_limit": 15},
    )
    LLM_TOKENS_TOTAL.labels(tenant_id=req.tenant_id, model=settings.model_deep_agent_name).inc(
        state.get("tokens_consumidos", 0)
    )
    return {
        "ok": True,
        "paused_before": "ejecutar_compensacion_hitl",
        "thread_id": req.thread_id,
        "plan": state.get("plan", []),
        "archivos": state.get("archivos", {}),
        "iteraciones": state.get("iteraciones_da", 0),
    }


@app.post("/ai/incidents/resume")
def resume_incident(req: IncidentResumeRequest) -> dict[str, Any]:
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
