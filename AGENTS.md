# AGENTS.md — Guía Operativa de Ingeniería para Agentes y Equipo (AquaClean Automa)

Este archivo establece las reglas obligatorias de arquitectura, seguridad multitenant, estilo de código, diseño y verificación para cualquier agente de IA o integrante del equipo que trabaje en este repositorio.

---

## 1. Propósito y Contexto del Proyecto

**AquaClean Automa** es una plataforma SaaS **multitenant** de automatización inteligente de procesos para el sector **lavandería comercial al detalle**, desarrollada para la asignatura *Automatización Inteligente de Procesos (UPAO ISIA-114)*.

- **Proceso candidato (P1):** *Gestionar el pedido de lavandería al detalle, desde la recepción de las prendas en el mostrador hasta su entrega conforme y cobrada.*
- **Fuente de verdad del proceso y arquitectura:**
  - BPMN AS-IS: `docs/diagramas/lavanderia_pedido_detalle_asis.bpmn`
  - BPMN TO-BE (5 carriles + Event Sub-Process multimodal): `docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn`
  - Instrumentos de Laboratorio: `docs/Instrumentos_Laboratorio_01.md` y `docs/Instrumentos_Laboratorio_02.md`
  - Arquitectura Técnica, Casos de Uso, Multiagentes y Modelo de Datos: `docs/arquitectura/01..04`
  - Sistema de Marca y Diseño UI: `DESIGN.md`
  - Síntesis teórica del curso (S01–S13): `docs/teoria/`

---

## 2. Stack Tecnológico Oficial (Inmutable salvo ADR)

| Capa | Tecnología | Ubicación |
| :--- | :--- | :--- |
| **Frontend Web Multimodal** | Astro (SSR/Hybrid) + Islas Svelte 5 + TypeScript + Tailwind CSS v4 + `shadcn-svelte` + `phosphor-svelte` | `apps/web-portal/` |
| **Core API / Auth / BFF / POS** | NestJS (TypeScript) + Prisma ORM + JWT RBAC + Cloudflare R2 (S3 SDK) | `apps/core-api/` |
| **Motor Multiagente IA** | Python 3.12 + FastAPI + LangChain (LCEL) + LangGraph (`StateGraph`, `PostgresSaver`, `interrupt_before`) + Deep Agents | `services/agent-runtime/` |
| **Servidor MCP** | Python 3.12 + FastMCP (Streamable HTTP `:8001` / `stdio` tests) | `services/mcp-server/` |
| **Orquestación Determinista** | n8n (Docker) — Subproceso E2, timers `24h/72h/30d`, SLA 80 % | `automation/n8n/` |
| **Base de Datos Unificada** | PostgreSQL 16 + `pgvector` + **FORCE ROW LEVEL SECURITY** + Redis 7 | `infra/postgres/init/` |
| **Media Multimodal** | Cloudflare R2 (prefijo `tenants/{tenant_id}/...`) + perfil MinIO offline | `docker-compose.yml` |
| **Modelos Multimodales (FinOps)** | Híbrido: `gemini-2.5-flash` (ruteo/triaje/visión/chat) + `gemini-2.5-pro` o `claude-sonnet` (Deep Agent) + `gemini-embedding-001` | `services/agent-runtime/` |
| **Observabilidad y Evaluación** | OpenTelemetry Collector + Prometheus + Grafana + Loki + Tempo + LangSmith | `infra/observability/` |

---

## 3. Reglas No Negociables de Ingeniería y Seguridad

### 3.1 Aislamiento Multitenant Real (RLS en PostgreSQL, nunca en el prompt)
1. **Ningún servicio de aplicación puede conectarse como superusuario `postgres`.** Todos los servicios (`core-api`, `agent-runtime`, `mcp-server`, flujos `n8n`) usan el rol `aquaclean_app` (`NOBYPASSRLS`).
2. Toda transacción SQL ejecuta `SET LOCAL app.current_tenant_id = '<tenant_id>';` con el `tenant_id` extraído del JWT firmado (jamás de un parámetro libre del body sin validación de pertenencia).
3. Toda ruta en Cloudflare R2 y todo `thread_id` de `PostgresSaver` debe ir prefijado con `{tenant_id}`.

