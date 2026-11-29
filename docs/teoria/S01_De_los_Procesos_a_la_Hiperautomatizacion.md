# Sesión 01 — De los Procesos a la Hiperautomatización

- **Fuente:** `automatizacion-proyecto/S01_De_los_Procesos_a_la_Hiperautomatizacion.pdf`
- **Docente:** Dr. Luis Vladimir Urrelo Huiman · UPAO ISIA · Semana 1
- **Entregable asociado:** **E1** (Acta de constitución firmada, matriz de priorización/idoneidad, diagrama BPMN 2.0 AS-IS nivel analítico, hoja de muestreo y línea base con evidencia documental por fila).

---

## 1. Proceso, Procedimiento y Tarea

| Nivel | Pregunta | Propietario | Clave de automatización |
| :--- | :--- | :--- | :--- |
| **Proceso** | ¿Qué se logra? | Dueño del proceso (negocio) | **Aquí se mide el valor** (tiempo de ciclo, costo, error) |
| **Procedimiento** | ¿Cómo se ejecuta aquí? | Área que opera | Forma concreta en una organización |
| **Tarea** | ¿Cuál es la unidad indivisible? | Ejecutante | **Aquí operan las herramientas** |

> **Error más común:** Automatizar muchas tareas sin atacar el cuello de botella real (esperas), por lo que el tiempo de ciclo del proceso no mejora.

### Los 3 atributos constitutivos de un proceso bien definido
1. **Disparador:** Hecho concreto único que inicia el proceso (no "cuando hace falta" ni "depende").
2. **Participantes:** Quién ejecuta cada actividad y con qué responsabilidad (no genéricamente "el área").
3. **Resultado verificable:** Registro, documento o estado objetivo que marca el cierre.

### Clasificación en la cadena de valor
- **Estratégicos:** Excluidos del PIC (baja frecuencia, sin línea base estadística).
- **Misionales:** **Recomendados** — producen el bien/servicio entregado al cliente, alta frecuencia, mayor retorno.
- **De apoyo:** Viables solo si tienen volumen alto.

---

## 2. La Escalera de la Automatización (Niveles 0–4) e Hiperautomatización

| Nivel | Nombre | Qué hace | Limitación |
| :---: | :--- | :--- | :--- |
| **0** | Manual asistido | Plantillas, macros, hojas compartidas | Depende de la disciplina del operador |
| **1** | RPA (tareas) | Replica clics/teclado sobre UI | Frágil ante cambios de interfaz |
| **2** | Flujos e integración | Orquestación por API/eventos con lógica condicional explícita | No maneja lenguaje natural ni casos no previstos |
| **3** | Automatización cognitiva | Modelos clasifican, extraen o interpretan contenido no estructurado | El modelo decide pero no actúa solo |
| **4** | Automatización agéntica | Planifica, selecciona herramientas, ejecuta y verifica | Introduce incertidumbre y trayectorias variables |

- **Regla profesional:** **Ascender lo mínimo necesario.** Construir un agente donde bastaba un flujo con compuerta se paga en desarrollo, tokens, depuración y defensa ante jurado.
- **Tres preguntas de arquitectura:**
  1. ¿La entrada es estructurada? (Sí → nivel 2; texto libre/voz/imagen → mínimo nivel 3).
  2. ¿Reglas estables y enumerables? (Sí → tabla de decisión/DMN; matices contextuales → modelo).
  3. ¿Trayectoria varía según caso? (Bifurcaciones conocidas → flujo; secuencia distinta de consultas → agente).
- **Hiperautomatización:** NO es un nivel 5 ni RPA masivo; es la estrategia de aplicar coordinadamente varios niveles sobre una **cartera de procesos** con **infraestructura compartida**, gobierno común y medición centralizada (componentes reutilizables, no islas).

---

## 3. BPMN 2.0 — Nivel Analítico (Exigido en E1)

### Niveles de abstracción
- **Descriptivo:** Flujo general para validación inicial con negocio.
- **Analítico (EXIGIDO EN E1):** Incluye eventos de mensaje, temporizador, error/escalación, subprocesos, objetos/almacenes de datos, tipos de tarea, excepciones y esperas.
- **Ejecutable:** Expresiones formales para motor BPM (opcional).

### Subconjunto BPMN 2.0 exigido y evaluado
1. **Eventos:** Inicio (simple, mensaje, temporizador), intermedio de **temporizador** (esperas), intermedio de **mensaje** (espera de tercero), de **borde de error** (y escalación/temporizador), evento de fin (todo camino llega a uno).
2. **Actividades:** Tarea de usuario (persona + sistema), tarea manual (persona sin sistema), tarea de servicio (sistema automático), tarea de envío/recepción, tarea de regla de negocio, subproceso (colapsado o expandido).
3. **Compuertas:** Exclusiva (XOR), Paralela (AND), Inclusiva (OR), **Basada en eventos** ("lo que ocurra primero").
4. **Estructura y datos:** Piscina (participante autónomo), Carril (rol/área interna), Objeto de datos, Almacén de datos, Anotaciones de texto (tiempos medidos y supuestos).

