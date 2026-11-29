# 01 — Arquitectura Técnica, Stack Seleccionado y Despliegue Local Dockerizado

- **Proyecto:** Plataforma Multiagente Multitenant para Gestión de Pedidos de Lavandería al Detalle (**AquaClean Automa**)
- **Trazabilidad base:** [`lavanderia_pedido_detalle_tobe.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn) · [`Instrumentos_Laboratorio_01.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/Instrumentos_Laboratorio_01.md) · [`Instrumentos_Laboratorio_02.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/Instrumentos_Laboratorio_02.md)
- **Marco teórico aplicado:** Sesiones [S01](file:///home/jeancdevx/dev/aquaclean-automa/docs/teoria/S01_De_los_Procesos_a_la_Hiperautomatizacion.md) a [S13](file:///home/jeancdevx/dev/aquaclean-automa/docs/teoria/S13_ROI_y_TCO_de_la_Automatizacion.md) (reglas de diagramación de S12, aislamiento estricto por `tenant_id`, FinOps de modelo por rol y observabilidad OpenTelemetry).

---

## 1. Decisiones Arquitectónicas Oficiales (ADRs)

| ADR | Capa | Selección Oficial | Justificación Técnica y Alineación al Curso |
| :-: | :--- | :--- | :--- |
| **ADR-01** | **Frontend Web Multimodal** | **Astro (SSR/Hybrid) + Islas Svelte 5 + TypeScript + TailwindCSS** | Astro entrega rutas rápidas y livianas; las islas **Svelte 5** proveen reactividad fina con mínimo boilerplate para el **Chat Multimodal estilo ChatGPT (SSE streaming)**, subida de fotos/audio, escáner QR de planta/mostrador y tablero HITL. |
| **ADR-02** | **Backend Core / BFF / Auth / POS** | **NestJS (TypeScript) + Prisma ORM** | Centraliza identidad JWT con claim `tenant_id`, RBAC por rol, POS mostrador, gestión de órdenes/QR/caja, URLs prefirmadas a **Cloudflare R2**, consulta de DLQ y enrutamiento seguro hacia Python IA y n8n. |
| **ADR-03** | **Motor Multiagente IA + MCP** | **Python 3.12 + FastAPI + LangChain (LCEL) + LangGraph + Deep Agents + FastMCP** | Cumple estrictamente `RA2.1`, S05, S09 y S11. Expone streaming SSE para el chat multimodal, ejecuta el grafo con `PostgresSaver` e `interrupt_before`, y conecta herramientas deterministas mediante **MCP** (HTTP Streamable). |
| **ADR-04** | **Orquestación Determinista (E2/E3)** | **n8n (Docker)** | Cumple `RA1.2` y entregables E2/E3: ejecuta `SubProcess_E2_Registro`, validación explícita, clave SHA-256, DLQ, avisos instantáneos (`0 min`), recordatorios (`24 h / 72 h / 30 d`) y alertas SLA (80 %). |
| **ADR-05** | **Datos, Vectores, Memoria y Media** | **PostgreSQL 16 + `pgvector`** (RLS por `tenant_id`) + **Redis 7** + **Cloudflare R2** *(+ perfil MinIO offline)* | Un solo motor relacional-vectorial con **Row-Level Security** unifica BD operativa, `UNIQUE(tenant_id, idempotency_key)`, DLQ, RAG (`pgvector`) y `PostgresSaver`. **Cloudflare R2** (S3-compatible, cero egress) almacena fotos de prendas/manchas/etiquetas QR bajo prefijo `{tenant_id}/`. |
| **ADR-06** | **Modelos Multimodales (FinOps S09/S13)** | **Híbrido por rol:** `Gemini 2.5 Flash` (ruteo/triaje/visión/chat) + `Gemini 2.5 Pro` o `Claude Sonnet` (solo Deep Agent/Crítico) + `gemini-embedding-001` | Aplica la palanca FinOps #1 de [S13](file:///home/jeancdevx/dev/aquaclean-automa/docs/teoria/S13_ROI_y_TCO_de_la_Automatizacion.md): usar el modelo económico/rápido para enrutamiento y extracción masiva, reservando el modelo de mayor razonamiento solo para el Deep Agent de incidencias. |
| **ADR-07** | **Observabilidad, Logging y Evaluación** | **OpenTelemetry Collector + Prometheus + Grafana + Loki + Tempo** (Docker) + **LangSmith** (Cloud free tier) | Visibilidad total: métricas operativas y FinOps (`Prometheus`), logs JSON estructurados (`Loki`), trazas distribuidas (`Tempo`), paneles por tenant (`Grafana`) y evaluación de prompts/suite 60-25-15 (`LangSmith`). |

---

## 2. Vista de Componentes (Lógica — Independiente del Proveedor, Regla S12)

> Muestra qué piezas desplegables existen, qué interfaces proveen/requieren y dónde se aplican los límites de confianza y `tenant_id`. Diagrama vectorial exportado en alta resolución: [`02_diagrama_componentes_uml.png`](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/figuras/02_diagrama_componentes_uml.png) ([SVG](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/figuras/02_diagrama_componentes_uml.svg)). Diagrama oficial de referencia en **AWS Multitenant (`us-east-1`)**: [`01_arquitectura_aws_multitenant.png`](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/figuras/01_arquitectura_aws_multitenant.png) ([SVG](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/figuras/01_arquitectura_aws_multitenant.svg)).

```mermaid
flowchart LR
    subgraph EXT["Frontera Externa (Cliente / Operador)"]
        USR["Usuario Web / Móvil\n(Cliente · Recepción · Planta · Admin)"]
        WA["Canal Mensajería\n(WhatsApp / Notificaciones)"]
    end

    subgraph CORE["Plataforma AquaClean Automa (Multitenant)"]
        WEB["«component»\nPortal Web Multimodal\nAstro + Islas Svelte 5 + Tailwind\n(HTTP :4321)"]
        API["«component»\nCore API & BFF Multitenant\nNestJS + JWT/RBAC\n(REST/SSE :3000)"]
        AI["«component»\nOrquestador Multiagente IA\nFastAPI + LangGraph + Deep Agents\n(HTTP/SSE :8000)"]
        MCP["«component»\nServidor MCP de Dominio\nFastMCP (Resources + Tools)\n(MCP HTTP :8001)"]
        FLOW["«component»\nMotor de Flujos Deterministas\nn8n (E2 · Timers · Avisos)\n(Webhook :5678)"]
        DB[("«component»\nAlmacén Unificado Multitenant\nPostgreSQL 16 + pgvector + RLS\n(TCP :5432)")]
        CACHE[("«component»\nCaché & Circuit Breaker\nRedis 7\n(TCP :6379)")]
        OBS["«component»\nObservabilidad & FinOps\nOTel + Prometheus + Loki + Tempo + Grafana\n(OTLP :4317 / UI :3001)"]
    end

    subgraph CLOUD["Servicios Externos (Cloud APIs)"]
        R2[("Cloudflare R2\nAlmacén Multimodal S3\n(HTTPS :443)")]
        LLM["APIs LLM Multimodales\nGemini 2.5 Flash / Pro · Claude\n(HTTPS :443)"]
        LSM["LangSmith Cloud\nTrazas LLM & Suite 60/25/15\n(HTTPS :443)"]
    end

    USR -->|"HTTPS / SSE"| WEB
    WEB -->|"REST + SSE + JWT(tenant_id) :3000"| API
    WEB -.->|"Upload/Read foto (Presigned URL)"| R2

    API -->|"SQL + SET LOCAL tenant_id :5432"| DB
    API -->|"Cache / RateLimit :6379"| CACHE
    API -->|"Presigned S3 API :443"| R2
    API -->|"POST/SSE Chat & Triaje :8000"| AI
    API -->|"Webhook E2 / Eventos :5678"| FLOW

    AI -->|"MCP Streamable HTTP :8001"| MCP
    AI -->|"pgvector RAG + PostgresSaver :5432"| DB
    AI -->|"Inferencia multimodal :443"| LLM
    AI -->|"Lectura imagen firmada :443"| R2
    AI -.->|"Trazas LLM :443"| LSM

    MCP -->|"SQL RLS (Read/Write + Token 1-uso) :5432"| DB
    MCP -->|"Trigger E2 Determinista :5678"| FLOW

    FLOW -->|"SQL RLS + DLQ :5432"| DB
    FLOW -->|"Avisos 0m / 24h / 72h :443"| WA

    API -.->|"OTLP gRPC :4317"| OBS
    AI -.->|"OTLP gRPC :4317"| OBS
    MCP -.->|"OTLP gRPC :4317"| OBS
```

---

## 3. Vista de Arquitectura de Despliegue Local (Docker Compose)

> Cumple las 6 reglas de [S12](file:///home/jeancdevx/dev/aquaclean-automa/docs/teoria/S12_Despliegue_Multiagentes_AWS.md): fronteras de red, servicio real nombrado, protocolo/puerto explícito y límites de aislamiento por `tenant_id`.

```mermaid
flowchart TD
    subgraph HOST["Máquina Local de Desarrollo (Docker Engine)"]
        subgraph NET_EDGE["Red Docker: edge_net (Exposición controlada al host)"]
            C_WEB["web-portal\nastro + svelte5 (Node 22)\n:4321"]
            C_API["core-api\nnestjs (Node 22)\n:3000"]
            C_N8N["n8n-engine\nn8nio/n8n:2.50.3\n:5678"]
            C_GRAF["grafana\ngrafana/grafana:11\n:3001"]
        end

        subgraph NET_INT["Red Docker: internal_net (Sin exposición directa a Internet)"]
            C_AI["agent-runtime\npython:3.12.16-slim-bookworm\nFastAPI + LangGraph + DeepAgents\n:8000"]
            C_MCP["mcp-server\npython:3.12.16-slim-bookworm\nFastMCP (HTTP)\n:8001"]
            C_PG[("postgres-pgvector\npgvector/pgvector:0.8.7-pg16-bookworm\nRLS + RAG + Checkpointer\n:5432")]
            C_RED[("redis\nredis:7.4.12-alpine3.22\n:6379")]
            C_MINIO[("minio (perfil offline)\nminio/minio\n:9000 / :9001")]
        end

        subgraph NET_OBS["Red Docker: obs_net (Telemetría + scraping en internal_net)"]
            C_OTEL["otel-collector\notel/opentelemetry-collector-contrib\n:4317 (gRPC) / :4318 (HTTP)"]
            C_PROM["prometheus\nprom/prometheus\n127.0.0.1:9090 (obs_net + internal_net)"]
            C_LOKI["loki\ngrafana/loki\n127.0.0.1:3100"]
            C_TEMPO["tempo\ngrafana/tempo\n127.0.0.1:3200"]
        end
    end

    subgraph EXT_CLOUD["Servicios Cloud Externos (HTTPS :443 + Secretos en .env)"]
        E_R2[("Cloudflare R2\nbucket/{tenant_id}/...")]
        E_LLM["Google Gemini API\n(2.5 Flash / 2.5 Pro) / Claude"]
        E_LS["LangSmith Cloud"]
    end

    C_WEB --> C_API
    C_API --> C_AI
    C_API --> C_N8N
    C_API --> C_PG
    C_API --> C_RED
    C_API --> E_R2
    C_AI --> C_MCP
    C_AI --> C_PG
    C_AI --> E_LLM
    C_AI --> E_LS
    C_MCP --> C_PG
    C_MCP --> C_N8N
    C_N8N --> C_PG
    C_N8N --> C_RED

    C_API --> C_OTEL
    C_AI --> C_OTEL
    C_MCP --> C_OTEL
    C_OTEL --> C_PROM
    C_OTEL --> C_LOKI
    C_OTEL --> C_TEMPO
    C_GRAF --> C_PROM
    C_GRAF --> C_LOKI
    C_GRAF --> C_TEMPO
```

---

## 4. Catálogo de Contenedores Docker Locales y Presupuesto de Recursos

| Contenedor | Imagen Base | Puerto Host | Memoria Límite Sugerida | Salud (`healthcheck`) | Rol en el TO-BE |
| :--- | :--- | :---: | :---: | :--- | :--- |
| `web-portal` | `node:22.23.5-alpine3.24` (build Astro+Svelte) | `4321` | `512 MB` | `GET /` | Landing SaaS, login JWT (`/login`), Chat multimodal, POS mostrador, Planta QR y panel Admin HITL |
| `core-api` | `node:22.23.5-alpine3.24` (NestJS) | `3000` | `512 MB` | `GET /api/v1/health` (probe BD) | Auth JWT (`tenant_id`), RBAC + anti-BOLA, POS, tarifas DMN, QR, R2 presign, DLQ UI y proxy SSE |
| `agent-runtime` | `python:3.12.16-slim-bookworm` | `127.0.0.1:8000` | `1 GB` | `GET /health` | Orquestador LangGraph (`PostgresSaver`), Triaje Visión (`Gemini 2.5 Flash`), Chat y Deep Agent (`Pro`) |
| `mcp-server` | `python:3.12.16-slim-bookworm` | `127.0.0.1:8001` | `512 MB` | `GET /health` | Servidor FastMCP (`Resources` solo lectura + `Tools` atómicas con testigo 1-uso) |
| `n8n-engine` | `n8nio/n8n:2.50.3` | `5678` | `768 MB` | `GET /healthz` | 3 flujos: E2 (`ordenes-detalle`), consulta DLQ (`dlq`) y avisos/timers `0m/24h/72h/30d` + SLA 80% |
| `postgres-pgvector` | `pgvector/pgvector:0.8.7-pg16-bookworm` | `5432` | `1 GB` | `pg_isready` | BD operativa RLS, `UNIQUE(tenant_id, idempotency_key)`, `pgvector`, `PostgresSaver`, DLQ |
| `redis` | `redis:7.4.12-alpine3.22` | `6379` | `256 MB` | `redis-cli ping` | Rate limit por tenant, circuit breaker E2 y estado efímero |
| `otel-collector` | `otel/opentelemetry-collector-contrib:0.166.0` | `4317`/`4318` | `256 MB` | `/health` | Recolección unificada de trazas, métricas y logs |
| `prometheus` | `prom/prometheus:v2.55.1` | `9090` | `384 MB` | `/-/ready` | Almacén de series temporales (latencia, tasa de fallo, tokens/tenant, Brier/ECE) |
| `loki` | `grafana/loki:3.7.11` | `3100` | `384 MB` | `/ready` | Agregación de logs JSON estructurados con etiqueta `tenant_id` |
| `tempo` | `grafana/tempo:2.10.9` | `3200` | `384 MB` | `/ready` | Trazas distribuidas end-to-end por `trace_id` |
| `grafana` | `grafana/grafana:11.6.16` | `3001` | `384 MB` | `/api/health` | Dashboards pre-aprovisionados: Operación E2, Multiagentes, FinOps y Calibración HITL |
| `minio` *(opcional)* | `MinIO RELEASE.2025-10-15T17-29-55Z (compilación local)` | `9000`/`9001` | `256 MB` | `/minio/health/live` | Perfil `--profile offline` como sustituto local 100% compatible de Cloudflare R2 |

> **Consumo total estimado en local:** ~`5,5 GB` de RAM (con perfil básico sin observabilidad: ~`3,8 GB`; mediante perfiles Docker Compose `--profile obs` se puede encender/apagar el bloque Grafana/Loki/Tempo cuando el equipo desarrolle en laptops con 8 GB de RAM).

---

### 4.1 Versiones y reproducibilidad

Las dependencias directas de pnpm usan versiones exactas y `pnpm-lock.yaml` fija las transitivas. `pnpm-workspace.yaml` activa `saveExact` y autoriza únicamente los scripts de instalación necesarios para Prisma, esbuild y sharp. `packageManager` fija pnpm 10.34.9; `.node-version`, Docker y CI usan Node 22.23.5. OpenSSL queda fijado a 3.5.9-r1.

Cada servicio Python declara dependencias con `==` y conserva su propio `uv.lock`, incluidos los extras de desarrollo. Docker y CI instalan con `uv==0.13.10` y `--frozen`; Python 3.12.16 queda fijado en `.python-version`, Docker y CI. `requires-python` expresa compatibilidad del paquete, no una dependencia flotante.

Las imágenes externas de Compose y las bases de los Dockerfiles incluyen versión y digest SHA-256. Las acciones de GitHub se fijan por SHA completo y el runner usa Ubuntu 24.04; la imagen del runner hospedado puede recibir actualizaciones de GitHub.

MinIO se compila mediante `infra/minio/Dockerfile` desde el commit oficial `9e49d5e7a648f00e26f2246f4dc28e6b07f8c84a`, correspondiente a [RELEASE.2025-10-15T17-29-55Z](https://github.com/minio/minio/releases/tag/RELEASE.2025-10-15T17-29-55Z). El archivo fuente se verifica por SHA-256 y `go build -mod=readonly` conserva las dependencias del `go.mod`/`go.sum` originales. Esta compilación sustituye las imágenes oficiales que no pudieron descargarse de Docker Hub y Quay. La primera compilación necesita acceso a Internet, igual que la descarga de las demás imágenes; la ejecución local sigue usando el perfil `offline`.

La actualización conserva las líneas mayores existentes para reducir cambios de comportamiento: Astro 5, NestJS 11, Prisma 6, Svelte 5, Tailwind 4, PostgreSQL 16, Redis 7, Prometheus 2, Tempo 2 y Grafana 11. n8n se actualiza desde la versión local 2.49.7 a 2.50.3. Las migraciones a líneas mayores requieren revisar sus guías, por ejemplo [Prisma 7](https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7) y [Astro 6](https://docs.astro.build/en/guides/upgrade-to/v6/).

## 5. Ruta de Migración Directa: Docker Local → Producción AWS (Sesión 12)

| Componente Local (Docker) | Equivalente Producción AWS (S12) | Cambios de código requeridos |
| :--- | :--- | :--- |
| `web-portal` (Astro + Svelte) | CloudFront + S3 / Cloudflare Pages + WAF | Solo variables de entorno (`API_URL`) |
| `core-api` (NestJS) | ECS Fargate + API Gateway + Cognito | Swap de estrategia JWT (local → Cognito JWKS) |
| `agent-runtime` (FastAPI + LangGraph) | **Amazon Bedrock AgentCore Runtime** (ARM64 `:8080`) | Envolver `graph.py` con `BedrockAgentCoreApp` (0 cambios al grafo) |
| `mcp-server` (FastMCP HTTP) | AgentCore Gateway / ECS Fargate interno | 0 cambios en herramientas MCP |
| `postgres-pgvector` (Docker) | **Aurora Serverless v2 + `pgvector`** | Solo `DATABASE_URL` (mismas políticas RLS) |
| `Cloudflare R2` | Cloudflare R2 (ya cloud) o Amazon S3 | Ninguno (misma API S3) |
| `OTel + Prometheus + Loki + Tempo + Grafana` | Amazon CloudWatch + X-Ray + Cost Explorer | Solo cambiar exporter en `otel-collector-config.yaml` |

---

## 6. Seguridad Multitenant, Privacidad y Gobernanza (OWASP LLM + Ley 29733)

1. **Aislamiento en infraestructura, nunca en el prompt ([S12](file:///home/jeancdevx/dev/aquaclean-automa/docs/teoria/S12_Despliegue_Multiagentes_AWS.md)):**
   - El token JWT emitido por NestJS contiene `{ sub, tenant_id, sucursal_id, role }`.
   - En cada transacción SQL (NestJS, Python y FastMCP), el middleware ejecuta `SET LOCAL app.current_tenant_id = '<tenant_id>';` sobre PostgreSQL con **`FORCE ROW LEVEL SECURITY`**. Aunque exista un error en un prompt o consulta, PostgreSQL impide físicamente leer o escribir filas de otro tenant.
   - En **Cloudflare R2**, las URLs prefirmadas y llaves obligan el prefijo `tenants/{tenant_id}/...`.
2. **Defensa contra Prompt Injection (OWASP LLM01 + [S11](file:///home/jeancdevx/dev/aquaclean-automa/docs/teoria/S11_Deep_Agents_y_Prompts_Avanzados.md)):**
   - Toda entrada de cliente (texto, transcripción de voz o OCR de imagen) entra encapsulada en `<entrada_usuario>...</entrada_usuario>` con declaración explícita de que es **DATO y no instrucción**.
3. **Control de Acciones Irreversibles (OWASP LLM08 + [S05](file:///home/jeancdevx/dev/aquaclean-automa/docs/teoria/S05_Agente_LangChain_MCP.md)):**
   - Compensaciones económicas, cancelaciones o cierres por abandono exigen **pausa `interrupt_before` en LangGraph** + **testigo criptográfico de un solo uso** verificado en el servidor MCP/NestJS.
4. **Protección de Datos y Secretos (Ley 29733 + S02):**
   - Cero API keys, contraseñas o credenciales R2/Gemini en el código ni en los JSON exportados de n8n; todo va en `.env` (ignorado en `.gitignore`) y en el gestor de credenciales de n8n.
   - Los logs enviados a Loki/LangSmith enmascaran teléfonos y nombres de clientes (solo propagan `tenant_id`, `order_id`, `cliente_ref_hash` y `trace_id`).
