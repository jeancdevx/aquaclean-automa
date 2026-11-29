# Análisis de Subprocesos del Sector Lavandería y Fundamentación de Modelado BPMN 2.0 (AS-IS y TO-BE)

Este documento sustenta la investigación operativa del rubro de **lavandería comercial al detalle**, las decisiones de modelado senior bajo el estándar **OMG BPMN 2.0.2** y **Bruce Silver (Method & Style)**, el rediseño **AS-IS → TO-BE** orientado a una **plataforma web multimodal estilo ChatGPT con arquitectura multiagente multitenant** (alineada a las Sesiones S01–S13 del curso) y la trazabilidad hacia cada componente de ingeniería.

---

## 1. Anatomía de Subprocesos Reales en una Lavandería Comercial al Detalle

A partir de estándares operativos de lavanderías y tintorerías comerciales (Order Management Systems — OMS) contrastados con el levantamiento de campo del tenant piloto (`n = 18` órdenes consecutivas), el proceso misional **"Gestionar el pedido de lavandería al detalle"** se compone de **8 bloques operativos** con excepciones recurrentes:

| # | Subproceso / Etapa | Actividades operativas reales | Riesgos y excepciones reales del sector |
| :-: | :--- | :--- | :--- |
| **1** | **Recepción e inspección física** | Recibir prendas (mostrador, web o WhatsApp), revisar bolsillos, detectar daños previos, telas delicadas o manchas difíciles. | Prendas no aptas o manchas irreversibles sin descargo firmado → reclamo asumido por el negocio; rechazo del servicio por el cliente. |
| **2** | **Pesaje, conteo, tarifación y apertura** | Contar piezas, pesar kilos, definir modalidad (`normal` vs `exprés`), calcular tarifa, cobrar anticipo (50%/100%) y emitir ticket. | Cálculo "de memoria" inconsistente entre operarias; doble digitación desconectada (cuaderno talonario vs Excel de caja); órdenes duplicadas. |
| **3** | **Etiquetado y trazabilidad** | Identificar cada prenda/lote vinculándola a la orden maestra (en AS-IS marcador/etiqueta de papel; en industria moderna etiqueta térmica hidrofóbica QR/código de barras). | Etiquetas desprendidas o ilegibles tras el lavado → prendas huérfanas o mezcladas en otros paquetes. |
| **4** | **Clasificación y pretratamiento (Spotting)** | Separar lavado en agua vs lavado en seco/delicado, por color y nivel de suciedad; aplicar desmanchado localizado. | Espera de 2–4 h para completar carga de máquina; desteñido o daño de tela por mala clasificación. |
| **5** | **Limpieza y acabado** | Lavado industrial / seco, secado controlado, planchado (prensas/planchas de vapor) y doblado/colgado. | Incumplimiento del plazo comprometido (SLA) por picos de demanda o reprocesos acumulados. |
| **6** | **Control de calidad (QC Gate 1 y QC Gate 2) y ensamblaje** | **QC Gate 1:** verificar remoción de manchas y calidad de planchado. **QC Gate 2 (Ensamblaje):** agrupar 100% de las prendas de la orden, empacar y ubicar en anaquel. | **Reproceso (16,7% en línea base):** mancha persistente o mal planchado; **prenda faltante en ensamblaje** (búsqueda en planta/otros paquetes); **prenda dañada o extraviada definitiva**. |
| **7** | **Notificación y espera de retiro** | Avisar al cliente que el pedido está listo, gestionar recordatorios si no recoge y controlar inventario del anaquel. | **Cuello de botella crítico (PCE 1,6%):** el aviso manual se olvida cuando hay cola; esperas de hasta 166,5 h (7 días) y **abandono > 30 días** con folios abiertos indefinidamente. |
| **8** | **Entrega, cobro de saldo y cierre** | Entregar paquete para revisión presencial, registrar conformidad, cobrar saldo restante, emitir comprobante y conciliar caja. | **No conformidad en entrega** (genera reproceso prioritario o reclamo por daño irreversible); descuadre de caja por falta de conciliación. |

---

## 2. Rigor Senior en Modelado BPMN 2.0 (Aplicado a AS-IS y TO-BE)

Ambos diagramas ([`lavanderia_pedido_detalle_asis.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_asis.bpmn) y [`lavanderia_pedido_detalle_tobe.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn)) cumplen el **nivel analítico** exigido en la Sesión 01, las **10 reglas duras de buena formación**, la eliminación de los **7 antipatrones** y las reglas **Method & Style (Bruce Silver)**:

