from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph

from agent_runtime.core.config import settings
from agent_runtime.graph.nodes import (
    agente_atencion_chat,
    agente_cambios_2pasos,
    agente_triaje_textil,
    capa_decision_decide,
    deep_agent_planificar,
    ejecutar_compensacion_hitl,
    escalar_humano_con_contexto,
    orquestador_router,
    subagente_critico,
    subagente_investigador,
    validar_contexto_tenant,
)
from agent_runtime.graph.state import EstadoLavanderia


def _route_from_orchestrator(estado: EstadoLavanderia) -> str:
    return estado.get("intencion") or "fuera_alcance"


def _route_from_critic(estado: EstadoLavanderia) -> str:
    if (
        estado.get("dictamen_valido")
        or estado.get("iteraciones_da", 0) >= settings.max_deep_agent_iterations
        or estado.get("tokens_consumidos", 0) >= settings.max_tokens_per_run
    ):
        return "pausar_hitl"
    return "refinar"


def build_laundry_graph(checkpointer=None):
    graph = StateGraph(EstadoLavanderia)

    graph.add_node("validar_contexto_tenant", validar_contexto_tenant)
    graph.add_node("orquestador_router", orquestador_router)
    graph.add_node("agente_triaje_textil", agente_triaje_textil)
    graph.add_node("capa_decision_decide", capa_decision_decide)
    graph.add_node("agente_atencion_chat", agente_atencion_chat)
    graph.add_node("agente_cambios_2pasos", agente_cambios_2pasos)
    graph.add_node("deep_agent_planificar", deep_agent_planificar)
    graph.add_node("subagente_investigador", subagente_investigador)
    graph.add_node("subagente_critico", subagente_critico)
    graph.add_node("ejecutar_compensacion_hitl", ejecutar_compensacion_hitl)
    graph.add_node("escalar_humano_con_contexto", escalar_humano_con_contexto)

    graph.add_edge(START, "validar_contexto_tenant")
    graph.add_edge("validar_contexto_tenant", "orquestador_router")

    graph.add_conditional_edges(
        "orquestador_router",
        _route_from_orchestrator,
        {
            "triaje_multimodal": "agente_triaje_textil",
            "consulta_chat": "agente_atencion_chat",
            "cambio_reprogramacion": "agente_cambios_2pasos",
            "incidencia_reclamo": "deep_agent_planificar",
            "fuera_alcance": "escalar_humano_con_contexto",
        },
    )

    graph.add_edge("agente_triaje_textil", "capa_decision_decide")
    graph.add_edge("capa_decision_decide", END)
    graph.add_edge("agente_atencion_chat", END)
    graph.add_edge("agente_cambios_2pasos", END)
    graph.add_edge("escalar_humano_con_contexto", END)

    graph.add_edge("deep_agent_planificar", "subagente_investigador")
    graph.add_edge("subagente_investigador", "subagente_critico")
    graph.add_conditional_edges(
        "subagente_critico",
        _route_from_critic,
        {
            "refinar": "subagente_investigador",
            "pausar_hitl": "ejecutar_compensacion_hitl",
        },
    )
    graph.add_edge("ejecutar_compensacion_hitl", END)

    saver = checkpointer if checkpointer is not None else MemorySaver()
    return graph.compile(
        checkpointer=saver,
        interrupt_before=["ejecutar_compensacion_hitl"],
    )
