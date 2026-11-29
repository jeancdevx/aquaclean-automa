# SDD — Iteración 1: Una Organización (Tenant Piloto)

- **Metodología:** Spec-Driven Development (**SDD**) — *Constitución → Procesos → Especificaciones → Plan de Trabajo → Tareas → Validación*
- **Asignatura:** Automatización Inteligente de Procesos (`ISIA-114`) · UPAO · Semestre 2026-20
- **Alcance de la Iteración 1:** Automatización integral del proceso misional **P1** (*Gestionar el pedido de lavandería al detalle, desde la recepción de las prendas en el mostrador hasta su entrega conforme y cobrada*) para **una organización piloto** (Lavandería comercial en Trujillo, Perú · `618` órdenes/mes).
- **Aprobación humana:** Todo cambio en Constitución, Especificaciones y Plan fue revisado y aprobado explícitamente por el equipo de ingeniería y validado con la propietaria de la organización piloto (Rosa Elena Vásquez Chávez).

---

## 1. Constitución de la Iteración 1 (Definida y Aprobada por Humanos)

### 1.1 Principios Inmutables de Ingeniería y Negocio
1. **Ascender lo mínimo necesario (Determinismo antes que IA):** El cálculo tarifario (DMN), la validación de contrato de entrada, la clave de idempotencia SHA-256, la persistencia transaccional y los cobros/notificaciones se ejecutan en la **capa determinista (Nivel 2)**. Ningún modelo de lenguaje escribe directamente en base de datos ni calcula totales de memoria.
2. **Honestidad empírica sobre la línea base:** Toda decisión de diseño responde a los cuellos de botella medidos en el censo de `18` órdenes consecutivas (`PCE = 1,61%`, ciclo mediano `26,42 h`, ciclo máximo `166,50 h`, reproceso `16,67%`, costo de mano de obra `S/ 2 577,06/mes`).
3. **Resguardo legal y de datos (Ley N.º 29733):** Anonimización de clientes en muestras de laboratorio (`ORD-26-XXXX`), cero secretos o credenciales en el repositorio y descargo digital obligatorio cuando una prenda presenta manchas de riesgo o tela delicada (`tiene_riesgo_mancha = true ⇒ descargo_aceptado = true`).
4. **Control humano explícito (HITL):** Ninguna cancelación, reprogramación definitiva ni decisión sobre prendas delicadas de baja confianza se aplica sin confirmación humana verificable.
5. **Integridad antes de escribir:** En el flujo determinista E2, **todas las validaciones y transformaciones preceden a la primera escritura en base de datos**, y todo fallo queda persistido en la Cola de Mensajes Fallidos (**DLQ**) con los 6 campos mínimos más `carga_original` íntegra.

### 1.2 Fronteras y Restricciones (Qué NO se construye en Iteración 1)
- No se robotiza el lavado, secado ni planchado físico (la planta se instrumenta mediante trazabilidad digital QR por estación y compuertas de calidad QC).
- No se incluyen contratos B2B institucionales (P2), planillas ni contabilidad tributaria SUNAT completa.
- No se utiliza RPA sobre interfaces gráficas (se aplica Escalón 1 de la jerarquía S02: API REST/Webhooks + PostgreSQL).

---

## 2. Mapeo de Procesos (AS-IS y TO-BE)

Los procesos fueron levantados con entrevista estructurada y muestreo censal en campo, modelados en BPMN 2.0 válido para `bpmn.io`:

