# Sesión 12 — Despliegue de Multiagentes en AWS y Aislamiento Multitenant

- **Fuente:** `automatizacion-proyecto/S12 202620_Despliegue_Multiagentes_AWS_UPAO_ISIA.pdf`
- **Docente:** Dr. Luis Vladimir Urrelo Huiman · UPAO ISIA · Semana 12
- **Entregable vinculado:** **E11** (Despliegue en nube, vistas de componentes y arquitectura, control de acceso, observabilidad y estimación de costo).

---

## 1. Cuatro Frentes del Paso de Prototipo a Producción
1. **Latencia de inferencia:** respuestas rápidas bajo carga real.
2. **Escalado elástico:** absorber picos sin sobreaprovisionar.
3. **Gestión de estado:** memoria compartida y contexto persistente multi-sesión.
4. **Observabilidad:** trazas de razonamiento, latencia, tokens y costo por invocación y tenant.

### Comparativa de 5 Opciones de Despliegue en AWS
| Opción | Time-to-market | Estado/Memoria | Observabilidad | Ejec. largas | Sobrecarga DevOps | Lock-in |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| **Bedrock AgentCore Runtime** *(recomendada)* | Muy alto | Nativo (`AgentCore Memory`) | Nativa (`CloudWatch`) | Sí | Baja | Alto (AWS) |
| **ECS Fargate + ALB** | Medio | Propio | Media | Sí | Media | Bajo |
| **Lambda + API Gateway** | Alto | Externo | Media | ≤ 15 min | Baja-media | Medio |
| **LangGraph Platform (BYOC)** | Muy alto | Nativo | LangSmith | Sí | Baja | Medio |
| **EKS (Kubernetes)** | Bajo | Propio | Manual | Sí | Alta | Mínimo |

- **Requisitos de AgentCore Runtime:** Docker `linux/arm64`, Python 3.12+, puerto `8080`, grafo LangGraph envuelto en `BedrockAgentCoreApp` (`@app.entrypoint`), desplegable con IaC (`SAM` / `CDK`).

---

## 2. Dos Vistas Obligatorias y 6 Reglas de Diagramación

1. **Vista de Componentes (lógica, agnóstica al proveedor):** qué piezas desplegables existen y qué interfaces provistas/requeridas exponen (`REST :443`, `SQL+vector`, `PutLogEvents`).
2. **Vista de Arquitectura (despliegue concreto en nube):** servicios reales nombrados, fronteras (Internet, AWS Cloud, VPC, cuenta) y límites de confianza.

### Seis Reglas de Calidad de Diagrama
1. **Fronteras primero** (qué opera tu equipo y qué está fuera).
2. **Un componente = una unidad desplegable**.
3. **Nombrar el servicio real** (*"Aurora Serverless v2 con pgvector"*, no *"Base de datos"*).
4. **Interfaz explícita** (protocolo, puerto, contrato).
5. **Marcar límites de confianza** (autenticación, cifrado, **dónde cambia el tenant**).
6. **La flecha indica quién invoca a quién**.

> **Prueba ácida del diagrama:** Si alguien ajeno al proyecto puede estimar la factura mensual y los permisos IAM solo mirándolo, sirve; si no, faltan servicios o fronteras.

### Arquitectura de 5 Capas (Referencia Multitenant)
1. **Borde:** CloudFront (CDN/TLS) + S3 (frontend) + AWS WAF.
2. **Acceso:** Amazon Cognito (identidad y claim `tenant_id`) + API Gateway (`REST :443`, cuotas).
3. **Cómputo:** Bedrock AgentCore Runtime (contenedor LangGraph ARM64 `:8080`) + Amazon ECR.
4. **Inteligencia:** Amazon Bedrock (modelo rápido/económico para ruteo/orquestación + modelo más capaz solo para agentes complejos).
5. **Datos y Gobierno:** Aurora Serverless v2 (`pgvector`), Amazon S3, DynamoDB (sesión), Secrets Manager (claves por tenant), CloudWatch + X-Ray.

---

## 3. Regla Crítica Multitenant: Runtime Compartido, Datos Jamás

> *"Ningún agente cruza tenants en ninguna consulta. Si el aislamiento depende del prompt y no de IAM y la base de datos, **NO hay aislamiento**."*

| Capa | Mecanismo de aislamiento obligatorio por `tenant_id` |
| :--- | :--- |
| **Identidad (Cognito)** | Grupo/pool por organización; JWT incluye claim `tenant_id` firmado |
| **Datos (Aurora/PostgreSQL)** | Esquema por tenant y/o **Row-Level Security (RLS)** forzado sobre `tenant_id` |
| **Almacenamiento (S3)** | Prefijo exclusivo por tenant (`s3://bucket/{tenant_id}/...`) |
| **Permisos (IAM)** | Rol asumido por sesión con condición de etiqueta sobre `tenant_id` |
| **Secretos (Secrets Manager)** | Claves/credenciales aisladas por tenant (WhatsApp, facturación, ERP) |
| **Observabilidad y Costos (CloudWatch)** | Log group y etiquetado por tenant → atribución exacta de factura |

### Seis Prácticas de Producción
1. Memoria persistente (`AgentCore Memory` / Postgres checkpointer).
2. Herramientas externas expuestas vía Gateway + MCP.
3. Observabilidad de trazas, latencia y tokens.
4. Infraestructura como Código (`SAM` / `CDK`).
5. **Un modelo por rol** (económico para ruteo, potente solo donde hace falta criterio).
6. **Limpieza y control de costos** (evitar recursos ociosos: NAT Gateway, Aurora sin pausa).