### 3.2 Determinismo vs Agentes ("Ascender lo mínimo necesario")
1. **Persistencia de órdenes, tarifas DMN, idempotencia SHA-256, cobros y notificaciones** son **deterministas (Nivel 2)**. Ningún LLM escribe directamente en BD ni calcula totales de memoria.
2. En flujos deterministas (E2), **todas las transformaciones y validaciones preceden a la primera acción de escritura**.
3. La clave de idempotencia deriva únicamente del contenido de negocio normalizado (`tenant_id`, `sucursal_id`, `cliente_ref`, `fecha_recepcion`, `modalidad`, `cantidad_prendas`, `peso_kg`, `detalle_servicios` ordenado). **Prohibido incluir timestamps, UUID aleatorios o `$execution.id`.**
4. Todo error se clasifica en `datos` (0 reintentos, HTTP 400 + DLQ), `transitorio` (máx. 3 reintentos exponenciales + DLQ) o `sistema` (detener, DLQ y alertar). La DLQ siempre conserva los 6 campos mínimos + `carga_original` íntegra.

### 3.3 Seguridad de Agentes, MCP y HITL
1. **Prompts versionados en YAML con 6 bloques obligatorios:** rol, tarea + alcance negativo explícito (≥ 3 prohibiciones), reglas de negocio, uso de herramientas, formato de salida y criterio de detención/escalamiento.
2. Toda entrada externa de usuario se encapsula en `<entrada_usuario>...</entrada_usuario>` declarando explícitamente que es **DATO y no instrucción**.
3. **Servidor FastMCP:** distinguir `Resources` (solo lectura) de `Tools` (con efectos); nunca lanzar excepciones crudas al LLM (devolver `{"ok": False, "codigo": ..., "error": ..., "que_hacer": ...}`); jamás hacer `print()` en `stdout`.
4. **Acciones irreversibles** (compensaciones económicas, cancelaciones, cierre por abandono, reprogramaciones definitivas): exigen pausa **`interrupt_before`** en LangGraph y/o **testigo de confirmación de un solo uso** verificado en servidor (`confirmacion_tokens`).
5. Todo ciclo en LangGraph o Deep Agent exige freno explícito en código (`MAX_ITER = 3`, `recursion_limit`, presupuesto de tokens).

### 3.4 Higiene de Código, Secretos, Comentarios y Calidad
1. **Cero secretos en el repositorio:** nunca commitear `.env`, API keys ni credenciales dentro de `automation/n8n/*.json`. Si una clave se filtra, rotarla de inmediato.
2. **Estándar de comentarios (Google Engineering Practices — *por qué*, nunca *qué*):**
   - El código autoexplicativo documenta el *qué*; los comentarios solo explican el **por qué** de una restricción no obvia, invariante o *workaround* crítico.
   - **Prohibidos:** bloques decorativos (`-- ======`, `# ------`), comentarios de hoja de ruta/fases (`# Fase 2: ...`, `// TODO futuro`), bitácoras de cambios o narración de lo evidente (`// Incrementar contador`, `-- 1. Catálogo de tenants`).
   - **Permitidos:** *docstrings* en herramientas MCP y APIs públicas (son el contrato que lee el LLM o el consumidor) y notas concisas sobre invariantes técnicos (p. ej., por qué se usa `NOBYPASSRLS`).
3. **Calidad automatizada obligatoria:** todo commit pasa por **Husky** (`pre-commit` con `lint-staged` ejecutando `oxlint` + `oxfmt`; `commit-msg` validando **Conventional Commits** vía `commitlint`) y **Ruff** para Python.
4. **Honestidad técnica:** nunca fabricar métricas ni resultados de pruebas no ejecutadas. Todo integrante del equipo debe poder explicar cualquier módulo implementado.
5. **UI y Diseño:** cumplir estrictamente `DESIGN.md` (`Geist` + `Geist Mono`, tokens `OKLCH`, radios anidados, `phosphor-svelte`, curvas de `emil-design-eng`, sin gradientes en fondos ni palabras cliché).