| Artefacto | Ubicación en Repositorio | Qué aporta |
| :--- | :--- | :--- |
| **Diagnóstico, Matriz de Idoneidad y Línea Base** | [`docs/Instrumentos_Laboratorio_01.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/Instrumentos_Laboratorio_01.md) | Selección de P1 (`14/15`, `4,30/5`), censo `n = 18`, 5 magnitudes base y acta E1. |
| **Modelo BPMN 2.0 AS-IS** | [`docs/diagramas/lavanderia_pedido_detalle_asis.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_asis.bpmn) | Doble registro (cuaderno + Excel), 4 temporizadores de espera y 5 rutas de excepción. |
| **Modelo BPMN 2.0 TO-BE** | [`docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn) | 5 carriles (Cliente, Mostrador, Planta QR, Motor Determinista E2, Capa Multiagente IA) + Subproceso de Eventos Multimodal. |

---

## 3. Especificaciones Técnicas (Revisadas y Aprobadas por Humanos)

Las especificaciones funcionales y de contrato de la Iteración 1 se consolidan en los siguientes documentos de especificación viva:

| Especificación | Documento Fuente | Alcance Especificado |
| :--- | :--- | :--- |
| **Contrato de Entrada, Idempotencia, Errores y DLQ (E2)** | [`docs/Instrumentos_Laboratorio_02.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/Instrumentos_Laboratorio_02.md) | 15 campos tipados en `POST /webhook/v1/ordenes-detalle`, clave SHA-256 sin campos volátiles, `UNIQUE(tenant_id, idempotency_key)`, catálogo `E01`–`E10` (datos/transitorio/sistema) y esquema DLQ. |
| **Catálogo de Casos de Uso (CU-01 a CU-12)** | [`docs/arquitectura/02_Casos_de_Uso_y_Flujos.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/02_Casos_de_Uso_y_Flujos.md) | Recepción POS con triaje fotográfico, planta QR con QC Gate 1 y 2, chat multimodal de seguimiento/reprogramación en 2 pasos, avisos 0m/24h/72h y cierre de caja. |
| **Modelo de Datos Relacional y Vectorial** | [`docs/arquitectura/04_Modelo_de_Datos_y_Contratos_API.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/arquitectura/04_Modelo_de_Datos_y_Contratos_API.md) | Tablas `ordenes_lavanderia`, `prendas_etiqueta_qr`, `dlq_ordenes_fallidas`, `tarifas_servicio`, `confirmacion_tokens` y `base_conocimiento_rag`. |
| **Sistema de Diseño UI y Accesibilidad** | [`DESIGN.md`](file:///home/jeancdevx/dev/aquaclean-automa/DESIGN.md) | Tipografía `Geist` + `Geist Mono`, tokens `OKLCH` WCAG 2.2 AA, radios anidados, iconografía `phosphor-svelte` y microinteracciones `emil-design-eng`. |

---

## 4. Plan de Trabajo de la Iteración 1 (Revisado y Aprobado por Humanos)

| Fase | Objetivo | Entregables Técnicos | Responsable Principal |
| :--- | :--- | :--- | :--- |
| **I1-F1 · Datos y Persistencia** | Unificar cuaderno y caja en PostgreSQL 16 con integridad transaccional e idempotencia física | [`infra/postgres/init/01_schema_multitenant_rls.sql`](file:///home/jeancdevx/dev/aquaclean-automa/infra/postgres/init/01_schema_multitenant_rls.sql), [`02_seed_tenants_demo.sql`](file:///home/jeancdevx/dev/aquaclean-automa/infra/postgres/init/02_seed_tenants_demo.sql) | Morales Robles, Jeancarlo |
| **I1-F2 · Orquestación Determinista E2 (n8n)** | Automatizar `SubProcess_E2_Registro`, consulta DLQ y avisos/SLA (`0m / 24h / 72h / 30d`) | [`flujo-e2-registrar-orden-detalle.json`](file:///home/jeancdevx/dev/aquaclean-automa/automation/n8n/flujo-e2-registrar-orden-detalle.json), [`flujo-e2-consultar-dlq.json`](file:///home/jeancdevx/dev/aquaclean-automa/automation/n8n/flujo-e2-consultar-dlq.json), [`flujo-e2-notificaciones-sla.json`](file:///home/jeancdevx/dev/aquaclean-automa/automation/n8n/flujo-e2-notificaciones-sla.json) | Cuba Prieto, Mauricio / Morales Robles, Jeancarlo |
| **I1-F3 · Core API BFF y Seguridad** | Exponer API REST/SSE autenticada con JWT/RBAC, POS, Planta QR, DLQ y Cloudflare R2 | [`apps/core-api/`](file:///home/jeancdevx/dev/aquaclean-automa/apps/core-api/src/app.module.ts) | Morales Robles, Jeancarlo |
| **I1-F4 · Portal Web Operativo y Cliente** | Construir Landing SaaS, Login real, POS Mostrador, Planta QR y Chat Cliente con Astro + Svelte 5 | [`apps/web-portal/`](file:///home/jeancdevx/dev/aquaclean-automa/apps/web-portal/src/pages/index.astro) | Morales Robles, Jeancarlo / Leon Garcia, Axel |
| **I1-F5 · Calidad y Validación E2** | Ejecutar banco automatizado P1–P6, auditoría de secretos y validación con organización piloto | [`tests/e2/probar_flujo.py`](file:///home/jeancdevx/dev/aquaclean-automa/tests/e2/probar_flujo.py) | Leon Garcia, Axel / Valderrama Llajaruna, Enrique |

---

## 5. Desglose de Tareas Ejecutadas (Iteración 1)

| ID | Tarea SDD | Estado | Evidencia Verificable en Repositorio |
| :--- | :--- | :---: | :--- |
| `T1.1` | Diseñar esquema SQL unificado (`ordenes_lavanderia`, `prendas_etiqueta_qr`, `dlq_ordenes_fallidas`, `tarifas_servicio`) con `UNIQUE(tenant_id, idempotency_key)` | **Completada** | [`01_schema_multitenant_rls.sql`](file:///home/jeancdevx/dev/aquaclean-automa/infra/postgres/init/01_schema_multitenant_rls.sql) |
| `T1.2` | Implementar flujo n8n E2 con validación previa, hash SHA-256 canónico, tarifario DMN, generación QR y persistencia DLQ ante errores `datos`/`transitorio`/`sistema` | **Completada** | [`flujo-e2-registrar-orden-detalle.json`](file:///home/jeancdevx/dev/aquaclean-automa/automation/n8n/flujo-e2-registrar-orden-detalle.json) |
| `T1.3` | Implementar flujo n8n de consulta DLQ y flujo de notificaciones `0m / 24h / 72h / 30d` + alertas SLA 80 % | **Completada** | [`flujo-e2-consultar-dlq.json`](file:///home/jeancdevx/dev/aquaclean-automa/automation/n8n/flujo-e2-consultar-dlq.json), [`flujo-e2-notificaciones-sla.json`](file:///home/jeancdevx/dev/aquaclean-automa/automation/n8n/flujo-e2-notificaciones-sla.json) |
| `T1.4` | Implementar módulos NestJS (`auth`, `orders`, `media`, `dlq`, `health`) con validación DTO, `ParseUUIDPipe`, máquina de estados QR y métricas Prometheus | **Completada** | [`apps/core-api/src/modules/`](file:///home/jeancdevx/dev/aquaclean-automa/apps/core-api/src/app.module.ts) |
| `T1.5` | Implementar vistas frontend (`/`, `/login`, `/pos`, `/planta`, `/chat`) con subida múltiple de prendas, detección automática de fibra, control de estaciones QR y accesibilidad WCAG 2.2 AA | **Completada** | [`apps/web-portal/src/pages/`](file:///home/jeancdevx/dev/aquaclean-automa/apps/web-portal/src/pages/login.astro) |
| `T1.6` | Construir y ejecutar banco de pruebas E2 (`P1`–`P6`) y pruebas unitarias NestJS (`vitest`) | **Completada** | [`probar_flujo.py`](file:///home/jeancdevx/dev/aquaclean-automa/tests/e2/probar_flujo.py), [`core-api.spec.ts`](file:///home/jeancdevx/dev/aquaclean-automa/apps/core-api/test/core-api.spec.ts) |

---

## 6. Validación de la Iteración 1

### Criterios de Aceptación Verificados
- **Trazabilidad 1:1 BPMN → Flujo:** Los 15 pasos automatizables de `SubProcess_E2_Registro` coinciden 1:1 con los nodos de n8n; las transformaciones (pasos 1–9) preceden siempre a la primera escritura (paso 10).
- **Idempotencia determinista:** Reenviar un pedido idéntico retorna HTTP `200` con el mismo `numero_orden` y `idempotency_key`, creando exactamente **1** registro en `ordenes_lavanderia`.
- **Integridad de negocio:** Todo pedido con `tiene_riesgo_mancha = true` y `descargo_aceptado = false` es rechazado con HTTP `400` (`0` reintentos) y registrado en `dlq_ordenes_fallidas`.
- **Compilación y calidad:** `oxlint` (`0` errores, `0` warnings), `astro check` (`0` errores, `0` warnings), `astro build` (exitoso), `nest build` (exitoso) y `vitest` (`4/4` pruebas de seguridad y métricas en verde).
- **Evidencia en vivo E2 (P1–P6):** Registrada con resultados ejecutados en [`docs/Instrumentos_Laboratorio_02.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/Instrumentos_Laboratorio_02.md#L158-L200).
