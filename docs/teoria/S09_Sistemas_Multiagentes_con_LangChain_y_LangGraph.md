# Sesión 09 — Sistemas Multiagentes con LangChain y LangGraph

- **Fuente:** `automatizacion-proyecto/S09 Sistemas multiagentes con LangChai_.pdf`
- **Docente:** Dr. Luis Vladimir Urrelo Huiman · UPAO ISIA · Semana 9

---

## 1. LangChain y LCEL (LangChain Expression Language)

Framework open-source que estandariza modelos, prompts, parsers, herramientas, retrievers y memoria bajo la interfaz uniforme **`Runnable`** (`invoke`, `batch`, `stream`, `astream`).

- **Bloques fundamentales:**
  1. `ChatModel` (ej. `ChatGoogleGenerativeAI`, Anthropic, OpenAI — intercambiables sin romper la chain).
  2. `ChatPromptTemplate` (plantillas parametrizadas con mensajes `system` / `human` y variables).
  3. `OutputParser` (`StrOutputParser`, JSON) o **Salida estructurada con Pydantic** (`llm.with_structured_output(Esquema)`).
- **Composición declarativa con `|`:** `chain = prompt | llm | parser`.
- **Tool Calling:** `@tool` + firma tipada + docstring preciso (el LLM **no ejecuta** nada: emite `.tool_calls`, el sistema ejecuta `tool.invoke(args)` y devuelve un `ToolMessage`).
- **RAG (Retrieval-Augmented Generation):**
  1. *Retrieval:* Documentos → chunks (`RecursiveCharacterTextSplitter`) → embeddings → vector store (FAISS / Chroma / `pgvector`) → `retriever.invoke(pregunta)`.
  2. *Generation:* `{context} + {question}` con instrucción estricta `"usa SOLO el contexto"` para reducir alucinaciones.

---

## 2. LangGraph — De la Tubería Lineal al Grafo con Estado

### Las 3 Señales para Escalar de LangChain (`|`) a LangGraph
1. **Ramas condicionales:** decidir el siguiente nodo según el estado en ejecución.
2. **Ciclos:** repetir un paso (ej. autocorrección o reintento) hasta cumplir un criterio.
3. **Estado persistente y Human-in-the-Loop (HITL):** recordar entre turnos o pausar la ejecución para aprobación humana.

### Los 3 Ladrillos de un Grafo (`StateGraph`)
1. **Estado (`TypedDict`):** pizarrón compartido tipado. **Principio de inmutabilidad:** los nodos NO mutan el estado; devuelven un **parche (`dict`)** y LangGraph hace el merge (esto habilita el checkpointing).
2. **Nodos:** funciones puras que reciben `estado` y retornan el parche de campos modificados.
3. **Aristas (`add_edge` y `add_conditional_edges`):** transiciones fijas o dinámicas basadas en una función de decisión sobre el estado.

### Disciplina de Ciclos, Persistencia y HITL
- **Corte de seguridad obligatorio en todo ciclo:** contador máximo de intentos (`intentos >= 3`) y/o presupuesto de tokens. Sin él, el grafo diverge indefinidamente.
- **Checkpointing (persistencia por `thread_id`):**
  - Desarrollo: `InMemorySaver()`.
  - Producción: `SqliteSaver` o **`PostgresSaver`** (permite reanudación tras fallos, memoria multi-turno y *time-travel*).
- **Human-in-the-Loop (`interrupt_before=["nodo_critico"]`):**
  1. El grafo ejecuta hasta el nodo crítico y se pausa guardando el checkpoint.
  2. Un humano consulta el estado y aprueba/rechaza/edita.
  3. Se reanuda con `app.invoke(None, config)` sin recomputar los pasos previos.
  - Esencial para decisiones financieras, legales o de compromiso irreversible.
