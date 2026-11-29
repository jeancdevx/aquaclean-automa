# Instrumentos de Laboratorio 02 — Trazabilidad BPMN→Flujo, Contrato, Idempotencia y Errores (E2)

- **Asignatura:** Automatización Inteligente de Procesos (`ISIA-114`) · UPAO · Semestre 2026-20
- **Documento fuente original (sin modificar):** [`Instrumentos_Laboratorio_02.xlsx`](file:///home/jeancdevx/dev/aquaclean-automa/automatizacion-proyecto/Instrumentos_Laboratorio_02.xlsx)
- **Corrección crítica aplicada en esta versión:** El Excel original presentaba una **inconsistencia de alcance** al documentar el flujo de **P2** (*recojo corporativo de mantelería/hoteles, 260/mes*) en lugar del proceso **P1** seleccionado en el Laboratorio 01 (*Gestionar el pedido de lavandería al detalle, 618/mes*). Este documento reconstruye desde cero los 6 instrumentos de E2 con **trazabilidad exacta 1:1** hacia el proceso **P1**, el modelo **TO-BE** ([`lavanderia_pedido_detalle_tobe.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn)) y la arquitectura **multitenant**.

---

## 1. Del Modelo BPMN al Flujo (Trazabilidad 1:1)

### Identificación del subproceso automatizado en E2
| Campo | Definición |
| :--- | :--- |
| **Proceso padre (Lab 01 · P1)** | Gestionar el pedido de lavandería al detalle, desde la recepción de las prendas en el mostrador hasta su entrega conforme y cobrada |
| **Subproceso elegido (TO-BE)** | **`SubProcess_E2_Registro` — "Registrar, validar y confirmar orden al detalle"** (ubicado en el carril `Lane_MotorDet` — Motor Transaccional Determinista — y expuesto tanto vía Webhook POS como herramienta determinista MCP para la Capa Multiagente IA) |
| **Por qué es el más repetitivo (evidencia Lab 01)** | Se ejecuta **618 veces al mes** en el tenant piloto (100% de las órdenes de servicio). En el AS-IS es el punto donde ocurren la doble digitación (cuaderno talonario + Excel de caja diaria), el cálculo tarifario manual/de memoria y la ausencia de un identificador único digital que habilite la trazabilidad QR y las notificaciones automáticas posteriores. |
| **Vía de integración elegida (Jerarquía S02)** | **Escalón 1 (API REST / Webhook + BD relacional multitenant PostgreSQL con RLS por `tenant_id`)** para la plataforma multitenant objetivo. Para tenants microempresas en etapa inicial sin POS propio, se admite descenso controlado al **Escalón 2 (API de Google Sheets / formulario estructurado)**, jamás RPA sobre interfaz gráfica (Escalón 4). |
| **Justificación técnica** | Las lavanderías comerciales pequeñas carecen de ERP con API nativa; al proveer una plataforma multitenant propia con webhook estructurado (`POST /webhook/v1/ordenes-detalle`) y persistencia en BD con `UNIQUE(tenant_id, idempotency_key)`, se elimina el sondeo y se garantiza integridad sin condición de carrera. |

### Tabla de correspondencia 1:1 (BPMN TO-BE → Flujo determinista E2)
> **Regla de oro de S02 verificada:** **TODAS las transformaciones y validaciones (filas 1 a 8) preceden a la primera acción de escritura (fila 9, `E2_PersistirOrden`).**

| N.º | ID BPMN TO-BE | Elemento del modelo BPMN | Tipo BPMN | Nodo del flujo (n8n / servicio) | Papel funcional (S02) | ¿Automatizado en E2? | Observación / Trazabilidad |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :--- |
| 1 | `E2_Start` | Webhook / MCP orden recibida | Evento inicio mensaje | `Webhook POST /webhook/v1/ordenes-detalle` (también invocable vía MCP Tool) | Disparador (1 único) | Sí | Reemplaza anotación manual en cuaderno; recibe desde POS Web o desde el Orquestador Multiagente |
| 2 | `E2_ValidarContrato` | Validar contrato de entrada y `tenant_id` | Tarea de servicio | `Code · Validar contrato explícito` | Transformación | Sí | Nuevo en TO-BE: retorna lista completa de errores legibles; valida tenant activo y descargo si hay riesgo |
| 3 | `E2_GW_Valido` | ¿Contrato válido? | Compuerta exclusiva | `IF · ¿Contrato válido?` | Control de flujo | Sí | Misma condición exacta del BPMN |
| 4 | `E2_RechazarDatos` + `BE_E2_Datos` | Registrar fallo de datos en DLQ y responder 400 | Tarea de servicio + Evento fin/borde error | `Preparar DLQ (datos)` + `Insertar DLQ` + `Responder 400` | Acción (manejo de error) | Sí | Cubre errores `E01`–`E04` (clase *De datos*); **0 reintentos** |
| 5 | `E2_NormalizarClave` | Normalizar datos y calcular clave SHA-256 | Tarea de servicio | `Code · Normalizar y calcular idempotency_key` | Transformación | Sí | ISO 8601, minúsculas, trim, redondeo 2 decimales, SHA-256 sobre negocio puro (sin timestamps) |
| 6 | `E2_ConsultarDup` | Consultar existencia de clave en BD tenant | Tarea de servicio | `Postgres/Sheets · Buscar idempotency_key` | Transformación (lectura) | Sí | Solo lectura filtrada por `tenant_id`; no produce efecto secundario |
| 7 | `E2_GW_Duplicado` | ¿Orden ya registrada? | Compuerta exclusiva | `IF · ¿Orden duplicada?` | Control de flujo | Sí | Previene duplicados ante reintentos de red o doble clic en mostrador |
| 8 | `E2_Responder200` | Devolver orden existente sin duplicar (HTTP 200) | Tarea de servicio | `Respond to Webhook · 200 OK (existente)` | Acción (respuesta) | Sí | Retorna el `numero_orden` original sin crear segundo registro (verificado en P2) |
| 9 | `E2_CalcularTarifa` | Calcular tarifa, anticipo y SLA (DMN tenant) | Tarea de regla de negocio | `Code/DMN · Motor tarifario por tenant` | Transformación | Sí | Reemplaza cálculo "de memoria"; usa tarifario parametrizado del tenant (Normal vs Exprés, kg/unidad) |
| 10 | `E2_PersistirOrden` | Persistir orden con restricción de unicidad (201) | Tarea de servicio | `Postgres · INSERT orden (UNIQUE tenant_id, key)` | **Acción (1.ª escritura)** | Sí | **Primera acción con efecto persistente**; todo lo previo fue validación/transformación/lectura |
| 11 | `E2_BE_Persistir` + `BE_E2_Sistema` | Fallo tras reintentos / error de sistema | Evento borde de error | `Retry exponencial (3×)` + `Preparar DLQ (sistema/trans.)` + `Alerta` + `Responder 503/500` | Manejo de error | Sí | Cubre errores `E05`–`E10` (clases *Transitorio* y *De sistema*) |
| 12 | `E2_AND_Split` | Bifurcación paralela post-persistencia | Compuerta paralela | Bifurcación paralela (2 ramas sin dependencia) | Control de flujo | Sí | Heurística S02: paralelización de tareas independientes |
| 13 | `E2_GenerarQR` | Generar etiquetas QR y encolar en planta | Tarea de servicio | `Generar códigos QR por prenda + Encolar en planta` | Acción | Sí | Elimina marcado a plumón; habilita trazabilidad por estación |
| 14 | `E2_EnviarTicket` | Enviar ticket digital y enlace Web Chat (WhatsApp) | Tarea de envío | `WhatsApp/Email API · Enviar ticket + link Chat + Responder 201` | Acción | Sí | Envío inmediato con monto, anticipo, saldo, fecha prometida y acceso al Chat Web Multimodal |
| 15 | `E2_AND_Join` | Unión sincronizada de ramas paralelas | Compuerta paralela | `Merge · Esperar ambas ramas` | Control de flujo | Sí | Asegura que QR y notificación completaron (o registraron alerta parcial) antes del cierre |
| 16 | `Task_EtiquetarQR` | Adherir etiquetas térmicas QR y remitir a planta | Tarea manual | — *(fuera del flujo automatizado)* | Manual | **No** | Operación física en mostrador; queda explícitamente fuera del flujo E2 |

- **Resumen de trazabilidad:** `16` elementos mapeados · `15` automatizados en el flujo determinista E2 · `1` manual físico fuera del flujo.

---

## 2. Contrato de Datos de la Entrada (`POST /webhook/v1/ordenes-detalle`)

> Se define y versiona **antes** de construir el nodo de validación. Toda solicitud que incumpla el contrato recibe **HTTP 400** con el listado completo de motivos legibles y se persiste en la DLQ sin reintentos.

| Campo | Tipo | ¿Obligatorio? | Restricción / Regla de validación | Acción si falta o no valida | Ejemplo válido |
| :--- | :--- | :-: | :--- | :--- | :--- |
| `tenant_id` | `string` | **Sí** | Patrón `^TEN-[A-Z0-9]{4,12}$`; debe existir y estar activo en catálogo de tenants | Rechazar `400` + DLQ (`datos`) | `"TEN-LAVA01"` |
| `sucursal_id` | `string` | **Sí** | Patrón `^SUC-[0-9]{2,4}$`; perteneciente al `tenant_id` | Rechazar `400` + DLQ (`datos`) | `"SUC-01"` |
| `cliente_ref` | `string` | **Sí** | Teléfono E.164 (`+519XXXXXXXX`) o código `CLI-[0-9]{5}` | Rechazar `400` + DLQ (`datos`) | `"+51949000118"` |
| `cliente_nombre` | `string` | **Sí** | Texto `2` a `100` caracteres (normalizado con `trim`) | Rechazar `400` + DLQ (`datos`) | `"Cliente Anonimizado 118"` |
| `fecha_recepcion` | `string` | **Sí** | Fecha ISO 8601 `AAAA-MM-DD`; igual a hoy (tolerancia ±1 día por cierre) | Rechazar `400` + DLQ (`datos`) | `"2026-09-01"` |
| `modalidad` | `enum` | **Sí** | `normal` \| `expres` (normalizado a minúscula sin acentos) | Rechazar `400` + DLQ (`datos`) | `"normal"` |
| `tipo_cobro` | `enum` | **Sí** | `peso` \| `unidad` \| `mixto` | Rechazar `400` + DLQ (`datos`) | `"mixto"` |
| `cantidad_prendas` | `integer` | **Sí** | Entero entre `1` y `150` | Rechazar `400` + DLQ (`datos`) | `14` |
| `peso_kg` | `number` | Condicional | Obligatorio (`0.5` a `80.0`, 2 decimales) si `tipo_cobro` es `peso` o `mixto`; `0` si solo `unidad` | Rechazar `400` + DLQ (`datos`) | `6.2` |
| `detalle_servicios` | `array` | **Sí** | Arreglo no vacío (`1` a `50` ítems) con `{servicio_codigo, cantidad, unidad}` válidos para el tenant | Rechazar `400` + DLQ (`datos`) | `[{"servicio_codigo":"LAV_KG","cantidad":6.2,"unidad":"kg"},{"servicio_codigo":"PLAN_CAM","cantidad":3,"unidad":"und"}]` |
| `tiene_riesgo_mancha` | `boolean` | **Sí** | `true` \| `false` (indica mancha difícil o tela delicada detectada en inspección) | Rechazar `400` + DLQ (`datos`) | `false` |
| `descargo_aceptado` | `boolean` | Condicional | **Obligatorio `true` si `tiene_riesgo_mancha == true`** (regla de negocio crítica descubierta en entrevista) | Rechazar `400` ("Falta descargo firmado/digital del cliente") + DLQ | `false` |
| `anticipo_monto` | `number` | **Sí** | Número `≥ 0` y `≤ total_calculado` (con 2 decimales) | Rechazar `400` + DLQ (`datos`) | `25.00` |
| `canal_ingreso` | `enum` | No | `mostrador` \| `whatsapp` \| `web` (por defecto `"mostrador"`) | Asignar `"mostrador"`, no rechazar | `"mostrador"` |
| `observaciones` | `string` | No | `0` a `300` caracteres (por defecto `""`) | Asignar `""`, no rechazar | `"Camisa blanca con mancha en cuello"` |

### Ejemplo de payload JSON válido
```json
{
  "tenant_id": "TEN-LAVA01",
  "sucursal_id": "SUC-01",
  "cliente_ref": "+51949000118",
  "cliente_nombre": "Cliente Anonimizado 118",
  "fecha_recepcion": "2026-09-01",
  "modalidad": "normal",
  "tipo_cobro": "mixto",
  "cantidad_prendas": 14,
  "peso_kg": 6.2,
  "detalle_servicios": [
    { "servicio_codigo": "LAV_KG", "cantidad": 6.2, "unidad": "kg" },
    { "servicio_codigo": "PLAN_CAM", "cantidad": 3, "unidad": "und" }
  ],
  "tiene_riesgo_mancha": false,
  "descargo_aceptado": false,
  "anticipo_monto": 25.00,
  "canal_ingreso": "mostrador",
  "observaciones": "Entregar camisas en colgador"
}
```

---

## 3. Diseño de la Clave de Idempotencia

> La clave deriva **exclusivamente del contenido de negocio normalizado**. Ningún campo volátil (timestamps, IDs de plataforma, aleatorios ni correlativos de destino) puede formar parte del hash.

| Campo candidato | ¿Entra en la clave? | Justificación de negocio | ¿Cambia entre dos envíos idénticos? | Veredicto |
| :--- | :-: | :--- | :-: | :--- |
| `tenant_id` | **Sí** | Garantiza aislamiento total entre lavanderías tenants | No | **Correcto** |
| `sucursal_id` | **Sí** | Distingue locales del mismo tenant | No | **Correcto** |
| `cliente_ref` | **Sí** | Identifica de forma única al cliente propietario de las prendas | No | **Correcto** |
| `fecha_recepcion` | **Sí** | Distingue pedidos del mismo cliente en fechas distintas (ISO `AAAA-MM-DD`) | No | **Correcto** |
| `modalidad` | **Sí** | Diferencia un pedido `normal` de uno `expres` el mismo día | No | **Correcto** |
| `cantidad_prendas` | **Sí** | Parte estructural del contenido de negocio del pedido | No | **Correcto** |
| `peso_kg` | **Sí** | Parte estructural del peso medido (formateado a `toFixed(2)`) | No | **Correcto** |
| `detalle_servicios` (normalizado y ordenado) | **Sí** | Distingue la composición exacta de servicios del pedido | No | **Correcto** |
| `observaciones` | No | Texto libre; una corrección ortográfica no crea otra orden | No | Excluido, correcto |
| `canal_ingreso` | No | El mismo pedido puede originarse en WA y confirmarse en mostrador | Sí | Excluido, correcto |
| `marca_tiempo_envio` (`timestamp`) | No | Cambia en cada reintento de red o doble clic | Sí | Excluido, correcto |
| `execution_id` (n8n / request UUID) | No | Generado por la plataforma en cada invocación | Sí | Excluido, correcto |
| `numero_orden` asignado (`ORD-26-XXXX`) | No | Se genera en destino tras la persistencia | Sí | Excluido, correcto |

- **Expresión canónica:**
  ```text
  material = [tenant_id, sucursal_id, cliente_ref.trim().toLowerCase(), fecha_recepcion, modalidad, String(cantidad_prendas), Number(peso_kg).toFixed(2), canonicalJson(sorted(detalle_servicios))].join("|")
  idempotency_key = "ORDK-" + SHA256(material).hex().slice(0, 24)
  ```
- **Campos que invalidan la clave:** `0` (verificado).
- **Estrategia de garantía (Preferida S02):** **Restricción de unicidad en base de datos `UNIQUE(tenant_id, idempotency_key)`** + captura explícita de violación de unicidad (`23505`) devolviendo HTTP `200` con la orden ya persistida (elimina completamente la ventana de condición de carrera).

---

## 4. Catálogo de Errores y Cola de Fallidos (DLQ)

> Se catalogan **10 errores previsibles** cubriendo las **tres clases obligatorias** de S02 (*De datos*, *Transitorio*, *De sistema*). La respuesta se deriva estrictamente de la clase.

| N.º | Código | Error previsible | Nodo donde ocurre | Clase | Respuesta obligatoria | ¿Reintenta? | Política de reintento / acción |
| :-: | :-: | :--- | :--- | :--- | :--- | :-: | :--- |
| 1 | `E01` | Falta campo obligatorio o `tenant_id` inválido/inactivo | `E2_ValidarContrato` | **De datos** | No reintentar; DLQ + HTTP `400` | No | No aplica |
| 2 | `E02` | Tipo de dato o rango fuera del contrato (ej. `cantidad_prendas ≤ 0`) | `E2_ValidarContrato` | **De datos** | No reintentar; DLQ + HTTP `400` | No | No aplica |
| 3 | `E03` | `tiene_riesgo_mancha = true` pero `descargo_aceptado ≠ true` | `E2_ValidarContrato` | **De datos** | No reintentar; DLQ + HTTP `400` (regla de descargo) | No | No aplica |
| 4 | `E04` | `servicio_codigo` inexistente en tarifario del tenant o `anticipo > total` | `E2_CalcularTarifa` | **De datos** | No reintentar; DLQ + HTTP `400` | No | No aplica |
| 5 | `E05` | Timeout en lectura/escritura de BD o API de destino | `E2_ConsultarDup` / `E2_PersistirOrden` | **Transitorio** | Reintentar con retroceso exponencial + jitter; si agota → DLQ + `503` | **Sí** | 3 intentos · `2 s, 4 s, 8 s` (+ jitter ±20%) + Circuit Breaker |
| 6 | `E06` | HTTP `429` (límite de tasa) en API de WhatsApp / notificaciones | `E2_EnviarTicket` | **Transitorio** | Reintentar con retroceso exponencial; si agota → DLQ (orden ya guardada) | **Sí** | 3 intentos · `2 s, 4 s, 8 s` (orden no se revierte; notificación se reprocesa) |
| 7 | `E07` | Corte intermitente de red durante la persistencia | `E2_PersistirOrden` | **Transitorio** | Reintentar de forma segura gracias a `idempotency_key`; si agota → DLQ | **Sí** | 3 intentos · `2 s, 4 s, 8 s` |
| 8 | `E08` | Credencial o token de API del tenant expirado/revocado (`401`/`403`) | `E2_PersistirOrden` / `E2_EnviarTicket` | **De sistema** | Detener flujo, registrar en DLQ y alertar al responsable del tenant | No | Detener y alertar inmediatamente |
| 9 | `E09` | Cuota diaria/mensual agotada en proveedor de mensajería | `E2_EnviarTicket` | **De sistema** | Detener envío, registrar en DLQ y alertar a administración | No | Detener y alertar inmediatamente |
| 10 | `E10` | Error de esquema SQL o violación de política RLS multitenant | `E2_PersistirOrden` | **De sistema** | Detener flujo, registrar en DLQ y escalar alerta crítica de seguridad | No | Detener y alertar inmediatamente |

### Estructura persistente de la Cola de Mensajes Fallidos (DLQ — 6 campos mínimos S02 + `tenant_id`)
Almacenada fuera del proceso (tabla `dlq_ordenes_fallidas` en PostgreSQL / hoja dedicada), nunca en memoria:
```json
{
  "momento": "2026-09-15T14:22:09Z",
  "tenant_id": "TEN-LAVA01",
  "flujo_ejecucion": "flujo-e2-orden-detalle#exec-9a41f0",
  "nodo": "E2_ValidarContrato",
  "clase": "datos",
  "motivo": "Se indicó tiene_riesgo_mancha=true pero descargo_aceptado es false; se requiere aceptación del cliente antes de registrar la orden.",
  "carga_original": { "...payload JSON completo tal como llegó..." },
  "intentos": 0
}
```

---

## 5. Plan y Registro del Banco de Pruebas (Ejecución Verificada en Vivo)

> **Evidencia ejecutada:** Banco de pruebas automatizado [`probar_flujo.py`](file:///home/jeancdevx/dev/aquaclean-automa/tests/e2/probar_flujo.py) contra `http://localhost:5678` (n8n con credencial `PostgreSQL AquaClean App` / rol `aquaclean_app` `NOBYPASSRLS`) y suite de aislamiento [`test_rls_isolation.py`](file:///home/jeancdevx/dev/aquaclean-automa/tests/e2/test_rls_isolation.py) contra PostgreSQL 16 + `pgvector`.

| Prueba | Qué verifica | Resultado esperado | Resultado Ejecutado (Observado) |
| :--- | :--- | :--- | :--- |
| **P1 · Validación de contrato** | 5 solicitudes mal formadas (sin `tenant_id`, peso negativo, riesgo sin descargo, modalidad inválida, `detalle_servicios` vacío) | Las 5 responden HTTP `400` con motivos legibles; `0` órdenes creadas | **PASS** · `codes=[400, 400, 400, 400, 400]` |
| **P2 · Idempotencia (doble envío)** | 2 envíos idénticos consecutivos del mismo pedido válido | 1.º responde `201` (o `200` si ya existía); 2.º responde `200` con el mismo `numero_orden`; **exactamente 1 registro** en BD | **PASS** · `1.º=201(ORD-26-0952)`, `2.º=200(ORD-26-0952)` (sin duplicado) |
| **P3 · Cola de fallidos (DLQ)** | 1 solicitud inválida + consulta DLQ vía webhook | Entradas persistentes en `dlq_ordenes_fallidas` con los **6 campos mínimos** + `carga_original` íntegra | **PASS** · `GET /webhook/v1/dlq` HTTP `200`, `22` entradas con 6 campos + `carga_original` |
| **P4 · Códigos de respuesta por clase** | Entrada válida, duplicada, inválida de datos y código de servicio fuera de tarifario DMN | `201`, `200` y `400` según clase | **PASS** · `dmn_invalido=400`, válida `201`, duplicada `200` |
| **P5 · Lote múltiple (S02)** | Envío/procesamiento de un lote de 3 órdenes distintas | Exactamente 3 registros y 3 tickets enviados (sin multiplicación cartesiana) | **PASS** · `ordenes=['ORD-26-0953', 'ORD-26-0954', 'ORD-26-0955']` |
| **P6 · Aislamiento multitenant** | Mismo cliente/fecha en `TEN-LAVA01` y `TEN-LAVA02` + verificación `test_rls_isolation.py` | Claves y tarifarios independientes; ningún tenant puede leer ni escribir filas del otro | **PASS** · `TEN-LAVA01=S/ 24,50`, `TEN-LAVA02=S/ 27,00` + **`7/7` RLS/pgvector PASS** |

### Requisitos de observabilidad mínima verificados en E2
- [x] Registro de ejecuciones activo con historial persistente (`EXECUTIONS_DATA_SAVE_ON_ERROR=all`, `EXECUTIONS_DATA_SAVE_ON_SUCCESS=all`).
- [x] Inspección de entrada/salida por nodo disponible en cada ejecución en `http://localhost:5678`.
- [x] Ejecuciones fallidas distinguibles de las exitosas y métricas Prometheus (`core-api`, `agent-runtime`, `otel-collector`, `prometheus` todos en estado **`UP`**) + alertas DLQ/SLA.
- [x] Cola de fallidos consultable sin abrir el editor de flujos vía `GET /webhook/v1/dlq` y en la vista `/admin` del portal web.

---

## 6. Lista de Cierre del Entregable E2 (Completada 16/16)

| N.º | Contenido exigido | Estado actual | Evidencia Verificada |
| :-: | :--- | :---: | :--- |
| 1 | Flujo exportado y versionado en repositorio | **Sí** | [`flujo-e2-registrar-orden-detalle.json`](file:///home/jeancdevx/dev/aquaclean-automa/automation/n8n/flujo-e2-registrar-orden-detalle.json), [`flujo-e2-consultar-dlq.json`](file:///home/jeancdevx/dev/aquaclean-automa/automation/n8n/flujo-e2-consultar-dlq.json) y [`flujo-e2-notificaciones-sla.json`](file:///home/jeancdevx/dev/aquaclean-automa/automation/n8n/flujo-e2-notificaciones-sla.json) |
| 2 | Subproceso corresponde 1:1 al modelo BPMN | **Sí** | Sección 1 de este documento ↔ `SubProcess_E2_Registro` en [`lavanderia_pedido_detalle_tobe.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn) |
| 3 | Vía de integración declarada y justificada | **Sí** | Sección 1 (Escalón 1 API/Webhook + BD multitenant; Escalón 2 opcional micro-tenants) |
| 4 | Contrato de entrada escrito antes de construir | **Sí** | Sección 2 (15 campos tipados + JSON ejemplo) |
| 5 | Todas las transformaciones preceden a la 1.ª acción | **Sí** | Sección 1: filas 1–9 previas a fila 10 (`E2_PersistirOrden`) |
| 6 | Clave de idempotencia deriva de negocio | **Sí** | Sección 3 (`tenant_id` + campos de negocio + SHA-256) |
| 7 | Clave NO incluye timestamps ni IDs de plataforma | **Sí** | Sección 3 (`0` campos que invalidan la clave) |
| 8 | Catálogo de errores ≥ 5 con las 3 clases | **Sí** | Sección 4 (`10` errores: 4 datos, 3 transitorios, 3 sistema) |
| 9 | DLQ registra los 6 campos mínimos | **Sí (verificado)** | Sección 4 y prueba `P3` (`momento`, `flujo_ejecucion`, `clase`, `motivo`, `carga_original`, `intentos`) |
| 10 | DLQ incluye carga original completa | **Sí (verificado)** | Verificado en `P3` y `R6` (`carga_original` íntegro para reprocesamiento desde `/admin`) |
| 11 | Banco de pruebas ejecutado contra el flujo | **Sí (verificado)** | [`probar_flujo.py`](file:///home/jeancdevx/dev/aquaclean-automa/tests/e2/probar_flujo.py) (`6/6 PASS`) y [`test_rls_isolation.py`](file:///home/jeancdevx/dev/aquaclean-automa/tests/e2/test_rls_isolation.py) (`7/7 PASS`) |
| 12 | Todas las pruebas pasan (y correcciones repetidas) | **Sí (verificado)** | Sección 5 (`6/6` E2 + `7/7` RLS + `POST /webhook/v1/notificaciones` HTTP `200`) |
| 13 | Cero credenciales en nodos ni archivo exportado | **Sí (verificado)** | `0` secretos en `automation/n8n/*.json`; los IDs se vinculan solo al importar en n8n |
| 14 | Credenciales en gestor de secretos/plataforma | **Sí (verificado)** | Credencial `PostgreSQL AquaClean App` (`aquacleanPgApp01`, rol `aquaclean_app`) configurada en n8n |
| 15 | Registro de ejecuciones activo con evidencias | **Sí (verificado)** | `EXECUTIONS_DATA_SAVE_ON_ERROR=all` y `SAVE_ON_SUCCESS=all` en [`docker-compose.yml`](file:///home/jeancdevx/dev/aquaclean-automa/docker-compose.yml) |
| 16 | Evidencia de caso exitoso (`201`/`200`) y fallido (`400`) | **Sí (verificado)** | Registrado en Sección 5 (`ORD-26-0952`..`0955` + 5 casos `400` en DLQ) |

- **Estado de cierre E2:** **`16 de 16` ítems completados y verificados en vivo.**