### Las 10 Reglas Duras de Buena Formación BPMN 2.0
1. Un solo evento de inicio por piscina (salvo compuerta basada en eventos al inicio).
2. Todo camino termina en un evento de fin; ninguna rama queda colgando.
3. Toda compuerta que abre cierra con una del mismo tipo (o termina en evento de fin).
4. Las compuertas no deciden, solo encaminan: la decisión vive en la actividad anterior.
5. Los flujos de secuencia **nunca** cruzan bordes de piscina; entre piscinas solo van **flujos de mensaje** punteados.
6. Los flujos de mensaje conectan actividades o eventos de mensaje (o bordes de piscina black-box), **nunca** compuertas.
7. Las actividades se nombran en **infinitivo** (`"Validar solicitud"`, no `"Validación de solicitud"`).
8. Las compuertas se nombran como **pregunta** (`"¿Prendas aptas para lavado?"`).
9. Los flujos salientes de una compuerta exclusiva llevan la **condición** (`"Sí"`, `"No"`, etc.).
10. Granularidad consistente: usar subprocesos para encapsular bloques de distinto nivel de detalle.

### Los 7 Antipatrones Prohibidos
1. Dibujar un sistema informático como piscina propia (un sistema es una tarea de servicio o almacén de datos, o carril de sistema en TO-BE, no un participante autónomo).
2. "Diagrama de flujo disfrazado de BPMN" (tareas genéricas sin tipificar ni eventos tipificados).
3. **Esperas no modeladas** (omitir temporizadores oculta el ~90% del tiempo de ciclo).
4. **Proceso ideal presentado como AS-IS** (dibujar cómo *debería* funcionar invalida el diagnóstico).
5. Compuerta con una sola salida.
6. Actividades nombradas como sustantivos.
7. **Excepciones ausentes** (modelar solo el camino feliz; preguntar siempre *"¿y qué pasa cuando eso no sale así?"*).

---

## 4. Descubrimiento, Muestreo y Línea Base

### Técnicas de descubrimiento recomendadas
- **Recorrido guiado** (produce el modelo real) + **Análisis documental** (produce la línea base con marcas de tiempo verificables).
- Dos preguntas clave de entrevista: *"¿Y qué pasa cuando eso no sale así?"* y *"¿Cuándo fue la última vez que hiciste esto? Muéstramelo."*

### Las 5 Magnitudes Mínimas de la Línea Base
1. **Volumen mensual** (`ejecuciones / mes`).
2. **Tiempo de ciclo** (`horas`, extremo a extremo incluyendo esperas): reportar **mediana** (evita distorsión por extremos) y **máximo** (y media como referencia).
3. **Trabajo efectivo** (`minutos`, solo dedicación humana activa sin esperas).
4. **Tasa de error y reproceso** (`%` de casos con corrección posterior).
5. **Costo unitario y mensual** (`S/ por caso` y `S/ por mes`).

### Fórmulas clave (Parámetros Perú)
- `Eficiencia del ciclo (PCE) = Trabajo efectivo (h) / Tiempo de ciclo mediano (h)`
  - `PCE < 10%` ⇒ el problema son las **esperas**, no la velocidad de las tareas.
  - `Máximo > 3 × Mediana` ⇒ existe una clase de casos atípicos a identificar antes de diseñar.
  - `Tasa de reproceso > 10%` ⇒ el costo del error es un beneficio duro prioritario.
- `Costo horario = (Remuneración mensual × 1.45) / 192 h`
- `Costo unitario = (Trabajo efectivo / 60) × Costo horario + costos directos`
- `Costo mensual = Costo unitario × Volumen mensual`

### Rigor de muestreo y sesgos
- Mínimo 10–15 casos consecutivos reales (sin descartar casos ni elegir por conveniencia), con **referencia documental por cada fila** y **anonimización inmediata**.
- Evitar los 5 sesgos: caso ideal, omisión de esperas, efecto del observador, muestra por conveniencia, confusión de rol.

### Criterios de idoneidad del proceso candidato
- **Aptitud PIC:** (1) ≥20 ejecuciones/mes, (2) acceso real a datos/validador, (3) ciclo medible con evidencia, (4) admite decisión no trivial que justifique IA/LLM, (5) fallo no compromete vida/salud/derechos fundamentales.
- **Matriz de idoneidad (Lab 01):** 5 criterios puntuados 1–3 (`C1 Volumen`, `C2 Reglas estables`, `C3 Datos accesibles`, `C4 Acceso organización`, `C5 Impacto reconocido`). Puntaje ≥ 13 = Recomendado; 10–12 = Aceptable; < 10 = Descartar; **`C3 = 1` o `C4 = 1` ⇒ NO VIABLE**.
- **Matriz ponderada (Teoría S01):** 7 criterios ponderados (1–5, umbral > 3.0/5): Volumen 20%, Accesibilidad datos 20%, Costo actual 15%, Decisión no trivial 15%, Estabilidad reglas 10%, Disponibilidad integración 10%, Riesgo acotado 10%.
