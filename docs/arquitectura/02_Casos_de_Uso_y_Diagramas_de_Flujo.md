# 02 — Casos de Uso, Roles RBAC y Diagramas de Flujo / Secuencia

Este documento especifica los **actores**, la **matriz RBAC multitenant**, los **12 casos de uso funcionales** trazados 1:1 al diagrama [`lavanderia_pedido_detalle_tobe.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn) y los **5 diagramas de secuencia/flujo técnicos** que guiarán la implementación.

---

## 1. Actores y Matriz de Permisos (RBAC Multitenant)

Todo usuario autenticado pertenece a un único `tenant_id` (salvo el `SuperAdmin` de plataforma para onboarding de nuevas lavanderías).

| Actor | Interfaz principal | Permisos clave | Restricciones de seguridad |
| :--- | :--- | :--- | :--- |
| **Cliente (`CLIENT`)** | Portal Web Multimodal (Chat estilo ChatGPT) / WhatsApp | Consultar estado de sus órdenes, cotizar con texto/voz/foto, aceptar descargo digital, solicitar reprogramación de retiro, ver comprobante | Solo accede a sus propias órdenes dentro de su `tenant_id`; nunca ejecuta acciones irreversibles sin confirmación |
| **Recepcionista / Mostrador (`RECEPTION`)** | Web POS + Isla Chat Asistente | Capturar prendas y fotos, validar triaje HITL (`τ_rev ≤ p < τ_auto`), corregir datos HTTP 400, adherir QR, entregar y cobrar saldo | No puede aprobar compensaciones económicas ni cerrar abandonos > 30 días |
| **Operario de Planta (`PLANT`)** | Vista Planta QR (tablet/móvil) | Escanear QR de ingreso, registrar QC digital, ensamblar 100 % piezas por QR, buscar prenda por última lectura, reportar daño/extravío | No accede a caja, tarifas ni datos de contacto personal del cliente |
| **Admin / Supervisor Tenant (`TENANT_ADMIN`)** | Panel Gobernanza HITL + Grafana Tenant | Configurar tarifario DMN y políticas RAG, aprobar prendas críticas (`p < τ_rev`), aprobar compensaciones HITL (`interrupt_before` + testigo 1-uso), autorizar cierre por abandono, auditar y reprocesar DLQ | Aislamiento estricto a su `tenant_id` (RLS) |
| **SuperAdmin Plataforma (`PLATFORM_ADMIN`)** | Consola SaaS + Grafana Global | Alta de nuevos tenants, límites de cuota FinOps, salud global del clúster | Sin acceso a contenido PII operativo salvo auditoría autorizada |

---

## 2. Diagrama General de Casos de Uso

```mermaid
flowchart LR
    CLI(["Cliente\n(Web Chat / WhatsApp)"])
    REC(["Recepcionista\n(Mostrador POS)"])
    PLA(["Operario de Planta\n(Escáner QR)"])
    ADM(["Admin / Supervisor\n(HITL & Gobernanza)"])

    subgraph SYS["Plataforma Multiagente Multitenant — AquaClean Automa"]
        CU01["CU-01: Iniciar pedido y capturar evidencia multimodal\n(texto/voz/foto)"]
        CU02["CU-02: Ejecutar triaje textil multimodal + RAG\ny compuerta decide() HITL"]
        CU03["CU-03: Gestionar descargo digital por riesgo/mancha"]
        CU04["CU-04: Registrar, validar y confirmar orden\n(Flujo Determinista E2 + Idempotencia)"]
        CU05["CU-05: Consultar estado, cotizar y reprogramar\nen Chat Web Multimodal (Event Sub-Process)"]
        CU06["CU-06: Generar y escanear trazabilidad QR\ny QC digital en planta"]
        CU07["CU-07: Emitir alertas preventivas SLA (80%)\ny avisos automáticos (0m / 24h / 72h)"]
        CU08["CU-08: Entregar por QR, cobrar saldo\ny conciliar comprobante electrónico"]
        CU09["CU-09: Investigar incidencia con Deep Agent\ny dictaminar resolución"]
        CU10["CU-10: Aprobar compensación o cierre por abandono\n(HITL + Testigo 1-uso)"]
        CU11["CU-11: Auditar y reprocesar Cola de Fallidos (DLQ)"]
        CU12["CU-12: Configurar tenant (tarifas DMN, RAG)\ny monitorear observabilidad / Brier-ECE"]
    end

    CLI --> CU01
    CLI --> CU03
    CLI --> CU05
    CLI --> CU08

    REC --> CU01
    REC --> CU02
    REC --> CU04
    REC --> CU06
    REC --> CU08

    PLA --> CU06
    PLA --> CU09

    ADM --> CU02
    ADM --> CU09
    ADM --> CU10
    ADM --> CU11
    ADM --> CU12

    CU04 -.->|"invoca"| CU07
    CU06 -.->|"dispara al empacar"| CU07
```

---

## 3. Catálogo Detallado de Casos de Uso (Trazabilidad 1:1 con BPMN TO-BE)

| ID | Caso de Uso | Actores | Elementos BPMN TO-BE | Nivel Escalera | Excepciones principales |
| :-: | :--- | :--- | :--- | :---: | :--- |
| **CU-01** | Capturar solicitud y evidencia multimodal | Cliente, Recepción | `Start_PedidoTOBE`, `Task_CapturarMultimodal` | Nivel 2 | Imagen corrupta o > 10 MB (rechazo en frontend/R2) |
| **CU-02** | Triaje textil multimodal + Capa `decide()` | Recepción, Admin, Sistema IA | `Task_OrqLangGraph`, `Task_AgenteTriajeTextil`, `Task_CapaDecide`, `GW_DecideHITL`, `Task_RevTriajeHITL`, `Task_EscalarRiesgoAdmin` | **Nivel 3/4 + HITL** | `τ_rev ≤ p < τ_auto` → revisión mostrador; `p < τ_rev` → escalado a Admin |
| **CU-03** | Descargo digital por mancha/tela delicada | Cliente, Recepción | `GW_RiesgoTOBE`, `Task_EnviarDescargo`, `GW_AutorizaTOBE`, `Task_DevolverTOBE` | Nivel 2 | Cliente rechaza descargo → devolución de prendas y cierre sin costo |
| **CU-04** | Registro determinista idempotente (E2) | Recepción, Orquestador IA | `SubProcess_E2_Registro` (`E2_Start` a `E2_End_Registrada`) | **Nivel 2** | HTTP `400` (contrato/descargo) → `Task_CorregirDatos`; duplicado → `200`; fallo técnico → `BE_E2_Sistema` → DLQ |
| **CU-05** | Chat Web Multimodal estilo ChatGPT | Cliente, Recepción | `EventSub_ChatMultimodal` (`EvSub_Start` a `EvSub_End`) | **Nivel 4 (acotado)** | Intento de *prompt injection* o fuera de alcance → escalado con contexto completo (`EvSub_EscalarHITL`) |
| **CU-06** | Procesamiento y QC con trazabilidad QR | Recepción, Planta | `Task_EtiquetarQR`, `SubProcess_PlantaTOBE` | Nivel 2 (QR) | QC no conforme → reproceso prioritario; falta pieza → búsqueda por última lectura QR; daño/extravío → `BE_IncPlantaTOBE` |
| **CU-07** | Alertas SLA y avisos automáticos de retiro | Sistema Determinista, Cliente | `BE_SLA80`, `Task_AlertaSLA`, `Task_NotifAutoListo`, `GW_TOBE_Ev1..3`, `Task_RecAuto24h`, `Task_RecAuto72h` | Nivel 2 | HTTP `429` o caída de canal WhatsApp → reintento exponencial 3× + DLQ sin perder la orden |
| **CU-08** | Entrega QR, cobro y conciliación | Cliente, Recepción | `Task_EntregaQR`, `GW_TOBE_Conforme`, `Task_CobroConciliado`, `Task_TicketReproceso` | Nivel 2 | Cliente inconforme recuperable → ticket de reproceso S/ 0; daño irreversible → CU-09 |
| **CU-09** | Investigación de incidencias (Deep Agent) | Planta, Admin, Sistema IA | `SubProcess_DeepAgent_Incid` (`DA_Start` a `DA_End`) | **Nivel 4 (Deep Agent)** | No converge en `MAX_ITER = 3` → entrega mejor borrador auditado y pausa en `interrupt_before` |
| **CU-10** | Aprobación HITL irreversible (compensación/abandono) | Admin | `Task_AprobarCompHITL`, `Task_RegistrarAjusteTOBE`, `Task_CerrarAbandTOBE` | **HITL (S05/S09)** | Testigo de un solo uso expirado o ya consumido → rechazo seguro en servidor |
| **CU-11** | Auditoría y reprocesamiento de DLQ | Admin | `Task_RegistrarDLQSist`, `Task_RevisarDLQ`, `DS_ColaFallidos` | Nivel 2 + HITL | Payload original corrupto → corrección manual antes de reenviar con idempotencia |
| **CU-12** | Onboarding, RAG, Tarifas DMN y Observabilidad | Admin, SuperAdmin | `DS_PGVector`, `DS_BDTenant`, `DS_Observabilidad` | Plataforma SaaS | Alarma de deriva en Brier/ECE o profundidad DLQ > 48 h en Grafana |

---

## 4. Diagramas de Secuencia y Flujo Técnico

### 4.1 Flujo 1 — Recepción Multimodal, Triaje Textil + RAG y Compuerta `decide()` (3 Zonas HITL)

```mermaid
sequenceDiagram
    autonumber
    actor U as Cliente / Recepción
    participant W as Astro + Svelte (Web)
    participant N as NestJS Core API
    participant R2 as Cloudflare R2
    participant AI as Python LangGraph + Gemini Flash
    participant PG as Postgres + pgvector (RLS)
    participant ADM as Admin (HITL)

    U->>W: Sube foto de prenda/mancha + descripción (texto/voz)
    W->>N: POST /api/v1/media/presign (JWT con tenant_id)
    N-->>W: Presigned PUT URL (tenants/{tenant_id}/intake/...)
    W->>R2: PUT imagen directa a R2
    W->>N: POST /api/v1/intake/triage { media_key, descripcion, canal }
    N->>AI: POST /ai/triage (tenant_id, session_id, media_url_firmada)
    AI->>PG: SELECT chunks RAG (SET LOCAL tenant_id) — guías textiles y políticas
    PG-->>AI: Top-k fragmentos del tenant
    AI->>AI: Agente Textil Multimodal (Gemini 2.5 Flash) → JSON Pydantic
    AI->>AI: Capa Sistema 1 decide() → calcula riesgo y confianza p

    alt p >= τ_auto (ej. >= 0.90)
        AI-->>N: { status: "AUTO_APPROVED", riesgo, tratamiento, requiere_descargo }
        N-->>W: Muestra ficha prellenada lista para registro E2
    else τ_rev <= p < τ_auto (0.65 <= p < 0.90)
        AI-->>N: { status: "REQUIRES_RECEPTION_HITL", sugerencia, motivo }
        N-->>W: Solicita confirmación rápida de Recepción (etiqueta calib. Brier/ECE)
        U->>N: Confirma o corrige clasificación
    else p < τ_rev (< 0.65 · prenda crítica)
        AI-->>N: { status: "ESCALATED_ADMIN_HITL", evidencia, motivo }
        N->>ADM: Notifica tarea pendiente en Panel HITL Admin
        ADM->>N: Aprueba admisión con condiciones o rechaza
    end

    opt requiere_descargo == true
        N->>U: Envía enlace de descargo digital (WhatsApp/Web)
        U->>N: Firma aceptación digital (descargo_aceptado = true)
    end
```

### 4.2 Flujo 2 — Subproceso E2: Registro Determinista Idempotente, Paralelización y DLQ

```mermaid
sequenceDiagram
    autonumber
    participant SRC as NestJS POS / MCP Tool
    participant N8N as n8n (Webhook E2)
    participant PG as Postgres RLS (ordenes + DLQ)
    participant WA as Canal WhatsApp / Web

    SRC->>N8N: POST /webhook/v1/ordenes-detalle (JSON contrato + tenant_id)
    N8N->>N8N: Validar contrato explícito (todos los campos + regla descargo)

    alt Contrato inválido (Error de datos)
        N8N->>PG: INSERT dlq_ordenes_fallidas (6 campos + carga_original, intentos=0)
        N8N-->>SRC: HTTP 400 { errores_legibles[] } (0 reintentos)
    else Contrato válido
        N8N->>N8N: Normalizar campos + SHA-256 → idempotency_key
        N8N->>PG: SELECT orden WHERE tenant_id AND idempotency_key (lectura)
        alt Ya existe (duplicado)
            N8N-->>SRC: HTTP 200 { numero_orden, idempotente: true }
        else Nueva orden
            N8N->>N8N: Calcular tarifa, anticipo y SLA (reglas DMN del tenant)
            N8N->>PG: INSERT ordenes (UNIQUE tenant_id, idempotency_key) [1.ª ACCIÓN]
            alt Fallo transitorio (timeout/red) tras 3 retries (2s, 4s, 8s) o error sistema
                N8N->>PG: INSERT dlq_ordenes_fallidas (6 campos + carga_original)
                N8N-->>SRC: HTTP 503/500 + Alerta Admin
            else Persistido OK
                par Paralelización AND (S02)
                    N8N->>PG: Generar códigos QR por prenda y encolar en planta
                and
                    N8N->>WA: Enviar ticket digital + link Chat Web Multimodal
                end
                N8N-->>SRC: HTTP 201 { numero_orden, total, saldo, fecha_prometida, qr_codes }
            end
        end
    end
```

### 4.3 Flujo 3 — Chat Web Multimodal Continuo estilo ChatGPT (`EventSub_ChatMultimodal`)

```mermaid
sequenceDiagram
    autonumber
    actor C as Cliente (Web Chat)
    participant W as Isla Svelte Chat (SSE)
    participant N as NestJS BFF
    participant LG as Python LangGraph (Orquestador)
    participant MCP as Servidor FastMCP
    participant PG as Postgres + pgvector (RLS)

    C->>W: Envía mensaje (texto / audio / foto de prenda)
    W->>N: POST /api/v1/chat/stream (JWT tenant_id + thread_id)
    N->>LG: Stream SSE (encapsula entrada en <entrada_usuario>)
    LG->>PG: Carga checkpoint PostgresSaver (tenant_id:thread_id)
    LG->>LG: Clasifica intención (Gemini 2.5 Flash, temperature=0)

    alt Consulta de estado / tarifa / guía textil (Reversible)
        LG->>MCP: Call Resource/Tool solo lectura (ej. consultar_estado_orden, buscar_politica_rag)
        MCP->>PG: Consulta RLS por tenant_id
        PG-->>MCP: Datos reales (0 alucinación)
        MCP-->>LG: Resultado JSON estructurado
        LG-->>W: Stream SSE respuesta fundamentada
    else Solicitud de cambio / reprogramación (Acción con efecto)
        LG->>MCP: preparar_reprogramacion_retiro(orden_id, nueva_fecha)
        MCP->>PG: Emite testigo de confirmación 1-uso (TTL 10 min)
        MCP-->>LG: { requiere_confirmacion: true, token_preview, resumen }
        LG-->>W: Solicita confirmación explícita al cliente en la UI
        C->>W: Clic en "Confirmar cambio" (envía testigo)
        LG->>MCP: ejecutar_reprogramacion(token_1uso)
        MCP-->>LG: { ok: true }
        LG-->>W: Confirma cambio aplicado
    else Caso ambiguo / fuera de alcance / prompt injection
        LG->>N: Crea ticket de derivación HITL con historial + motivo
        LG-->>W: Informa derivación a recepción humana
    end
```

### 4.4 Flujo 4 — Planta QR, Alertas SLA, Avisos Automáticos y Entrega Conciliada

```mermaid
flowchart TD
    A["Escaneo QR ingreso en Planta"] --> B["Clasificar y ejecutar proceso físico\n(desmanchado, lavado, secado, planchado)"]
    B --> C["Registrar Control de Calidad Digital (QC)"]
    C --> D{"¿QC conforme?"}
    D -->|"No · recuperable"| B
    D -->|"No · dañada"| ERR["Disparar Error Incidencia\n(→ Flujo 5 Deep Agent)"]
    D -->|"Sí"| E["Ensamblar pedido validando 100% piezas QR"]
    E --> F{"¿Conteo QR completo?"}
    F -->|"No"| G["Consultar última lectura QR en planta"]
    G --> H{"¿Ubicada?"}
    H -->|"Sí"| I["Ubicar en anaquel → Evento Pedido Listo"]
    H -->|"No · extraviada"| ERR
    F -->|"Sí"| I

    B -.->|"Timer no-interruptor: 80% SLA"| SLA["n8n: Alerta preventiva a Admin\n+ aviso proactivo al cliente"]

    I --> J["n8n: Notificación automática inmediata (0 min)\ncon saldo y enlace de pago"]
    J --> K{"Event-Based:\n¿Retira antes de 24 h?"}
    K -->|"Timer 24 h"| L["1.er recordatorio automático (WhatsApp/SMS)"]
    L --> M{"¿Retira antes de 72 h?"}
    M -->|"Timer 72 h"| N["Aviso final 72 h + alerta anaquel"]
    N --> O{"¿Retira antes de 30 días?"}
    O -->|"Timer 30 días"| P["Admin HITL: Autorizar cierre por abandono"]

    K -->|"Cliente acude"| Q["Recepción: Escanear QR de entrega y revisar conformidad"]
    M -->|"Cliente acude"| Q
    O -->|"Cliente acude"| Q
    Q --> R{"¿Cliente conforme?"}
    R -->|"Sí"| S["NestJS: Cobrar saldo + comprobante electrónico + conciliar caja"]
    R -->|"No · reproceso"| T["Emitir ticket reproceso prioritario S/ 0"] --> A
    R -->|"No · daño irreversible"| ERR
```

### 4.5 Flujo 5 — Deep Agent de Investigación de Incidencias + Pausa `interrupt_before` (HITL)

```mermaid
sequenceDiagram
    autonumber
    participant TRIG as Planta / Recepción (Error Incidencia)
    participant LG as Deep Agent LangGraph (Gemini Pro / Sonnet)
    participant PG as Postgres + pgvector + Checkpointer
    participant R2 as Cloudflare R2 (Fotos)
    participant ADM as Admin Tenant (Panel HITL)
    participant MCP as FastMCP / NestJS Caja

    TRIG->>LG: Inicia hilo incidencia (thread_id = tenant:inc_id)
    LG->>LG: 1) write_todos(): genera plan de investigación en estado
    loop Máximo MAX_ITER = 3 (freno operativo S11)
        LG->>R2: Recupera foto de recepción + foto de daño actual
        LG->>PG: Consulta trazas QR de planta + descargo firmado + política RAG pgvector
        LG->>LG: Sub-agente Investigador guarda artefacto hallazgos.md en estado["archivos"]
        LG->>LG: Sub-agente Crítico audita evidencia, política y monto propuesto
    end
    LG->>PG: Guarda checkpoint y PAUSA en interrupt_before=["ejecutar_compensacion"]
    LG->>ADM: Notifica dictamen completo (fotos, trazas, descargo, monto sugerido)

    ADM->>ADM: Revisa evidencia y aprueba/ajusta compensación
    ADM->>MCP: Genera y consume testigo de confirmación de 1 uso
    ADM->>LG: Reanuda grafo: app.invoke(None, config)
    LG->>MCP: Ejecuta ajuste contable y cierre de orden con incidencia
    MCP->>PG: Registra etiqueta real en hitl_calibracion_eventos (Brier/ECE)
```
