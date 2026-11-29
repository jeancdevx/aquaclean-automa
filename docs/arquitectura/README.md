# Documentación de Arquitectura Técnica — AquaClean Automa (Multitenant)

Esta carpeta consolida el diseño técnico completo previo a la implementación, trazado 100 % al modelo [`lavanderia_pedido_detalle_tobe.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn), los instrumentos de laboratorio y las sesiones teóricas [S01–S13](file:///home/jeancdevx/dev/aquaclean-automa/docs/teoria/README.md).

## Stack Tecnológico Seleccionado
- **Frontend:** Astro (SSR/Hybrid) + Islas **Svelte 5** + TypeScript + TailwindCSS
- **Backend Core / Auth / POS / BFF:** **NestJS** (TypeScript) + Prisma ORM
- **Motor Multiagente IA + MCP:** **Python 3.12** + FastAPI + LangChain (LCEL) + **LangGraph** (`StateGraph`, `PostgresSaver`, `interrupt_before`) + **Deep Agents** + **FastMCP**
- **Flujos Deterministas (E2/E3):** **n8n** (Docker)
- **Datos, Vectores y Media:** **PostgreSQL 16 + `pgvector`** (RLS obligatorio por `tenant_id`) + **Redis 7** + **Cloudflare R2** *(+ perfil MinIO offline)*
- **Modelos Multimodales (FinOps):** Híbrido `Gemini 2.5 Flash` (ruteo/visión/chat) + `Gemini 2.5 Pro` o `Claude Sonnet` (Deep Agent) + `gemini-embedding-001`
- **Observabilidad y Evaluación:** **OpenTelemetry Collector + Prometheus + Grafana + Loki + Tempo** (Docker) + **LangSmith** (Cloud)

## Índice de Documentos

| # | Documento | Contenido |
| :-: | :--- | :--- |
| 01 | [01_Arquitectura_Tecnica_y_Stack.md](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/01_Arquitectura_Tecnica_y_Stack.md) | ADRs oficiales, Vista de Componentes, Vista de Despliegue Local Docker, catálogo de contenedores, ruta a AWS (S12) y seguridad multitenant |
| 02 | [02_Casos_de_Uso_y_Diagramas_de_Flujo.md](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/02_Casos_de_Uso_y_Diagramas_de_Flujo.md) | Actores RBAC, 12 casos de uso trazados al BPMN TO-BE y 5 diagramas de secuencia/flujo end-to-end |
| 03 | [03_Arquitectura_Multiagente_MCP_y_RAG.md](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/03_Arquitectura_Multiagente_MCP_y_RAG.md) | Grafo LangGraph, estado inmutable `TypedDict`, Capa `decide()`, Deep Agent (4 pilares + 4 frenos), prompts 6 bloques, servidor FastMCP, RAG `pgvector` y suite 60/25/15 |
| 04 | [04_Modelo_de_Datos_Multitenant_y_Contratos_API.md](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/04_Modelo_de_Datos_Multitenant_y_Contratos_API.md) | Diagrama ER (`pgvector` + RLS + DLQ + testigos 1-uso), políticas SQL RLS, contratos REST/SSE y estructura del monorepo Docker |
| 05 | [DESIGN.md](file:///home/jeancdevx/dev/aquaclean-automa/DESIGN.md) | Branding AquaClean, sistema tipográfico (`Geist` / `Geist Mono`), paleta `OKLCH` multitenant, motion (`emil-design-eng`) y catálogo `shadcn-svelte` |
| 06 | [AGENTS.md](file:///home/jeancdevx/dev/aquaclean-automa/AGENTS.md) | Reglas operativas de ingeniería, seguridad RLS/MCP/HITL, higiene de código y mapa de skills instaladas en `.agents/skills/` |