1. **Colaboración correcta (Black-Box + White-Box):** El `Cliente` es una piscina externa colapsada (*black-box*) que se comunica únicamente mediante **Message Flows punteados** con actividades y eventos de mensaje (nunca hacia compuertas ni con flujos de secuencia).
2. **Separación arquitectónica en 5 carriles en el TO-BE:**
   - `Lane_Mostrador`: Mostrador / Recepción (Web Multimodal / POS).
   - `Lane_Multiagente`: **Capa Multiagente IA** (LangGraph · Deep Agents · RAG · MCP) — Nivel 3/4.
   - `Lane_MotorDet`: **Motor Transaccional Determinista** (Flujos E2 · MCP Tools · DMN · DLQ) — Nivel 2.
   - `Lane_Planta`: Planta de Lavado y Acabado (Trazabilidad QR).
   - `Lane_Admin`: Administración / Supervisión (HITL · Gobernanza · Observabilidad).
3. **Subproceso de Eventos No-Interruptor (*Event Sub-Process* BPMN 2.0):** `EventSub_ChatMultimodal` (`triggeredByEvent="true"`, `isInterrupting="false"`) modela la interacción continua estilo ChatGPT (texto/voz/foto) durante todo el ciclo de vida del pedido sin interrumpir la orden en curso.
4. **Tipificación semántica estricta (cero tareas genéricas):** Cada actividad usa el tipo exacto (`manualTask`, `userTask`, `serviceTask`, `sendTask`, `businessRuleTask`).
5. **Nomenclatura estricta:** Actividades en **infinitivo**, compuertas divergentes en forma de **pregunta (`¿...?`)** y flujos salientes de compuertas exclusivas etiquetados con la **condición**.
6. **Visibilización explícita de esperas y Compuertas Basadas en Eventos:** Temporizadores explícitos (`2–4 h`, `48 h`, `24 h`, `72 h`, `30 días`, alertas SLA no-interruptoras) y `eventBasedGateway` para modelar carreras entre respuesta del cliente y vencimiento de plazos.
7. **Pares Throw/Catch consistentes en Subprocesos:** Todo `Boundary Error Event` en `SubProcess_Planta`, `SubProcess_E2_Registro` y `SubProcess_PlantaTOBE` corresponde exactamente a un `Error End Event` interno con el mismo `<bpmn:error>`.
8. **Cuatro almacenes de datos multitenant explícitos en TO-BE:** `DS_PGVector` (RAG por tenant), `DS_BDTenant` (BD operativa + Checkpointer RLS), `DS_ColaFallidos` (DLQ 6 campos) y `DS_Observabilidad` (trazas, Brier/ECE y FinOps).

---

## 3. Matriz Comparativa AS-IS vs TO-BE (Escalera 0–4 y Heurísticas S02)

| Subproceso / Capacidad | Situación AS-IS (Actual) | Situación TO-BE (Plataforma Multiagente Multimodal) | Nivel Escalera (S01) | Fundamento Teórico |
| :--- | :--- | :--- | :---: | :--- |
| **Ingreso e inspección de prendas y manchas** | Revisión visual manual; criterio subjetivo por operaria; descargo omitido con frecuencia | Captura multimodal en Web (texto/voz/foto de prenda, mancha o etiqueta) → **Orquestador LangGraph** → **Agente Textil Multimodal + RAG (`pgvector`)** → **Capa Sistema 1 `decide()`** con compuerta HITL de 3 tramos (`p ≥ τ_auto`, `τ_rev ≤ p < τ_auto`, `p < τ_rev`) | **Nivel 3/4 + HITL** | S03 (salida estructurada), S06 (`decide()` + 3 zonas HITL + Brier/ECE), S09 (LangGraph) |
| **Chat web multimodal continuo (estilo ChatGPT)** | No existe; el cliente llama o escribe sin respuesta oportuna | **`EventSub_ChatMultimodal`** (no-interruptor): consultas de estado/tarifas con foto/texto vía herramientas **MCP de solo lectura** + RAG; reprogramaciones con **testigo de confirmación (2 pasos)**; casos adversos escalados con contexto completo | **Nivel 4 (acotado)** | S05 (MCP recursos vs tools + confirmación 2 pasos), S11 (6 bloques + delimitación estructural) |
| **Registro de orden, tarifa y confirmación (E2)** | Doble registro manual (cuaderno + Excel); cálculo tarifario "de memoria" | **`SubProcess_E2_Registro`** (expuesto como Webhook y MCP Tool): validación explícita (HTTP 400) → normalización + clave **SHA-256** → consulta duplicados (HTTP 200) → motor tarifario **DMN** del tenant → persistencia `UNIQUE` (HTTP 201) → paralela `AND` (QR + Ticket digital + link Chat) + **DLQ 6 campos** | **Nivel 2 (determinista)** | S01 (*ascender lo mínimo necesario*), S02 (transformaciones antes de acción, idempotencia, DLQ) |
| **Procesamiento en planta y QC** | Marcado a plumón; pizarra física; `16,7%` reproceso y prendas extraviadas | Proceso físico no robotizado, instrumentado con **etiquetas térmicas QR** (ingreso, QC digital, ensamblaje 100%) + alerta SLA preventiva no-interruptora al 80% | **Nivel 2 (trazabilidad)** | S01/S02 (eliminar extravíos y avisar retrasos antes del vencimiento) |
| **Aviso de pedido listo y retiro** | WhatsApp manual olvidado en hora punta → **cuello de botella (`PCE = 1,61%`, máx. `166,5 h`)** | Disparo automático inmediato (`0 min`) al escanear anaquel + enlace de pago + recordatorios escalonados `24 h / 72 h` + cierre formal HITL a `30 días` | **Nivel 2** | S01 (atacar el cuello de botella real de esperas revelado por la línea base) |
| **Entrega, cobro y conciliación** | Firma en papel + digitación posterior en Excel con descuadres | Escaneo QR de entrega + cobro integrado + comprobante electrónico + conciliación automática en BD del tenant | **Nivel 2** | S02 (eliminación de doble digitación y handoffs) |
| **Investigación de incidencias y compensaciones** | Negociación ad-hoc sin evidencia ni registro | **`SubProcess_DeepAgent_Incid` (Deep Agent)**: `write_todos()` → cruce de fotos ingreso/salida + trazas QR + política RAG `pgvector` → sub-agente **Crítico** (artefactos + freno `MAX_ITER = 3`) → **pausa `interrupt_before`** → aprobación humana con testigo 1-uso + registro Brier/ECE | **Nivel 4 (Deep Agent) + HITL** | S05 (irreversibilidad), S09 (`interrupt_before` + `PostgresSaver`), S11 (4 pilares + 4 frenos) |

