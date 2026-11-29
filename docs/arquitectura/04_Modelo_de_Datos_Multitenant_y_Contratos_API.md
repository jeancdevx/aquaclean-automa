# 04 — Modelo de Datos Multitenant (PostgreSQL + `pgvector` + RLS), Contratos API y Monorepo

Este documento define el esquema relacional y vectorial unificado sobre **PostgreSQL 16 + `pgvector`**, las políticas obligatorias de **Row-Level Security (RLS)** por `tenant_id`, los contratos de integración entre los servicios Docker y la estructura del monorepo lista para comenzar la implementación.

---

## 1. Diagrama Entidad-Relación Multitenant (`PostgreSQL 16 + pgvector`)

```mermaid
erDiagram
    TENANTS ||--o{ SUCURSALES : posee
    TENANTS ||--o{ USUARIOS : contiene
    TENANTS ||--o{ CLIENTES : atiende
    TENANTS ||--o{ TARIFAS_TENANT : configura
    TENANTS ||--o{ ORDENES : gestiona
    TENANTS ||--o{ RAG_DOCUMENTOS_CHUNKS : indexa
    TENANTS ||--o{ DLQ_ORDENES_FALLIDAS : registra
    TENANTS ||--o{ HITL_CALIBRACION_EVENTOS : calibra

    CLIENTES ||--o{ ORDENES : solicita
    SUCURSALES ||--o{ ORDENES : recibe
    ORDENES ||--|{ ORDEN_ITEMS : detalla
    ORDENES ||--o{ PRENDA_ETIQUETAS_QR : genera
    PRENDA_ETIQUETAS_QR ||--o{ TRAZAS_PLANTA_QR : escanea
    ORDENES ||--o{ EVIDENCIAS_MULTIMODALES : adjunta
    ORDENES ||--o| DESCARGOS_DIGITALES : requiere
    ORDENES ||--o{ PAGOS_COMPROBANTES : cobra
    ORDENES ||--o{ INCIDENCIAS_RECLAMOS : reporta
    ORDENES ||--o{ CONFIRMACION_TOKENS : protege

    TENANTS {
        varchar tenant_id PK
        varchar nombre_comercial
        jsonb config_sla_recordatorios
        numeric tau_auto
        numeric tau_rev
        boolean activo
    }

    ORDENES {
        uuid id PK
        varchar tenant_id FK
        varchar sucursal_id FK
        varchar numero_orden
        varchar idempotency_key "UNIQUE(tenant_id, idempotency_key)"
        uuid cliente_id FK
        varchar modalidad "normal | expres"
        varchar estado "RECIBIDA | EN_PLANTA | QC | LISTA | ENTREGADA | INCIDENCIA | ABANDONO"
        int cantidad_prendas
        numeric peso_kg
        numeric total_monto
        numeric anticipo_monto
        numeric saldo_monto
        boolean tiene_riesgo_mancha
        boolean descargo_aceptado
        timestamptz fecha_prometida_sla
        timestamptz created_at
    }

    PRENDA_ETIQUETAS_QR {
        uuid id PK
        varchar tenant_id FK
        uuid orden_id FK
        varchar codigo_qr UK
        varchar descripcion_prenda
        varchar estado_actual
    }

    TRAZAS_PLANTA_QR {
        uuid id PK
        varchar tenant_id FK
        uuid etiqueta_qr_id FK
        varchar estacion "INGRESO | LAVADO | QC_OK | QC_REPROC | ANAQUEL | ENTREGA"
        uuid operario_id FK
        timestamptz escaneado_en
    }

    EVIDENCIAS_MULTIMODALES {
        uuid id PK
        varchar tenant_id FK
        uuid orden_id FK
        varchar etapa "RECEPCION | QC | INCIDENCIA"
        varchar r2_object_key
        varchar mime_type
        jsonb analisis_ia_json
    }

    INCIDENCIAS_RECLAMOS {
        uuid id PK
        varchar tenant_id FK
        uuid orden_id FK
        varchar tipo "PRENDA_DANADA | PRENDA_EXTRAVIADA | RECLAMO_ENTREGA"
        varchar thread_id_langgraph
        jsonb dictamen_deep_agent
        numeric compensacion_aprobada
        varchar estado "EN_INVESTIGACION | PENDIENTE_HITL | RESUELTA"
    }

    CONFIRMACION_TOKENS {
        uuid testigo_id PK
        varchar tenant_id FK
        uuid orden_id FK
        varchar accion
        jsonb payload_firmado
        boolean consumido
        timestamptz expira_en
    }

    DLQ_ORDENES_FALLIDAS {
        uuid id PK
        varchar tenant_id FK
        timestamptz momento
        varchar flujo_ejecucion
        varchar nodo
        varchar clase "transitorio | datos | sistema"
        text motivo
        jsonb carga_original
        int intentos
        boolean reprocesado
    }

    RAG_DOCUMENTOS_CHUNKS {
        uuid id PK
        varchar tenant_id FK
        varchar categoria "tarifario | textil | politica_descargo | politica_reclamo"
        text contenido
        vector embedding "vector(768) HNSW"
        jsonb metadata
    }

    HITL_CALIBRACION_EVENTOS {
        uuid id PK
        varchar tenant_id FK
        varchar tipo_decision
        numeric confianza_predicha_p
        boolean etiqueta_humana_correcta
        timestamptz registrado_en
    }
```

