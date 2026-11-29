# Sesión 03 — De Flujos a Agentes: Orquestación e Integración

- **Fuente:** `automatizacion-proyecto/S03_De_flujos_a_agentes.pdf`
- **Docente:** Dr. Luis Vladimir Urrelo Huiman · UPAO ISIA · Semana 3
- **Entregable asociado:** **E3** (Flujo orquestado sobre el mismo proceso con al menos dos integraciones externas y una decisión asistida por modelo con salida estructurada y métricas).

---

## 1. La Frontera entre Flujo Determinista y Agente Autónomo

> La diferencia no es de sofisticación tecnológica, sino de **quién asume la responsabilidad de la ruta de ejecución**.

| Dimensión | Flujo Determinista | Agente Autónomo |
| :--- | :--- | :--- |
| **Ruta de ejecución** | Definida en tiempo de diseño | Decidida en tiempo de ejecución |
| **Entrada tolerada** | Estructurada o semiestructurada | Lenguaje natural abierto / multimodal |
| **Reproducibilidad** | Alta (determinista) | Variable (exige `temperature=0` y evaluación) |
| **Costo por ejecución** | Bajo y estable | Proporcional a tokens y pasos de trayectoria |
| **Depuración** | Directa siguiendo el grafo | Indirecta (requiere trazas y análisis de pasos) |
| **Modo de fallo** | Predecible (condición rota) | Difuso (respuesta plausible pero equivocada) |
| **Caso de uso natural** | Reglas estables y alto volumen | Entrada ambigua y excepciones frecuentes |

---

## 2. Patrones de Diseño (Anthropic) y Decisiones Asistidas por Modelo

1. **Salida estructurada (nunca prosa libre):** Forzar JSON/Pydantic validado por esquema explícito + principio de fallo seguro (si el esquema o la confianza falla, derivar a humano/cola).
2. **Taxonomía, umbral de confianza y derivación:**
   - Clasificación cerrada con categorías mutuamente excluyentes.
   - Calibración empírica del umbral sobre conjunto de prueba (matriz de confusión, precisión, recall, F1).
   - Regla típica: `confianza ≥ τ_auto` → ejecución automática; `< τ_auto` → revisión humana.
3. **Patrones agénticos (Anthropic *Building Effective Agents*):**
   - Encadenamiento (*Prompt Chaining*)
   - Enrutamiento (*Routing*)
   - Paralelización (*Parallelization*)
   - Orquestador-Trabajadores (*Orchestrator-Workers*)
   - Evaluador-Optimizador (*Evaluator-Optimizer*)

---

## 3. Arquitectura de Agentes de IA en n8n y Sistemas Multiagente

### Componentes de un Agente de IA
1. **Núcleo LLM:** Razonamiento, planificación y comprensión/generación de lenguaje natural.
2. **Herramientas y APIs:** Conexión con CRM, ERP, bases de datos SQL/NoSQL, almacenamiento nube, mensajería.
3. **Memoria:** Contexto de corto plazo (sesión) y persistente (Redis, PostgreSQL, Vector Stores como Pinecone/Weaviate/pgvector con búsqueda semántica).
4. **Orquestador:** Coordina los agentes y controla el flujo de trabajo.

### Tipos de Agentes
- **Conversacionales:** Diálogo interactivo (WhatsApp/chatbots).
- **De Automatización:** Ejecución sin intervención humana (procesamiento documental/datos).
- **De Decisión:** Análisis y recomendación/clasificación con reglas y políticas.
- **Multi-tarea:** Planificación, consulta y síntesis coordinada.

### Diseño de Prompts para Agentes
- Rol y capacidades explícitas.
- Pasos de razonamiento explícitos.
- Formato de salida estructurado (JSON).
- Manejo explícito de excepciones y datos faltantes (pedir aclaración antes de decidir).
- Iteración con retroalimentación y métricas.

---

## 4. Sistemas Multiagente en n8n — Metodología en 6 Pasos

Un sistema multiagente divide problemas complejos en **subagentes especializados** coordinados por un **agente orquestador** con memoria compartida y flujos bidireccionales:

1. **Identificar objetivo de automatización** y descomponer funciones especializadas.
2. **Definir agentes y subagentes:** rol específico, modelo adecuado (Gemini/Claude/GPT/Llama), system prompt claro, temperatura baja y límite de tokens.
3. **Configurar memoria compartida:** Memory Manager / Vector Store persistente (PostgreSQL/Redis/pgvector) y políticas de recuperación semántica.
4. **Integrar herramientas externas:** HTTP Request (APIs/CRMs/ERPs), SQL/NoSQL, Cloud Storage y mensajería.
5. **Orquestar con nodos de control:** `Switch` (enrutamiento condicional), `Merge` (consolidación), `Loop` (iteraciones controladas), `Error Handler` (timeouts, reintentos y rutas alternativas).
6. **Testeo, documentación y monitorización continua:** pruebas con casos límite y error, logging, métricas, alertas y optimización iterativa.

### Seguridad aplicable (OWASP Top 10 for LLM)
- Prevención de inyección de instrucciones (*Prompt Injection*).
- Manejo seguro y validación estricta de salidas del modelo antes de invocar acciones.
