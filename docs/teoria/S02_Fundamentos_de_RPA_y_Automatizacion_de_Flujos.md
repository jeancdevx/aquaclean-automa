# Sesión 02 — Fundamentos de RPA y Automatización de Flujos

- **Fuente:** `automatizacion-proyecto/S02_Fundamentos_de_RPA_y_Automatizacion_de_Flujos (1).pdf`
- **Docente:** Dr. Luis Vladimir Urrelo Huiman · UPAO ISIA · Semana 2
- **Entregable asociado:** **E2** (Flujo determinista del subproceso más repetitivo identificado en la línea base, trazabilidad 1:1 BPMN→Flujo, contrato de entrada, clave de idempotencia, catálogo de errores, cola de fallidos persistente y evidencias de prueba).

---

## 1. De AS-IS a TO-BE: Reglas de Rediseño y Automatabilidad

- Un AS-IS es completo si reproduce **≥ 95% de las trazas observadas**.
- **Métricas por actividad:** `Lead time = Σ proceso + Σ esperas`; `PCE = valor añadido / lead time`; `FPY = 1 - Rework rate`.

### Reglas de asignación tecnológica por tarea
| Condición de la tarea | Solución recomendada |
| :--- | :--- |
| > 200 casos/mes, dato estructurado, excepciones < 15% | RPA / integración de flujos |
| API disponible en ambos extremos | `serviceTask` + REST |
| Dato no estructurado (PDF, correo, WhatsApp libre, foto) | IDP + LLM con umbral de confianza (p. ej. `≥ 0.90` auto, `< 0.90` revisión humana) |
| Decisión con reglas explícitas | `businessRuleTask` + tabla DMN |
| < 50 casos/mes o muy variable | Dejar manual, solo simplificar |

### Heurísticas de rediseño TO-BE
1. Eliminar tareas sin valor y controles duplicados.
2. **Paralelizar** con compuerta `AND` tareas sin dependencia de datos.
3. **Knock-out:** ordenar validaciones por `(tasa de rechazo / costo del control)` descendente (la más selectiva y barata primero).
4. **Empoderar:** aprobación automática bajo umbral definido.
5. **Reducir handoffs entre carriles** (cada traspaso entre lanes genera horas de espera).
6. Redibujar con cambios de notación explícitos: separar claramente carril **"Sistema / Orquestador Automatizado"** y carriles **"Humano (operación / excepciones)"**.

---

## 2. Cuándo NO usar RPA y Jerarquía de Vías de Integración

- **RPA** ejecuta reglas fijas sobre interfaces (UI): es frágil ante cambios visuales.
- **Modalidades:** Atendido (depende del usuario), Desatendido (riesgo de fallo silencioso prolongado), **Híbrido** (parte desatendida deriva excepciones a humano vía cola de revisión).
- **Jerarquía de 4 vías de integración (siempre elegir la más alta disponible y justificar por escrito si se desciende):**
  1. **API oficial / Webhook (REST/GraphQL)** — preferida siempre.
  2. **Archivo / Conector estructurado** (API de Google Sheets, BD SQL, CSV/SFTP).
  3. **Integración por correo / mensajes estructurados**.
  4. **Automatización de interfaz (RPA UI)** — último recurso cuando no existe API ni exportación.

---

## 3. El Modelo de Nodos y Datos en Tránsito

Todo nodo en cualquier plataforma (n8n, Make, Power Automate, etc.) cumple uno de **4 papeles funcionales**:
1. **Disparador (exactamente 1 por flujo):** Webhook (preferido siempre), Sondeo (solo si el origen no notifica; genera llamadas innecesarias: cada 2 min = 21 600 llamadas/mes vs 400 de webhook), Programado (lotes/cierres), Manual (solo pruebas).
2. **Transformación:** Modifica datos en tránsito **sin efectos secundarios externos** (validación, normalización, mapeo, cálculo de clave, lectura/consulta previa).
3. **Acción:** Opera sobre un sistema externo con efectos observables (crear registro, enviar mensaje, emitir comprobante).
4. **Control de flujo:** Condicionales (`IF`/`Switch`), bucles, esperas, unión (`Merge`), límite de tasa.

### Reglas críticas de datos en tránsito
- **Regla de oro de E2:** **TODAS las transformaciones (y validaciones) preceden a la primera acción.** Nunca escribir en destino antes de validar completamente.
- **Ejecución por elemento:** Verificar cardinalidad de cada nodo para evitar el "error de los 50 correos" (agregar explícitamente cuando se requiere una sola acción; probar siempre con lotes > 1).
- **Contrato explícito obligatorio:** Un nodo de validación inmediatamente después del disparador devuelve **la lista completa de errores en lenguaje natural** (no un simple booleano).
- **Normalización temprana (una sola vez tras validar):** fechas en ISO 8601, montos numéricos con punto decimal, textos `trim()`, enumerados en minúscula sin acentos.

