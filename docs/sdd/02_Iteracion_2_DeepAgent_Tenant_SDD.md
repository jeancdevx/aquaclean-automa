# SDD — Iteración 2: Deep Agent de Incidencias y Escalado Multitenant

- **Metodología:** Spec-Driven Development (**SDD**) — *Constitución → Identificación del Deep Agent & Tenant → Especificaciones → Plan de Trabajo → Tareas → Validación*
- **Asignatura:** Automatización Inteligente de Procesos (`ISIA-114`) · UPAO · Semestre 2026-20
- **Alcance de la Iteración 2:** Evolución de la solución piloto hacia una **plataforma SaaS multitenant** (aislamiento físico por empresa en PostgreSQL RLS, Cloudflare R2 y checkpointer) e incorporación de la **Capa Multiagente IA** coronada por el **Deep Agent de Investigación y Dictamen de Incidencias Textiles** (`LangGraph` + `PostgresSaver` + `interrupt_before` + `FastMCP`).

---

## 1. Constitución de la Iteración 2 (Definida y Aprobada por Humanos)

### 1.1 Mandatos Innegociables para Escalado Multitenant e IA Segura
1. **Aislamiento físico en infraestructura, nunca en el prompt (OWASP / S12):**
   - Ningún servicio de aplicación (`core-api`, `agent-runtime`, `mcp-server`, `n8n`) se conecta como superusuario `postgres`; todos operan bajo el rol **`aquaclean_app` (`NOBYPASSRLS`)**.
   - Toda consulta SQL ejecuta `SET LOCAL app.current_tenant_id = '<tenant_id>';` con el `tenant_id` extraído del JWT firmado (nunca de un campo libre del body) sobre tablas protegidas con **`FORCE ROW LEVEL SECURITY`**.
   - Todos los objetos multimedia en Cloudflare R2 respetan `tenants/{tenant_id}/{stage}/{uuid}.{ext}` y todo `thread_id` de `PostgresSaver` se prefija con `{tenant_id}:{user_sub}:{session}`.
2. **Privacidad por rol dentro del mismo tenant (Anti-BOLA):** Un usuario con rol `CLIENT` solo puede consultar y operar sobre órdenes vinculadas a su identidad; nunca puede enumerar órdenes de otros clientes de la misma lavandería.
3. **Defensa contra Prompt Injection (OWASP LLM01 / S11):** Los 7 prompts del sistema están versionados en YAML (`prompts/v1/*.yaml`) con 6 bloques obligatorios (incluyendo `≥ 3` prohibiciones explícitas) y toda entrada externa entra encapsulada en `<entrada_usuario>...</entrada_usuario>` (neutralizando cierres de etiqueta sin importar mayúsculas/minúsculas).
4. **Freno determinista y doble compuerta HITL (OWASP LLM08 / S05 / S11):**
   - Todo ciclo iterativo del Deep Agent posee límite duro en código (`MAX_ITER = 3`, `recursion_limit = 15`).
   - Ninguna compensación económica, cancelación o cierre por abandono se ejecuta sin pausa **`interrupt_before=["ejecutar_compensacion_hitl"]`** en LangGraph y consumo atómico de un **testigo de confirmación de un solo uso** (`confirmacion_tokens`) en PostgreSQL.
5. **Eficiencia FinOps por rol de modelo (S09 / S13):** Ruteo, triaje visual y chat rápido corren en **`gemini-2.5-flash`**; el razonamiento profundo del Deep Agent (investigador + crítico) se reserva exclusivamente para incidencias complejas con **`gemini-2.5-pro`** (o escalado controlado).

---

## 2. Identificación y Documentación del Deep Agent y Modelo Multitenant

### 2.1 ¿Por qué el manejo de incidencias/reclamos requiere un Deep Agent?
En el proceso P1, las incidencias de prendas dañadas, manchas persistentes o extravíos parciales representan menos del `5%` del volumen mensual pero concentran el mayor impacto económico y reputacional. No pueden resolverse con un flujo fijo porque requieren **investigación multi-fuente iterativa**, contraste entre evidencia fotográfica de recepción vs. estado post-planta, verificación de si existió descargo firmado, consulta RAG sobre políticas textiles del tenant y **revisión crítica independiente** antes de proponer una compensación.