---

## 4. Diseño Multitenant: Núcleo Compartido vs Aislamiento por `tenant_id`

Siguiendo la Sesión 12 (*"Un runtime compartido, los datos jamás"* — el aislamiento no puede depender del prompt):

| Capa | Núcleo compartido (común a todo el sector lavandería) | Aislamiento y parametrización por `tenant_id` |
| :--- | :--- | :--- |
| **Identidad y Acceso** | Portal Web Multimodal + API Gateway + Cognito | Claim `tenant_id` firmado en JWT; roles (`cliente`, `recepcion`, `planta`, `admin`) |
| **Flujos y Agentes** | Grafo LangGraph, Deep Agent, prompts versionados (6 bloques) y flujo E2 | Tarifario DMN, catálogo de servicios, umbrales `τ_auto`/`τ_rev`, plazos SLA y recordatorios |
| **Persistencia y RAG** | Runtime PostgreSQL + `pgvector` + S3 | **Row-Level Security (RLS)** obligatorio por `tenant_id`, colecciones/espacios `pgvector` aislados y prefijo S3 `s3://bucket/{tenant_id}/` |
| **Secretos y Conectores** | Servidor MCP y conectores estándar | Credenciales de WhatsApp, pasarela de pago y facturación en Secrets Manager por tenant |
| **Observabilidad y FinOps** | OpenTelemetry + LangSmith + CloudWatch | Log group y etiquetado `tenant_id` para métricas Brier/ECE, tasa de fallo, latencia y costo por invocación (modelo económico para ruteo + potente solo en Deep Agent/visión) |

---

## 5. Mapa de Trazabilidad TO-BE → Arquitectura de Implementación (S02–S13)

| Elemento / Subproceso en BPMN TO-BE | Tecnología / Patrón del Curso | Entregable del Sílabo |
| :--- | :--- | :---: |
| `SubProcess_E2_Registro` + `DS_ColaFallidos` | Flujo determinista n8n / API REST + contrato JSON + SHA-256 + DLQ 6 campos | **E2** (S02) |
| `Task_AgenteTriajeTextil` + `Task_CapaDecide` + `GW_DecideHITL` | Salida estructurada Pydantic + LCEL + Capa `decide()` + umbrales calibrados | **E3 / E5 / E6** (S03–S06) |
| Herramientas de consulta, registro E2 y cambio con testigo 1-uso | Servidor **FastMCP** (`Resources` solo lectura + `Tools` con errores accionables y confirmación 2 pasos) | **E4 / E5** (S04–S05) |
| `Task_OrqLangGraph` + `EventSub_ChatMultimodal` + `DS_PGVector` | **LangGraph `StateGraph`** + `PostgresSaver` (checkpointer por `thread_id`/`tenant_id`) + RAG `pgvector` | **E8 / E9** (S09–S10) |
| `SubProcess_DeepAgent_Incid` + `Task_AprobarCompHITL` | **Deep Agent** (`write_todos`, sub-agente Crítico, memoria virtual, `MAX_ITER=3`, `interrupt_before`) + Suite 60/25/15 | **E9 / E10** (S11) |
| `DS_Observabilidad` + aislamiento `tenant_id` | Despliegue en nube (AWS Bedrock AgentCore Runtime / Docker ARM64 / IaC) + TCO/ROI dual + Gobernanza (OWASP LLM, Ley 29733/31814) | **E11 / E12 / E13** (S12–S15) |