> **Nota sobre persistencia de LangGraph:** El paquete `langgraph-checkpoint-postgres` gestiona sus propias tablas (`checkpoints`, `checkpoint_blobs`, `checkpoint_writes`) en el mismo PostgreSQL, usando `thread_id` prefijado obligatoriamente con `{tenant_id}:` y validado en el middleware de acceso.

---

## 2. Políticas de Aislamiento Multitenant (`Row-Level Security` en PostgreSQL)

Cada tabla operativa, vectorial y de observabilidad de tenant aplica la siguiente plantilla SQL (cumpliendo la regla crítica de [S12](file:///home/jeancdevx/dev/aquaclean-automa/docs/teoria/S12_Despliegue_Multiagentes_AWS.md): *el aislamiento vive en la base de datos, jamás solo en el prompt*):

```sql
-- 1. Restricción de idempotencia sin condición de carrera (Regla S02)
ALTER TABLE ordenes
  ADD CONSTRAINT uq_ordenes_tenant_idempotency UNIQUE (tenant_id, idempotency_key);

-- 2. Activación forzada de RLS por tenant_id (ejemplo aplicado a todas las tablas de tenant)
ALTER TABLE ordenes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ordenes FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_ordenes ON ordenes
  USING (tenant_id = current_setting('app.current_tenant_id', true))
  WITH CHECK (tenant_id = current_setting('app.current_tenant_id', true));

-- 3. Índice vectorial HNSW sobre pgvector para RAG de baja latencia
CREATE INDEX idx_rag_chunks_embedding_hnsw
  ON rag_documentos_chunks USING hnsw (embedding vector_cosine_ops);
```

- **Regla de ejecución en NestJS (Prisma) y Python (`psycopg`/SQLAlchemy):** Toda consulta corre dentro de una transacción con `SET LOCAL app.current_tenant_id = $1;` usando el `tenant_id` extraído del JWT firmado (nunca de un parámetro editable por el cliente).

---

## 3. Contratos API REST / SSE entre Servicios

| Servicio | Método y Ruta | Consumidor | Propósito | Códigos HTTP |
| :--- | :--- | :--- | :--- | :--- |
| **NestJS Core (`:3000`)** | `POST /api/v1/auth/login` | Astro Web | Autenticación y emisión de JWT con `{ sub, tenant_id, sucursal_id, role }` | `200`, `401` |
| **NestJS Core (`:3000`)** | `POST /api/v1/media/presign` | Astro/Svelte | Emite URL prefirmada PUT/GET de **Cloudflare R2** bajo `tenants/{tenant_id}/...` | `200`, `400`, `403` |
| **NestJS Core (`:3000`)** | `POST /api/v1/intake/triage` | Svelte POS | Envía foto/texto al servicio Python para triaje textil + `decide()` | `200`, `400`, `503` |
| **NestJS Core (`:3000`)** | `POST /api/v1/orders` | Svelte POS | Reenvía orden estructurada al Webhook E2 de n8n (idempotente) | `201`, `200`, `400`, `503` |
| **NestJS Core (`:3000`)** | `POST /api/v1/orders/:id/qr-scan` | Svelte Planta/Mostrador | Registra estación QR (`INGRESO`, `QC_OK`, `QC_REPROC`, `ANAQUEL`, `ENTREGA`); al llegar a `ANAQUEL` dispara notificación n8n `0 min` | `200`, `404`, `409` |
| **NestJS Core (`:3000`)** | `POST /api/v1/chat/stream` | Isla Svelte Chat | Proxy autenticado **SSE** hacia `agent-runtime` para el Chat Web Multimodal | `200 (text/event-stream)`, `401`, `429` |
| **NestJS Core (`:3000`)** | `GET /api/v1/hitl/pending` y `POST /api/v1/hitl/:id/approve` | Svelte Admin | Lista pausas HITL (`interrupt_before` y revisiones `decide()`), emite testigo 1-uso y reanuda el grafo LangGraph | `200`, `403`, `409` |
| **NestJS Core (`:3000`)** | `GET /api/v1/dlq` y `POST /api/v1/dlq/:id/reprocess` | Svelte Admin | Consulta y reprocesa entradas de la Cola de Fallidos (6 campos) | `200`, `404` |
| **n8n Engine (`:5678`)** | `POST /webhook/v1/ordenes-detalle` | NestJS / FastMCP | Flujo determinista **E2** (contrato, SHA-256, DMN, `UNIQUE`, QR + Ticket, DLQ) | `201`, `200`, `400`, `503` |
| **Python IA (`:8000`)** | `POST /ai/chat/stream`, `POST /ai/triage`, `POST /ai/incidents/start`, `POST /ai/incidents/resume` | NestJS Core | Endpoints internos del grafo LangGraph + Deep Agent (red interna Docker) | `200`, `422`, `500` |
| **FastMCP (`:8001`)** | `POST /mcp` (Streamable HTTP) | Python IA | Exposición estándar MCP de `Resources` y `Tools` de lavandería | MCP JSON-RPC 2.0 |

---

## 4. Estructura del Monorepo y Blueprint Docker Compose

Organización recomendada del repositorio para que los **4 integrantes del equipo** trabajen en paralelo con responsabilidades claras (según roles de [Instrumentos_Laboratorio_01.md](file:///home/jeancdevx/dev/aquaclean-automa/docs/Instrumentos_Laboratorio_01.md)):

```text
aquaclean-automa/
├── automatizacion-proyecto/        # Insumos originales del curso (solo lectura)
├── docs/                           # Documentación viva (BPMN, Lab 01/02, teoría, arquitectura)
│   ├── arquitectura/               # Documentos 01 a 04 + README
│   ├── diagramas/                  # lavanderia_pedido_detalle_asis.bpmn y _tobe.bpmn
│   └── teoria/                     # Síntesis .md de los 10 PDFs del curso
├── apps/
│   ├── web-portal/                 # Astro + Islas Svelte 5 + TailwindCSS (Chat, POS, Planta QR, Admin HITL)
│   └── core-api/                   # NestJS + Prisma + JWT/RBAC + R2 + OTel
├── services/
│   ├── agent-runtime/              # Python 3.12 + FastAPI + LangGraph + Deep Agents + Prompts YAML
│   └── mcp-server/                 # Python 3.12 + FastMCP (Resources + Tools + Testigo 1-uso)
├── automation/
│   └── n8n/                        # Flujos JSON exportados SIN credenciales (E2, SLA 80%, Avisos 24h/72h)
├── infra/
│   ├── postgres/init/              # Migraciones SQL iniciales + políticas RLS + pgvector + seed tenant piloto
│   └── observability/              # Configuraciones otel-collector, prometheus, loki, tempo y dashboards Grafana
├── tests/
│   ├── e2/                         # probar_flujo.py (P1-P6 de Instrumentos_Laboratorio_02.md)
│   └── eval_suite/                 # Suite 60/25/15 en LangSmith + pruebas de aislamiento RLS
├── docker-compose.yml              # Orquestación local (perfiles: core, obs, offline-storage)
├── .env.example                    # Plantilla de variables (Gemini, Cloudflare R2, LangSmith, JWT)
└── .gitignore                      # Bloquea .env, credenciales y volúmenes locales
```

### Variables de entorno requeridas (`.env.example`, jamás comitear `.env`)
- **Base de datos y caché:** `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `DATABASE_URL`, `REDIS_URL`
- **Autenticación:** `JWT_SECRET`, `JWT_EXPIRES_IN`
- **Modelos Multimodales:** `GOOGLE_API_KEY` (Gemini 2.5 Flash/Pro + embeddings), `ANTHROPIC_API_KEY` *(opcional si el Deep Agent usa Claude Sonnet)*
- **Almacenamiento Cloudflare R2:** `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_ENDPOINT`
- **Observabilidad LangSmith / OTel:** `LANGCHAIN_TRACING_V2=true`, `LANGCHAIN_API_KEY`, `LANGCHAIN_PROJECT=aquaclean-multitenant`, `OTEL_EXPORTER_OTLP_ENDPOINT=http://otel-collector:4317`
- **n8n:** `N8N_BASIC_AUTH_USER`, `N8N_BASIC_AUTH_PASSWORD`, `N8N_ENCRYPTION_KEY`, `N8N_WEBHOOK_E2_URL`
