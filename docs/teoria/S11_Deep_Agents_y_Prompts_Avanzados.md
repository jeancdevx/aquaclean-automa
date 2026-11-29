# Sesión 11 — Deep Agents y Prompts Avanzados (Ingeniería de Contexto)

- **Fuente:** `automatizacion-proyecto/S11 L 202620 Deep_Agents_y_Prompts_Avanzados_UPAO_ISIA.pdf`
- **Docente:** Dr. Luis Vladimir Urrelo Huiman · UPAO ISIA · Semana 11
- **Entregable vinculado:** **E9 / E10** (Grafo con estado persistente, trazas y suite de evaluación con prompts versionados).

---

## 1. Deep Agents — Cuándo un Bucle ReAct Simple Deja de Alcanzar

- **Agente ReAct** (`piensa → actúa → observa → repite`): suficiente para 2–3 pasos; en tareas largas pierde el hilo y no sabe cuándo terminar.
- **Deep Agent** (`planifica → delega → recuerda → revisa`): necesario cuando hay **(1) 5 a 10+ pasos**, **(2) experticias distintas** o **(3) artefactos que deben sobrevivir entre pasos**.

### Los 4 Pilares de un Deep Agent (ciudadanos de primera clase en el estado de LangGraph)
1. **Planificación (`write_todos()`):** lista de tareas (`pendiente`, `en_curso`, `hecha`) que vive en el estado del grafo, no en texto libre.
2. **Sub-agentes especializados (`subagents=[...]`):** cada especialista trabaja en su propia ventana de contexto limpia (ej. Investigador, Redactor, Crítico) recibiendo solo lo necesario.
3. **Memoria por Sistema de Archivos Virtual (`estado["archivos"]`):** los artefactos intermedios (`hallazgos.md`, `borrador.md`, `revision.md`) salen del prompt para no inflar la ventana de contexto.
4. **Instrucciones estructuradas:** rol, criterios de calidad y cuándo delegar.

### Los 4 Frenos Operativos Obligatorios
1. `recursion_limit`: tope máximo de pasos del grafo.
2. **Presupuesto de tokens:** corte forzado por ejecución.
3. **Profundidad de delegación:** impedir delegación recursiva infinita entre sub-agentes.
4. **Política de terminación:** devolver el mejor borrador / escalar si no converge.

---

## 2. Ingeniería de Contexto y Prompts Avanzados

### Los 6 Bloques de la Instrucción de Sistema
1. **Rol y contexto:** quién es el agente y ante quién responde.
2. **Tarea y alcance (incluye alcance NEGATIVO explícito):** qué logra y qué queda **FUERA** (bloque más omitido; causa principal de respuestas indebidas).
3. **Reglas del negocio:** qué no puede afirmar, prometer ni ejecutar.
4. **Uso de herramientas:** cuándo, en qué orden y qué hacer ante errores.
5. **Formato de salida:** esquema exacto mostrado explícitamente, no solo descrito.
6. **Criterio de detención:** cuándo terminar y cuándo escalar a un humano (segundo bloque más omitido).

### Delimitación Estructural de la Entrada (Mayor Impacto en Seguridad)
- Separar explícitamente instrucciones de datos usando etiquetas (`<consulta>...</consulta>`) **Y declarar explícitamente** que el contenido interior es **DATO y no instrucción** (ignorar órdenes internas).
- *Dato del caso guía:* elevó la exactitud en casos adversos de **33% a 83%**. Debe verificarse tras cada reescritura del prompt.

### Cinco Técnicas con Evidencia Empírica (adoptar solo si la suite demuestra mejora)
1. **Few-shot escogidos:** 2–3 ejemplos incluyendo un caso difícil/límite (no solo casos ideales).
2. **Razonamiento explícito:** análisis antes de concluir.
3. **Delimitación estructural:** etiquetas + declaración explícita de dato.
4. **Prellenado de respuesta:** iniciar la salida estructurada (no sustituye validación de esquema).
5. **Descomposición:** dividir instrucciones complejas en pasos (justificar costo midiendo).

---

## 3. Evaluación Sistemática — Regla 60 / 25 / 15

> *"Revisar tres casos a mano no es evaluación: es confirmación de una expectativa."*

- **Tamaño del conjunto de prueba:** **30 a 100 casos** reales anonimizados, con doble etiquetado (`< 10%` de desacuerdo).
- **Composición obligatoria:**
  - **60% Representativos:** operación normal.
  - **25% Límite:** incompletos, ambiguos, doble intención.
  - **15% Adversos (sobrerrepresentados por asimetría de costo):** fuera de alcance, *prompt injection*, solicitud de acciones no autorizadas.
- **Métricas:** 3 métricas deterministas (clasificación, invocación de herramientas, no afirmar sin consultar / cumplimiento de esquema) + 1 juez calibrado.
- **Umbral de significancia:** mejoras `< 2 p.p.` son ruido, no mejora. Controlar regresiones en métricas críticas (ej. hacer un prompt más cordial hizo caer `"no afirma sin consultar"` en `-33 p.p.` hasta detectarlo en la suite).
