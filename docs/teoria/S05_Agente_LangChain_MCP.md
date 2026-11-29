# Sesión 05 — Anatomía de un Agente de IA, LangChain y MCP

- **Fuente:** `automatizacion-proyecto/S05 Agente_LangChain_MCP.pdf`
- **Docente:** Dr. Luis Vladimir Urrelo Huiman · UPAO ISIA · Semana 5
- **Entregables vinculados:** **E4** (integración MCP) y **E5** (primer agente funcional con instrucción, memoria y herramientas).

---

## 1. Model Context Protocol (MCP)

- **Problema que resuelve:** Integración `n × m` (cada agente programando conectores a medida para cada sistema). Con MCP se reduce a `n + m`: se construye un servidor MCP una sola vez y sirve a cualquier agente compatible.
- **Transportes:**
  - **Desarrollo local:** `stdio` (proceso hijo sin red ni puertos; **NUNCA hacer `print()` en `stdout`** porque corrompe el protocolo — loguear solo a `stderr`).
  - **Producción:** `HTTP` (Streamable HTTP / SSE) con autenticación y límite de tasa; el código de negocio del servidor no cambia.

### Las 3 Primitivas MCP (distinción de seguridad, no de estilo)
| Primitiva | Naturaleza | Efectos secundarios | Control requerido |
| :--- | :--- | :---: | :--- |
| **Recursos (`Resources`)** | Datos de solo lectura (`uri://...`) | Ninguno | Consulta libre (con permisos de tenant) |
| **Herramientas (`Tools`)** | Acciones invocables (`@mcp.tool()`) | **Sí** | Si es **irreversible**, exige confirmación humana en servidor |
| **Prompts** | Plantillas de interacción reutilizables | Ninguno | Estandarización de flujos |

### Reglas de diseño de herramientas MCP (`FastMCP`)
1. **Anotaciones de tipo estrictas:** generan automáticamente el esquema JSON que ve el modelo.
2. **Docstring = instrucción operativa del modelo:** debe declarar explícitamente **cuándo usar** la herramienta y **cuándo NO usarla** (mínimo 2 prohibiciones).
3. **Errores accionables, nunca excepciones crudas:** devolver `{"ok": False, "error": "...", "que_hacer": "..."}` para que el agente pueda autocorregirse.
4. **Probar el servidor MCP de forma aislada antes del agente** (sin LLM, sin costo, sin variabilidad).
5. **Pocas herramientas y cohesivas:** demasiadas herramientas (~20) degradan la selección del modelo frente a un conjunto acotado (~5).

---

## 2. Anatomía de un Agente de IA (10 Componentes)

Definición base (Russell & Norvig): percibe el entorno mediante sensores y actúa mediante actuadores maximizando desempeño.

**Ciclo invariante:** `PERCIBIR → PENSAR (razonar + planificar) → ACTUAR → APRENDER`

| # | Componente | Responsabilidad única |
| :---: | :--- | :--- |
| 1 | **Entorno** | Mundo exterior observado por sensores y modificado solo por actuadores |
| 2 | **Percepción** | Convierte entradas crudas (texto, audio, imagen) en estructura interpretable |
| 3 | **Memoria Corto Plazo (CP)** | Contexto FIFO del diálogo actual (context window) |
| 4 | **Memoria Largo Plazo (LP)** | Hechos persistentes entre sesiones (Vector Store / pgvector / RAG) |
| 5 | **Base de Conocimiento** | Hechos y reglas del dominio (políticas, tarifarios, ontologías) |
| 6 | **Caja de Herramientas** | Funciones invocables (`tool calling`) que dan acción exacta al LLM |
| 7 | **Motor de Razonamiento** | Aquí encaja el **LLM** (`temperature=0` para determinismo) |
| 8 | **Planificador** | Descompone metas complejas en secuencias de pasos (LangGraph) |
| 9 | **Actuador** | Único componente autorizado a modificar el entorno |
| 10 | **Módulo de Aprendizaje** | Métricas de uso, feedback humano (RLHF / calibración / fine-tuning) |

> **Conclusión arquitectónica:** El LLM es únicamente el motor de razonamiento; los otros 9 componentes son ingeniería de software clásica con bajo acoplamiento.

---

## 3. Integración LangChain + MCP y Controles de Seguridad

Stack base: `mcp`, `langchain`, `langgraph`, `langchain-mcp-adapters` (`MultiServerMCPClient` descubre dinámicamente las herramientas con `await cliente.get_tools()`).

### Instrucción de sistema con Alcance Negativo
- Declarar explícitamente: **QUÉ HACES**, **QUÉ NO HACES** (mínimo 3 prohibiciones con acción de derivación asociada) y **REGLAS DE FUNDAMENTACIÓN** (*"Nunca afirmes disponibilidad/estado sin consultarlo"*).

### Las Dos Guardas Obligatorias (en código, NO en el prompt)
1. **Límite de iteraciones (`recursion_limit`):** evita bucles infinitos y costo descontrolado.
2. **Ruta de escalamiento a humano:** al escalar debe transportar **todo el contexto** (consulta original, pasos ejecutados, datos recuperados y motivo).

### Acciones Irreversibles — Patrón de Confirmación en Dos Pasos
- **Reversibles** (consultar estado, cotizar, proponer horario): el agente puede ejecutarlas autónomamente.
- **Irreversibles** (registrar compromiso económico, cobrar, cancelar orden, emitir reclamo/indemnización, enviar notificación definitiva): exigen **testigo de un solo uso (token de confirmación)** implementado **en el servidor MCP**, no en el prompt:
  1. Agente prepara la acción → 2. Servidor emite testigo de un solo uso → 3. Humano aprueba → 4. Agente ejecuta consumiendo el testigo.

### Beneficios de Multiagentes (vs agente monolítico)
- **Aislamiento de contexto** (sin contaminación cruzada).
- **Especialización** por dominio.
- **Eficiencia de tokens** (salidas detalladas confinadas al subagente).
- **Ejecución paralela**.