### 2.2 Arquitectura del Deep Agent (`services/agent-runtime/`)
```mermaid
flowchart TD
    START([Incidencia / Reclamo con Fotos R2]) --> INV
    INV["Subagente Investigador\n(Revisa historial QR, orden RLS,\ndescargo, evidencia R2 y RAG textil)\nEscribe hallazgos.md"] --> CRIT
    CRIT["Subagente Crítico / Auditor\n(Verifica consistencia con políticas,\ntope de indemnización y pruebas)\nEscribe dictamen.md"] --> GATE{"¿Aprobado por Crítico\no iteracion >= MAX_ITER (3)?"}
    GATE -->|"No (falta evidencia)"| INV
    GATE -->|"Sí"| PREP["Preparar testigo 1-uso\n(confirmacion_tokens)"]
    PREP --> PAUSE[["⏸️ interrupt_before\nPostgresSaver Checkpoint\n(Esperando TENANT_ADMIN)"]]
    PAUSE -->|"Aprobado con monto y testigo"| EXEC["ejecutar_compensacion_hitl\n(Consume testigo y aplica compensación)"]
    PAUSE -->|"Rechazado"| REJ["Cierre sin compensación\n(Auditoría registrada)"]
```

| Componente del Deep Agent | Implementación Real en Repositorio | Memoria / Artefacto | Control de Seguridad |
| :--- | :--- | :--- | :--- |
| **Estado Tipado + Artefactos** | [`graph/state.py`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/graph/state.py) | Diccionario `archivos` (`hallazgos.md`, `dictamen.md`), `iteracion_deep`, `tokens_turno_actual` | Estado prefijado con `tenant_id` |
| **Grafo con Checkpointer Persistente** | [`graph/builder.py`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/graph/builder.py), [`main.py`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/main.py) | `PostgresSaver` (`psycopg_pool.ConnectionPool` + `saver.setup()`) | `interrupt_before=["ejecutar_compensacion_hitl"]` + `recursion_limit=15` |
| **Subagente Investigador + Crítico** | [`graph/nodes.py`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/graph/nodes.py), [`prompts/v1/subagente_investigador.yaml`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/prompts/v1/subagente_investigador.yaml), [`subagente_critico.yaml`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/prompts/v1/subagente_critico.yaml) | Invocación real a `Gemini 2.5 Pro` vía [`core/llm.py`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/core/llm.py) | Freno duro `MAX_ITER = 3`; fallback determinista en entorno sin API key |
| **Herramientas Deterministas MCP** | [`services/mcp-server/src/mcp_server/tools/laundry_tools.py`](file:///home/jeancdevx/dev/aquaclean-automa/services/mcp-server/src/mcp_server/tools/laundry_tools.py) | `preparar_accion_irreversible`, `ejecutar_accion_con_testigo`, `buscar_conocimiento_rag` | Mutaciones reales atómicas en BD con `SET LOCAL` + consumo único de testigo |

### 2.3 Diseño Multitenant para Escalado (3 Tenants Semilla + Onboarding)
Cada lavandería opera como un **tenant aislado** con branding, tarifario DMN, umbrales HITL (`tau_auto`, `tau_rev`), políticas RAG y cola DLQ propios:

| Tenant ID | Organización | Sucursales | Umbrales HITL (`τ_auto` / `τ_rev`) | Aislamiento Verificado |
| :--- | :--- | :---: | :---: | :--- |
| `TEN-LAVA01` | Lavandería El Sol (Piloto Trujillo) | `SUC-01`, `SUC-02` | `0,90` / `0,65` | RLS + R2 `tenants/TEN-LAVA01/` + `PostgresSaver` |
| `TEN-LAVA02` | Lavandería Brisa Norte | `SUC-01` | `0,92` / `0,70` | RLS + R2 `tenants/TEN-LAVA02/` + `PostgresSaver` |
| `TEN-C003` | Atelier Textil Lima | `SUC-01` | `0,88` / `0,60` | RLS + R2 `tenants/TEN-C003/` + `PostgresSaver` |

---

## 3. Especificaciones Técnicas de la Iteración 2 (Revisadas por Humanos)

| Especificación | Ubicación | Contenido Clave |
| :--- | :--- | :--- |
| **Arquitectura Multiagente, MCP y Prompts v1.1** | [`docs/arquitectura/03_Arquitectura_Multiagentes_y_MCP.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/03_Arquitectura_Multiagentes_y_MCP.md) | 7 agentes/subagentes, zona HITL de 3 franjas (`auto`, `revision_mostrador`, `escalar_admin`), umbral RAG `0,72` y contratos FastMCP. |
| **Arquitectura de Despliegue y Observabilidad** | [`docs/arquitectura/01_Arquitectura_Tecnica_y_Stack.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/01_Arquitectura_Tecnica_y_Stack.md) | Topología Docker (`edge_net`, `internal_net`, `obs_net`), migración a AWS Bedrock AgentCore + Aurora Serverless v2 + `pgvector`. |
| **Suite de Pruebas Manuales E2E (Chat, POS, Planta, HITL)** | [`docs/Pruebas_Manuales_E2E.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/Pruebas_Manuales_E2E.md) | Escenarios paso a paso para probar Orquestador, Triaje Multimodal, Cambios en 2 Pasos, Deep Agent + HITL y aislamiento multitenant desde la interfaz web. |

---

## 4. Plan de Trabajo de la Iteración 2 (Revisado por Humanos)

| Fase | Objetivo | Entregables | Responsable |
| :--- | :--- | :--- | :--- |
| **I2-F1 · Aislamiento Multitenant Físico** | Activar `FORCE ROW LEVEL SECURITY` en 10 tablas, rol `aquaclean_app` (`NOBYPASSRLS`) y prefijos R2 por tenant | [`01_schema_multitenant_rls.sql`](file:///home/jeancdevx/dev/aquaclean-automa/infra/postgres/init/01_schema_multitenant_rls.sql), [`r2-storage.service.ts`](file:///home/jeancdevx/dev/aquaclean-automa/apps/core-api/src/integrations/r2/r2-storage.service.ts) | Morales Robles, Jeancarlo |
| **I2-F2 · Servidor FastMCP de Dominio** | Separar `Resources` (lectura) y `Tools` (mutaciones atómicas con testigo 1-uso) sin lanzar excepciones crudas | [`services/mcp-server/`](file:///home/jeancdevx/dev/aquaclean-automa/services/mcp-server/src/mcp_server/server.py) | Morales Robles, Jeancarlo |
| **I2-F3 · Motor LangGraph + Deep Agent + Gemini Real** | Conectar `ChatGoogleGenerativeAI` (`gemini-2.5-flash` / `gemini-2.5-pro`), visión multimodal, RAG `pgvector` y `PostgresSaver` con `interrupt_before` | [`services/agent-runtime/`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/main.py) | Morales Robles, Jeancarlo / Cuba Prieto, Mauricio |
| **I2-F4 · Consola Admin HITL + Observabilidad** | Habilitar aprobación/rechazo de dictámenes Deep Agent, reprocesamiento DLQ aislado por tenant y scraping Prometheus/Grafana | [`AdminHitlIsland.svelte`](file:///home/jeancdevx/dev/aquaclean-automa/apps/web-portal/src/components/AdminHitl/AdminHitlIsland.svelte), [`docker-compose.yml`](file:///home/jeancdevx/dev/aquaclean-automa/docker-compose.yml) | Leon Garcia, Axel / Valderrama Llajaruna, Enrique |
| **I2-F5 · Validación de Seguridad, RLS y Gobernanza** | Ejecutar suite RLS (`R1`–`R7`), pruebas pytest de LangGraph/MCP, auditoría anti-BOLA y CI en GitHub Actions | [`test_rls_isolation.py`](file:///home/jeancdevx/dev/aquaclean-automa/tests/e2/test_rls_isolation.py), [`.github/workflows/ci.yml`](file:///home/jeancdevx/dev/aquaclean-automa/.github/workflows/ci.yml) | Leon Garcia, Axel / Valderrama Llajaruna, Enrique |

---

## 5. Desglose de Tareas Ejecutadas (Iteración 2)

| ID | Tarea SDD | Estado | Evidencia Verificable |
| :--- | :--- | :---: | :--- |
| `T2.1` | Activar `FORCE ROW LEVEL SECURITY` y rol `aquaclean_app` (`NOBYPASSRLS`) + verificación automática al arrancar NestJS | **Completada** | [`database.service.ts`](file:///home/jeancdevx/dev/aquaclean-automa/apps/core-api/src/core/database/database.service.ts) |
| `T2.2` | Implementar 7 prompts YAML `v1.1` con delimitación anti-inyección case-insensitive y umbral RAG `0,72` | **Completada** | [`services/agent-runtime/src/agent_runtime/prompts/v1/`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/core/prompts.py) |
| `T2.3` | Integrar `ChatGoogleGenerativeAI` real (`flash`/`pro`) con visión multimodal, `PostgresSaver` y trazabilidad de tokens por turno en Prometheus | **Completada** | [`llm.py`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/core/llm.py), [`nodes.py`](file:///home/jeancdevx/dev/aquaclean-automa/services/agent-runtime/src/agent_runtime/graph/nodes.py) |
| `T2.4` | Implementar mutaciones atómicas reales en FastMCP (`CANCELAR_ORDEN`, `CERRAR_ABANDONO`, `REPROGRAMAR_RETIRO`, `APROBAR_COMPENSACION`) | **Completada** | [`laundry_tools.py`](file:///home/jeancdevx/dev/aquaclean-automa/services/mcp-server/src/mcp_server/tools/laundry_tools.py) |
| `T2.5` | Endurecer `core-api` (anti-BOLA para rol `CLIENT`, validación anti-path-traversal en R2, protección replay `409 Conflict` en HITL/DLQ, token interno `X-Internal-Token`) | **Completada** | [`orders.service.ts`](file:///home/jeancdevx/dev/aquaclean-automa/apps/core-api/src/modules/orders/orders.service.ts), [`hitl.service.ts`](file:///home/jeancdevx/dev/aquaclean-automa/apps/core-api/src/modules/hitl/hitl.service.ts) |
| `T2.6` | Conectar Prometheus a `internal_net` para scraping real de `core-api` y `agent-runtime`, y configurar pipeline CI | **Completada** | [`docker-compose.yml`](file:///home/jeancdevx/dev/aquaclean-automa/docker-compose.yml), [`ci.yml`](file:///home/jeancdevx/dev/aquaclean-automa/.github/workflows/ci.yml) |

---

## 6. Validación de la Iteración 2

- **Aislamiento físico PostgreSQL RLS (`test_rls_isolation.py`):** 7/7 aserciones verifican que `aquaclean_app` tiene `rolbypassrls = false`, `TEN-LAVA01` y `TEN-LAVA02` ven exclusivamente sus filas, un tenant no puede modificar ni borrar registros de otro y `pgvector` opera sobre embeddings de 768 dimensiones.
- **Pausa y reanudación del Deep Agent (`test_agent_runtime.py`):** Verifica que los 7 prompts cumplen los 6 bloques de S11, que el escape anti-inyección bloquea `</entrada_usuario>` y `</ENTRADA_USUARIO>`, que `interrupt_before` detiene el grafo antes de `ejecutar_compensacion_hitl` generando `hallazgos.md` y `dictamen.md`, y que solo reanuda tras recibir aprobación HITL y testigo de un solo uso.
- **Mutación atómica FastMCP (`test_mcp_server.py`):** Verifica bloqueo de órdenes de riesgo sin descargo y ejecución real de `UPDATE ordenes_lavanderia` al consumir un testigo válido.
- **Seguridad BFF (`core-api.spec.ts`):** Verifica aislamiento R2 por prefijo, bloqueo de path traversal (`../`), bloqueo de MIME no permitido, `RolesGuard` y métricas Prometheus.
