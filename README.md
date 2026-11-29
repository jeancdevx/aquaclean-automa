<div align="center">
  <img src="apps/web-portal/public/favicon.svg" alt="AquaClean" width="64" height="64" />
  <h1>AquaClean Automa</h1>
  <p>Gestión de pedidos de lavandería con asistencia multimodal y control por empresa.</p>
  <p>
    <a href="#inicio-local">Inicio local</a> ·
    <a href="#arquitectura">Arquitectura</a> ·
    <a href="#desarrollo-y-verificación">Desarrollo</a> ·
    <a href="#documentación">Documentación</a>
  </p>
</div>

Plataforma SaaS multitenant para gestionar el pedido de lavandería al detalle,
desde la recepción de las prendas hasta su entrega conforme y cobrada. Combina
registro determinista de órdenes, seguimiento QR, asistencia con IA y aprobación
humana de acciones sensibles.

Proyecto académico de **Automatización Inteligente de Procesos — UPAO ISIA-114**.
El repositorio reúne la aplicación, los modelos BPMN, las especificaciones y las
evidencias de validación.

![Portada de AquaClean Automa con las interfaces de recepción y asistente IA](docs/assets/readme/aquaclean-cover.png)

## Funcionalidades

- **Recepción y caja:** ingreso de prendas con fotografías, evaluación de riesgo
  textil y conformidad digital.
- **Registro determinista:** validación del pedido, cálculo tarifario por empresa,
  idempotencia y cola de fallidos para reprocesamiento.
- **Control en planta:** trazabilidad por prenda mediante QR y verificación del lote
  antes de marcarlo como listo.
- **Asistente multimodal:** consultas de pedidos y orientación textil con contexto
  de la empresa activa.
- **Revisión humana:** expedientes de incidencias y confirmación de acciones como
  cancelaciones, reprogramaciones y compensaciones.

**Estado:** prototipo académico para evaluación local. El portal incluye datos de
demostración y alternativas ante servicios no disponibles. El flujo de avisos y
SLA contiene un webhook y un temporizador base; el envío real por WhatsApp y la
evaluación completa de recordatorios requieren integración adicional.

## Inicio local

### 1. Preparar el entorno

Requiere **Git, Docker Engine y Docker Compose v2**, con acceso a Internet para
descargar imágenes y construir los servicios.

```bash
git clone https://github.com/jeancdevx/aquaclean-automa.git
cd aquaclean-automa
cp .env.example .env
```

Edita `.env` antes de iniciar:

| Configuración | Uso |
| :--- | :--- |
| `POSTGRES_SUPERPASS`, `POSTGRES_APP_PASS`, `REDIS_PASSWORD` | Acceso a la infraestructura local. Sustituye los valores de ejemplo. |
| `JWT_SECRET`, `N8N_ENCRYPTION_KEY`, `GRAFANA_ADMIN_PASSWORD` | Firma de sesiones y acceso a las herramientas locales. |
| `GOOGLE_API_KEY` | Clave válida para las llamadas a Gemini; déjala vacía si solo evaluarás las alternativas locales. |
| `MODEL_ROUTER_NAME`, `MODEL_DEEP_AGENT_NAME` | Modelos disponibles para tu cuenta de Google. |
| `R2_ENDPOINT`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME` | Almacenamiento de fotos y evidencias. Configura el bucket y su CORS para las cargas desde el navegador. |

El archivo `.env` está excluido de Git. PostgreSQL ejecuta los scripts de
inicialización y carga los datos de demostración al crear su volumen por primera
vez.

### 2. Levantar los servicios

```bash
docker compose --profile apps --profile obs up -d --build
docker compose --profile apps --profile obs ps
```

| Servicio | Dirección local predeterminada |
| :--- | :--- |
| Portal e inicio de sesión | [localhost:4321/login](http://localhost:4321/login) |
| Salud de Core API | [localhost:3000/api/v1/health](http://localhost:3000/api/v1/health) |
| Editor de n8n | [localhost:5678](http://localhost:5678) |
| Grafana | [localhost:3001](http://localhost:3001) |
| Prometheus | [localhost:9090](http://localhost:9090) |

El perfil `apps` incorpora el portal, Core API, el runtime de agentes y MCP; `obs`
añade las herramientas de observabilidad. El perfil opcional `offline` incorpora
MinIO como alternativa a R2: requiere configurar sus credenciales, bucket y CORS,
y un endpoint accesible desde el navegador para las URL firmadas. Su primera
compilación también necesita Internet.

### 3. Configurar n8n

1. Abre el editor y crea la cuenta local de administración.
2. Crea una credencial **Postgres** llamada `PostgreSQL AquaClean App` con host
   `postgres-pgvector`, puerto `5432`, base `aquaclean`, usuario `aquaclean_app` y la
   contraseña `POSTGRES_APP_PASS` de `.env`. Si cambiaste la base o el usuario,
   utiliza esos valores.
3. Importa los tres archivos de [automation/n8n](automation/n8n/):
   `flujo-e2-registrar-orden-detalle.json`, `flujo-e2-consultar-dlq.json` y
   `flujo-e2-notificaciones-sla.json`.
4. Asigna la credencial a los nodos Postgres y publica o activa los tres flujos
   para habilitar sus webhooks.

Los nodos que acceden a los datos de negocio usan `aquaclean_app`, un rol sin
privilegios para omitir RLS.

### 4. Explorar la aplicación

En `/login`, selecciona una lavandería y despliega sus **perfiles de evaluación**.
El Compose local habilita estas sesiones mediante `DEMO_MODE=true` y
`NODE_ENV=development`; el servidor las rechaza en producción.

Elige **Recepción** para probar `/pos`, **Planta** para `/planta` o
**Administrador** para `/admin`. El asistente está en `/chat`. La
[guía de pruebas manuales](docs/Guia_Pruebas_Manuales_E2E.md) contiene escenarios y
[fotografías de prendas](docs/test-assets/) para recorrer el proceso.

## Arquitectura

| Componente | Responsabilidad | Tecnologías |
| :--- | :--- | :--- |
| [apps/web-portal](apps/web-portal/) | Interfaz de recepción, planta, chat y administración | Astro, Svelte 5, TypeScript, Tailwind CSS 4, Bits UI |
| [apps/core-api](apps/core-api/) | Autenticación, permisos, pedidos, media y acceso transaccional | NestJS, Prisma, JWT, SDK S3 |
| [services/agent-runtime](services/agent-runtime/) | Triaje, consultas e investigación de incidencias | Python, FastAPI, LangChain, LangGraph, Gemini |
| [services/mcp-server](services/mcp-server/) | Recursos de consulta y herramientas con confirmación | Python, FastMCP |
| [automation/n8n](automation/n8n/) | Registro determinista, consulta DLQ y base de avisos/SLA | n8n |
| [infra](infra/) | Datos, almacenamiento local y observabilidad | PostgreSQL 16, pgvector, Redis 7, MinIO, OpenTelemetry, Prometheus, Grafana, Loki, Tempo |

El aislamiento de datos se apoya en **PostgreSQL FORCE ROW LEVEL SECURITY** y el
contexto de empresa de cada transacción. Los objetos multimedia y los hilos del
grafo utilizan prefijos por tenant. El cálculo de tarifas y la persistencia de
pedidos pertenecen al flujo determinista; el grafo contempla una pausa humana
antes de la compensación y MCP verifica testigos de confirmación de un solo uso.

Consulta la [arquitectura técnica](docs/arquitectura/README.md) para los diagramas,
contratos y decisiones de diseño.

## Desarrollo y verificación

Para trabajar fuera de los contenedores, usa las versiones de
[.node-version](.node-version) y [.python-version](.python-version),
**pnpm 10.34.9** y **uv 0.13.10**. Ejecuta los comandos desde la raíz.

```bash
pnpm install --frozen-lockfile
pnpm --filter @aquaclean/core-api run prisma:generate
uv sync --project services/agent-runtime --frozen --extra dev
uv sync --project services/mcp-server --frozen --extra dev

pnpm lint
pnpm format:check
pnpm typecheck
pnpm test
pnpm build
```

Las comprobaciones Python se ejecutan por servicio:

```bash
uv run --project services/agent-runtime --frozen --extra dev ruff check services/ tests/
uv run --project services/agent-runtime --frozen --extra dev pytest services/agent-runtime/tests
uv run --project services/mcp-server --frozen --extra dev pytest services/mcp-server/tests
```

Con PostgreSQL disponible y los flujos n8n activados, ejecuta las suites de
integración. La prueba RLS lee `POSTGRES_APP_PASS` del entorno del proceso: exporta
el mismo valor que configuraste en `.env` antes de ejecutarla.

```bash
docker compose --profile apps --profile obs --profile offline config --quiet
python3 tests/e2/test_rls_isolation.py
python3 tests/e2/probar_flujo.py --base-url http://localhost:5678
```

[GitHub Actions](.github/workflows/ci.yml) comprueba calidad, tipos, pruebas y
compilación. Los commits locales pasan por Husky y lint-staged con Oxlint, Oxfmt y
Ruff; los mensajes siguen Conventional Commits. El hook Python requiere `ruff` en
el `PATH` del proceso de Git.

## Documentación

| Para consultar | Recurso |
| :--- | :--- |
| Proceso actual y propuesto | [BPMN AS-IS](docs/diagramas/lavanderia_pedido_detalle_asis.bpmn) · [BPMN TO-BE](docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn) |
| Diagnóstico y contrato del flujo | [Laboratorio 01](docs/Instrumentos_Laboratorio_01.md) · [Laboratorio 02](docs/Instrumentos_Laboratorio_02.md) |
| Stack, casos de uso, agentes y datos | [Documentación de arquitectura](docs/arquitectura/README.md) |
| Especificaciones de las iteraciones | [Desarrollo guiado por especificaciones](docs/sdd/) |
| Costos y retorno del proyecto | [Caso de negocio](docs/sdd/03_Caso_de_Negocio_ROI_TCO_VAN.md) |
| Validación de la experiencia | [Guía E2E](docs/Guia_Pruebas_Manuales_E2E.md) · [Evidencias](docs/arquitectura/evidencias/) |
| Reglas de colaboración y diseño | [AGENTS.md](AGENTS.md) · [DESIGN.md](DESIGN.md) |
| Fundamentos del curso | [Síntesis teórica](docs/teoria/README.md) |