---

## 4. Idempotencia, Errores, Reintentos y Cola de Fallidos

### Idempotencia
> Ejecutar la misma operación varias veces produce exactamente el mismo estado del sistema que ejecutarla una sola vez.

- **Diseño de la clave:**
  1. Deriva **exclusivamente del contenido de negocio** normalizado (p. ej. `tenant_id | cliente | fecha | detalle`).
  2. **PROHIBIDO incluir:** timestamps (`new Date()`), `$execution.id`, `messageId`, `Math.random()`, ni el ID generado en destino.
  3. Aplicar hash determinista (p. ej. SHA-256 truncado + prefijo de negocio).
- **4 estrategias:** (1) **Restricción de unicidad en BD** (preferida del curso, sin condición de carrera), (2) Insertar si no existe (tiene ventana de carrera), (3) Cabecera `Idempotency-Key` en API destino, (4) Registro persistente de claves procesadas.

### Taxonomía de 3 Clases de Error
| Clase | Ejemplos | ¿Reintenta? | Respuesta correcta |
| :--- | :--- | :---: | :--- |
| **Transitorio** | Timeout, HTTP 429/502/503/504, corte de red | **Sí** | Retroceso exponencial con jitter (máx. 3–5 intentos, p. ej. 2 s, 4 s, 8 s) + Circuit Breaker; si agota → cola de fallidos |
| **De datos** | Campo faltante, tipo/rango inválido, regla de negocio violada, HTTP 400/422 | **No** | Rechazo inmediato (HTTP 400) + registro en cola de revisión con motivo legible |
| **De sistema** | Credencial revocada (401/403), cuota agotada, esquema roto, bug crítico | **No** | Detener flujo, registrar en cola de fallidos y alertar al responsable |

### Cola de Mensajes Fallidos (Dead-Letter Queue — 6 Campos Mínimos Obligatorios)
Debe persistir **fuera del proceso** (tabla BD, Google Sheet, cola dedicada; nunca en memoria):
1. `momento` (ISO 8601)
2. `flujo` y `ejecucion` (IDs de trazabilidad)
3. `clase` (`transitorio` | `datos` | `sistema`)
4. `motivo` (descripción en lenguaje natural legible por una persona)
5. `carga_original` (payload JSON íntegro tal como llegó, para poder reprocesar)
6. `intentos` (número de reintentos realizados)

### Observabilidad Mínima en E2 (3 indicadores obligatorios)
1. Ejecuciones por período (alerta si cae a 0 en horario operativo).
2. Tasa de fallo (alerta si > 2% o duplica histórica).
3. Profundidad de la cola de fallidos (alerta si crece > 1 día; antigüedad > 48 h).
- **Seguridad de credenciales:** Jamás en nodos ni en JSON exportado; siempre en gestor de credenciales. Si se filtra, **rotar inmediatamente**.

---

## 5. Tabla de Traducción BPMN → Flujo (Obligatoria en E2)

| Elemento BPMN | Equivalente en flujo |
| :--- | :--- |
| Evento inicio de mensaje | Webhook (o sondeo justificado) |
| Evento inicio temporizador | Disparador programado (cron documentado) |
| Tarea de servicio | Nodo de acción / transformación |
| Tarea de usuario | Notificación + espera de respuesta o cola de revisión |
| Tarea manual | Fuera del flujo (se modela su espera) o digitalizada |
| Compuerta exclusiva | `IF` / `Switch` con condiciones idénticas al BPMN |
| Compuerta paralela | Bifurcación paralela + `Merge` que espere todas las ramas |
| Evento intermedio temporizador | Nodo de espera (si es larga, dividir en dos flujos) |
| Evento de borde de error | Reintento + ruta de error conectada |
| Evento de fin de error | Escritura en cola de fallidos persistente |

### Pruebas obligatorias de E2
- **P1 Validación:** entradas inválidas → HTTP 400, sin crear registros.
- **P2 Idempotencia:** doble envío idéntico → 1 registro (201 primero, 200 segundo).
- **P3 Cola de fallidos:** error registrado con los 6 campos + carga original completa.
- **P4 Códigos de respuesta y lote múltiple:** verificación por clase y sin multiplicación errónea.