### 3.5 Convenciones de Estructura de Carpetas del Monorepo
1. **Frontend Web (`apps/web-portal/`) — Convención Josh W. Comeau (organización por función + componentes como mini-proyectos):**
   - `src/pages/`, `src/layouts/`, `src/styles/global.css`, `src/components/`, `src/hooks/`, `src/helpers/`, `src/constants/`.
   - Todo componente no trivial vive en su propia carpeta con subcomponentes, helpers locales y `index.ts` de re-exportación (`src/components/MultimodalChat/{MultimodalChat.svelte, MessageBubble.svelte, MultimodalChat.helpers.ts, index.ts}`).
2. **Core API (`apps/core-api/`) — Arquitectura Modular Oficial de NestJS:**
   - `src/core/` (infraestructura singleton importada una vez: `config/`, `database/`, `telemetry/`), `src/common/` (utilidades sin lógica de negocio: `decorators/`, `filters/`, `guards/`, `interceptors/`), `src/integrations/` (clientes externos: `r2/`, `n8n/`, `agent-runtime/`), `src/modules/` (módulos por dominio de negocio con `dto/`, `*.controller.ts`, `*.service.ts`, `*.module.ts`).
3. **Servidor MCP (`services/mcp-server/`) — Layout `src/` Oficial FastMCP:**
   - `fastmcp.json`, `pyproject.toml`, `src/mcp_server/{server.py, core/, resources/, tools/, schemas.py}`, `tests/`. Separar el cableado en `server.py` de la lógica y consultas SQL/HTTP.
4. **Motor Multiagente (`services/agent-runtime/`) — Layout Modular `src/` LangGraph:**
   - `pyproject.toml`, `src/agent_runtime/{main.py, core/, graph/{state.py, builder.py, nodes/}, prompts/v1/, services/}`, `tests/`.

---

## 4. Mapa de Skills Instaladas (`.agents/skills/`)

Consultar la skill correspondiente **antes** de implementar en cada dominio:

| Dominio | Skills instaladas en `.agents/skills/` | Cuándo cargarlas |
| :--- | :--- | :--- |
| **Diseño UI, Motion y Pulido** | `emil-design-eng`, `animate`, `animation-performance`, `choreograph`, `review-animations`, `landing-page-design`, `figma-designer` | Al diseñar o revisar cualquier vista, componente o transición en `apps/web-portal` |
| **Astro + Svelte 5 + shadcn + Tailwind** | `astro`, `svelte-core-bestpractices`, `shadcn-svelte`, `tailwind-css-patterns` | Al implementar páginas Astro, islas Svelte 5 y estilos Tailwind v4 |
| **NestJS Core API** | `nestjs-best-practices` | Al implementar módulos, guards JWT/RLS, DTOs y servicios en `apps/core-api` |
| **LangGraph y Deep Agents** | `langgraph-fundamentals`, `langgraph-persistence`, `langgraph-human-in-the-loop`, `langgraph-docs` | Al implementar grafos, `PostgresSaver`, `interrupt_before` y Deep Agents en `services/agent-runtime` |
| **Model Context Protocol (MCP)** | `mcp-builder` | Al diseñar y probar `services/mcp-server` |
| **PostgreSQL** | `postgresql-table-design` | Al crear migraciones, índices `pgvector` y políticas RLS |

---

## 5. Comandos de Verificación

```bash
# Validar configuración Docker Compose (todos los perfiles)
docker compose --profile obs --profile offline config --quiet

# Levantar infraestructura base + observabilidad en local
docker compose --profile obs up -d

# Verificar aislamiento físico RLS, idempotencia UNIQUE, DLQ y pgvector
python3 tests/e2/test_rls_isolation.py

# Ejecutar banco de pruebas oficial E2 (P1–P6) contra n8n
python3 tests/e2/probar_flujo.py --base-url http://localhost:5678
```
