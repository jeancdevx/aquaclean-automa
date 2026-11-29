# Instrumentos de Laboratorio 01 — Diagnóstico, Selección, Línea Base y Acta E1

- **Asignatura:** Automatización Inteligente de Procesos (`ISIA-114`) · UPAO · Semestre 2026-20
- **Documento fuente original (sin modificar):** [`Instrumentos_Laboratorio_01.xlsx`](file:///home/jeancdevx/dev/aquaclean-automa/automatizacion-proyecto/Instrumentos_Laboratorio_01.xlsx)
- **Enfoque arquitectónico:** Solución **multitenant** para empresas del sector lavandería comercial al detalle, utilizando a la organización validadora como **tenant piloto de referencia** para la medición empírica de línea base y validación en campo.
- **Modelos BPMN 2.0 asociados:**
  - Estado actual (AS-IS): [`lavanderia_pedido_detalle_asis.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_asis.bpmn)
  - Estado futuro (TO-BE): [`lavanderia_pedido_detalle_tobe.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_tobe.bpmn)

---

## 1. Conformación del Equipo y Organización Piloto

### Datos de la organización piloto (Tenant de referencia)
| Campo | Valor |
| :--- | :--- |
| **Sector / Alcance de solución** | Sector lavandería comercial al detalle (plataforma multitenant reusable por múltiples lavanderías) |
| **Organización piloto (tenant piloto)** | Lavandería comercial (Trujillo, Perú) |
| **Contacto validador** | Rosa Elena Vásquez Chávez |
| **Cargo del contacto** | Propietaria y administradora general |
| **Correo / Teléfono** | `r.vasquez.lavanderia@gmail.com` · `949 512 337` |

### Integrantes y responsabilidades
| N.º | Integrante | Código | Rol asignado | Entregables de los que responde | Correo institucional |
| :-: | :--- | :-: | :--- | :--- | :--- |
| 1 | Morales Robles, Jeancarlo | `272267` | Arquitecto / desarrollador | `E2 a E6 · E8 a E11` | `jmoralesr14@upao.edu.pe` |
| 2 | Leon Garcia, Axel Erico | `268728` | Calidad y gobernanza | `E7 · E10 · E13` | `aleong7@upao.edu.pe` |
| 3 | Cuba Prieto, Mauricio | `271210` | Analista de proceso | `E1 · E12` | `mcubap2@upao.edu.pe` |
| 4 | Valderrama Llajaruna, Enrique | `262369` | Calidad y gobernanza | `E7 · E10 · E13` | `evalderramal1@upao.edu.pe` |

### Compromiso del equipo
- [x] Ninguna funcionalidad se acepta si algún integrante no puede explicarla.
- [x] Todos los integrantes tendrán aportes propios verificables en el repositorio.
- [x] Las credenciales y los datos del tenant piloto se tratan con reserva y anonimización desde la captura.
- [x] El uso de asistentes de IA se declara explícitamente y el equipo responde integralmente por todo lo entregado.

---

## 2. Matriz de Idoneidad y Selección del Proceso Candidato

### 2.1 Evaluación de procesos del sector lavandería (Instrumento Lab 01 — escala 1 a 3)
> **Regla de viabilidad:** Si `C3 (Datos accesibles) = 1` o `C4 (Acceso a la organización) = 1` ⇒ **NO VIABLE**. Puntaje `≥ 13` = Recomendado; `10–12` = Aceptable; `< 10` = Descartar.

| N.º | Proceso candidato | Clasificación cadena de valor | Área / responsable | C1 Volumen | C2 Reglas estables | C3 Datos accesibles | C4 Acceso org. | C5 Impacto | Puntaje | Recomendación | Decisión del equipo |
| :-: | :--- | :--- | :--- | :-: | :-: | :-: | :-: | :-: | :-: | :--- | :--- |
| **1** | **Gestionar el pedido de lavandería al detalle** | Misional | Mostrador y planta · Propietaria / jefa de planta | 3 | 3 | 2 | 3 | 3 | **14** | **Recomendado** | **SELECCIONADO** |
| 2 | Atender el servicio de lavandería por contrato a clientes institucionales | Misional | Servicio institucional · Propietaria | 2 | 3 | 2 | 3 | 3 | 13 | Recomendado | Reserva (descartado) |
| 3 | Gestionar la facturación y cobranza de clientes institucionales | De apoyo | Administración · Propietaria / contador | 1 | 3 | 3 | 3 | 2 | 12 | Aceptable | Descartado |
| 4 | Gestionar los reclamos por prendas dañadas, extraviadas o mal procesadas | De apoyo | Mostrador · Recepcionista | 1 | 1 | 1 | 3 | 2 | 8 | **NO VIABLE** | Descartado (se integra como ruta de excepción de P1) |
| 5 | Gestionar el abastecimiento de insumos químicos y suministros de planta | De apoyo | Planta · Jefa de planta | 1 | 2 | 2 | 2 | 1 | 8 | Descartar | Descartado |

### 2.2 Verificación complementaria con los 7 criterios ponderados y 5 criterios de aptitud (Teoría S01)
Para el proceso **P1 (`Gestionar el pedido de lavandería al detalle`)**:
- **Criterios de aptitud PIC (5/5 cumplidos):** (1) Repetitivo: `618` órdenes/mes (`≥ 20`); (2) Acceso real a registros y contacto validador; (3) Ciclo medible con evidencia documental en cuaderno + caja diaria; (4) Admite decisión no trivial que justifica IA acotada (interpretación de solicitudes en lenguaje natural por WhatsApp y triaje de manchas/riesgos con salida estructurada y HITL); (5) Riesgo acotado (no compromete vida, salud ni derechos fundamentales).
- **Puntaje ponderado S01 (escala 1–5, umbral `> 3,0`):** Volumen (20%): `5` · Accesibilidad datos (20%): `4` · Costo actual (15%): `4` · Decisión no trivial (15%): `4` · Estabilidad reglas (10%): `4` · Disponibilidad integración (10%): `4` · Riesgo acotado (10%): `5` ⇒ **4,30 / 5,00 (Apto)**.

### 2.3 Delimitación formal del proceso elegido (3 atributos constitutivos + alcance)
| Atributo | Definición formal (Multitenant + Tenant Piloto) |
| :--- | :--- |
| **Nombre del proceso (en infinitivo)** | **Gestionar el pedido de lavandería al detalle, desde la recepción de las prendas en el mostrador hasta su entrega conforme y cobrada.** |
| **Disparador que lo inicia** | El cliente entrega sus prendas físicamente en el mostrador o inicia una pre-solicitud por WhatsApp/portal web de un tenant, activando la inspección y apertura de una orden de servicio. |
| **Participantes** | Cliente (participante externo), Mostrador / Recepción, Planta de Lavado y Acabado, Administración / Supervisión y —en el TO-BE— **Capa Multiagente IA** (LangGraph · Deep Agents · RAG · MCP) y **Motor Transaccional Determinista** (Flujos E2 · DMN · DLQ). |
| **Resultado verificable de cierre** | **Cierre conforme:** Orden cerrada en el registro único del tenant, prendas entregadas con conformidad del cliente, saldo cobrado y comprobante de venta emitido/conciliado. **Cierres alternativos trazables:** servicio rechazado por el cliente (sin cargo), orden cerrada con incidencia/compensación aprobada (HITL), u orden cerrada por abandono tras 30 días sin reclamo. |
| **Alcance INCLUIDO (Subprocesos mapeados)** | (1) Recepción, inspección física de prendas/bolsillos y gestión de descargo por manchas/riesgo; (2) Pesaje/conteo, cálculo tarifario, registro de orden, cobro de anticipo y etiquetado/trazabilidad; (3) Procesamiento en planta (clasificación, pretratamiento/desmanchado, lavado/secado, planchado/doblado, QC Gate 1 y ensamblaje/empaque QC Gate 2) modelado como subproceso instrumentable por QR; (4) Notificación de disponibilidad y seguimiento/recordatorios ante espera de retiro; (5) Entrega, verificación de conformidad, cobro de saldo, conciliación y manejo de excepciones (reproceso, prenda dañada/extraviada, abandono > 30 días). |
| **Qué queda FUERA del alcance** | El servicio institucional por contrato (hoteles, restaurantes, clínicas), la facturación/cobranza mensual B2B, la compra de insumos químicos, el mantenimiento de maquinaria, la planilla y la contabilidad tributaria general. Asimismo, **queda fuera la robotización mecánica/física del lavado, secado y planchado**: la planta se modela como subproceso con trazabilidad digital QR y control de SLA, pero la intervención física textil no se automatiza. |
| **Argumentación de la elección** | Se seleccionó el candidato de mayor puntaje (**P1, 14/15** y **4,30/5** ponderado). Es el proceso misional de mayor volumen (`618` órdenes/mes), replicable de forma estándar en prácticamente cualquier lavandería comercial al detalle (alta viabilidad **multitenant**), con pérdidas evidentes por esperas y reprocesos. P2 (`13`) tiene menor volumen y alta variabilidad contractual B2B; P3 (`12`) tiene volumen bajo; P4 resultó **NO VIABLE** por falta de registro independiente (se integra como ruta de excepción de P1); P5 (`8`) tiene bajo volumen e impacto. |

---

## 3. Hoja de Muestreo de la Línea Base (Tenant Piloto)

- **Método de muestreo:** Censo de **18 órdenes consecutivas** al detalle tomadas de forma correlativa a partir de la primera orden del martes `01/09/2026`, sin descartar ningún caso (elimina sesgo de conveniencia). Datos personales anonimizados en la captura mediante el correlativo de orden.
- **Período muestreado:** Recepciones del `01/09/2026 08:42` al `02/09/2026 12:10`. Último cierre registrado: `09/09/2026 10:40`.
- **Registros consultados:** Cuaderno de recepción de órdenes (talonario N.° `26-09`), hoja de cálculo `Caja diaria 2026.xlsx` de la propietaria y pizarra de carga de máquinas en planta.

| N.º | ID del caso | Inicio (fecha y hora) | Fin (fecha y hora) | Tiempo de ciclo (h) | Trabajo efectivo (min) | Eficiencia del ciclo (PCE) | ¿Reproceso? | Evidencia documental verificada |
| :-: | :--- | :---: | :---: | :-: | :-: | :-: | :-: | :--- |
| 1 | `ORD-26-0918` | 01/09/2026 08:42 | 02/09/2026 10:14 | 25,55 | 24 | 1,57% | No | Cuaderno de recepción, folio 118 · Caja diaria 02/09, fila 14 |
| 2 | `ORD-26-0919` | 01/09/2026 09:15 | 02/09/2026 11:39 | 26,42 | 28 | 1,77% | No | Cuaderno de recepción, folio 119 · Caja diaria 02/09, fila 19 |
| 3 | `ORD-26-0920` | 01/09/2026 09:55 | 02/09/2026 12:20 | 26,42 | 22 | 1,39% | No | Cuaderno de recepción, folio 120 · Caja diaria 02/09, fila 21 |
| 4 | `ORD-26-0921` | 01/09/2026 10:30 | 01/09/2026 17:15 | 6,75 | 19 | 4,69% | No | Cuaderno de recepción, folio 121 (exprés) · Caja diaria 01/09, fila 27 |
| 5 | `ORD-26-0922` | 01/09/2026 11:19 | 03/09/2026 09:40 | 46,33 | 31 | 1,12% | **Sí** | Cuaderno de recepción, folio 122 · Nota de reproceso pizarra planta 02/09 (mancha de grasa no removida) |
| 6 | `ORD-26-0923` | 01/09/2026 12:04 | 02/09/2026 13:50 | 25,75 | 26 | 1,68% | No | Cuaderno de recepción, folio 123 · Caja diaria 02/09, fila 23 |
| 7 | `ORD-26-0924` | 01/09/2026 13:40 | 02/09/2026 16:05 | 26,42 | 23 | 1,45% | No | Cuaderno de recepción, folio 124 · Caja diaria 02/09, fila 26 |
| 8 | `ORD-26-0925` | 01/09/2026 14:25 | 08/09/2026 11:30 | **165,08** | 25 | 0,25% | No | Cuaderno de recepción, folio 125 · Anaquel con aviso 02/09; retiro en Caja diaria 08/09, fila 9 |
| 9 | `ORD-26-0926` | 01/09/2026 15:10 | 02/09/2026 18:00 | 26,83 | 35 | 2,17% | **Sí** | Cuaderno de recepción, folio 126 · Nota de replanchado en pizarra de planta 02/09 |
| 10 | `ORD-26-0927` | 01/09/2026 16:20 | 03/09/2026 10:20 | 42,00 | 27 | 1,07% | No | Cuaderno de recepción, folio 127 · Caja diaria 03/09, fila 11 |
| 11 | `ORD-26-0928` | 01/09/2026 17:05 | 02/09/2026 19:09 | 26,08 | 21 | 1,34% | No | Cuaderno de recepción, folio 128 · Caja diaria 02/09, fila 31 |
| 12 | `ORD-26-0929` | 01/09/2026 18:29 | 03/09/2026 12:45 | 42,25 | 30 | 1,18% | No | Cuaderno de recepción, folio 129 · Caja diaria 03/09, fila 15 |
| 13 | `ORD-26-0930` | 02/09/2026 08:15 | 03/09/2026 09:49 | 25,58 | 20 | 1,30% | No | Cuaderno de recepción, folio 130 · Caja diaria 03/09, fila 8 |
| 14 | `ORD-26-0931` | 02/09/2026 09:00 | 02/09/2026 15:20 | 6,33 | 18 | 4,74% | No | Cuaderno de recepción, folio 131 (exprés) · Caja diaria 02/09, fila 24 |
| 15 | `ORD-26-0932` | 02/09/2026 09:49 | 03/09/2026 11:30 | 25,67 | 29 | 1,88% | No | Cuaderno de recepción, folio 132 · Caja diaria 03/09, fila 13 |
| 16 | `ORD-26-0933` | 02/09/2026 10:40 | 04/09/2026 10:05 | 47,42 | 33 | 1,16% | **Sí** | Cuaderno de recepción, folio 133 · Nota de prenda no ubicada 03/09; reubicada y reprocesada 03/09 |
| 17 | `ORD-26-0934` | 02/09/2026 11:25 | 03/09/2026 13:05 | 25,67 | 22 | 1,43% | No | Cuaderno de recepción, folio 134 · Caja diaria 03/09, fila 17 |
| 18 | `ORD-26-0935` | 02/09/2026 12:10 | 09/09/2026 10:40 | **166,50** | 26 | 0,26% | No | Cuaderno de recepción, folio 135 · Aviso 03/09 y recordatorio 05/09; retiro en Caja diaria 09/09, fila 6 |

- **Casos muestreados:** `18` (supera el mínimo exigido de 15).
- **Filas sin evidencia declarada:** `0`.

---

## 4. Línea Base del Proceso — Las Cinco Magnitudes

| Magnitud | Valor | Unidad | Fórmula / Método | Fuente / Evidencia |
| :--- | :---: | :--- | :--- | :--- |
| **Volumen mensual** | **618** | órdenes / mes | Conteo censal del mes | Cuaderno de recepción agosto 2026 (folios 0301–0918 en 26 días) contrastado con `Caja diaria 2026.xlsx` |
| **Tiempo de ciclo · mediana** | **26,42** | horas | `MEDIAN(E9:E26)` *(media: 43,50 h, distorsionada por 2 extremos)* | Hoja de muestreo (`n = 18`). Reportar mediana evita sesgo por colas largas |
| **Tiempo de ciclo · máximo** | **166,50** | horas | `MAX(E9:E26)` | Casos `ORD-26-0935` (166,50 h) y `ORD-26-0925` (165,08 h) — espera prolongada en anaquel |
| **Trabajo efectivo por caso** | **25,50** | minutos | `AVERAGE(F9:F26)` | Cronometraje directo en campo (recepción, carga/descarga, QC, doblado, empaque, entrega) |
| **Eficiencia del ciclo (PCE)** | **1,61%** | proporción | `(25,50 / 60) / 26,42` | Derivado de trabajo efectivo promedio ÷ ciclo mediano |
| **Tasa de reproceso** | **16,67%** | proporción | `3 / 18` (`FPY = 83,33%`) | `ORD-26-0922` (mancha), `ORD-26-0926` (replanchado), `ORD-26-0933` (prenda no ubicada) |
| **Costo horario del rol** | **S/ 9,82** | S/ / hora | `(1 300 × 1,45) / 192 h` | Remuneración mensual declarada (S/ 1 300) con carga social Perú (1,45) |
| **Costo unitario por caso** | **S/ 4,17** | S/ / orden | `(25,50 / 60) × 9,82` | Derivado del trabajo efectivo y costo horario (sin insumos químicos) |
| **Costo mensual de mano de obra** | **S/ 2 577,06** | S/ / mes | `4,17 × 618` | Base cuantitativa para el análisis económico de la Semana 13/14 (E12) |

### Interpretación diagnóstica (Reglas de S01)
1. **PCE = 1,61% (`< 10%`):** El 98,4% del tiempo de ciclo son **esperas**, no ejecución manual. El mayor retorno proviene de eliminar esperas evitables (avisos olvidados en mostrador, seguimiento de retiro y traspasos manuales), no solo de ahorrar segundos en una pantalla.
2. **Máximo (166,50 h) = 6,3× la Mediana (26,42 h) (`> 3×`):** Existen tres segmentos claramente diferenciados: servicio exprés (~6,5 h), servicio normal (~26 h) y **órdenes retenidas en anaquel por falta de aviso/recordatorio oportuno** (42–166,5 h, incluso abandono > 30 días).
3. **Tasa de reproceso = 16,67% (`> 10%`):** Supera el umbral crítico. Cada reproceso consume ~30 min adicionales de operaria, insumos, capacidad de máquina y confianza del cliente; además, los extravíos temporales (`ORD-26-0933`) derivan directamente de la ausencia de trazabilidad QR y del doble registro desconectado.

---

## 5. Guion de Entrevista de Descubrimiento (Tenant Piloto)

| Bloque | Pregunta adaptada al proceso | Respuesta obtenida (verbatim resumido) | Impacto en el modelado AS-IS / TO-BE |
| :--- | :--- | :--- | :--- |
| **1 · Disparador** | ¿Qué abre una orden? ¿Llegan por mostrador o WhatsApp? | Casi todo en mostrador. Por WhatsApp llegan consultas/recojos, pero recién se anotan en el cuaderno cuando llegan las prendas físicas. | AS-IS inicia al recibir solicitud; TO-BE captura solicitudes multimodales (texto/voz/foto/prendas) en Web estilo ChatGPT / POS con Orquestador LangGraph + Agente Textil Multimodal. |
| **1 · Volumen** | ¿Cuántas órdenes al mes y dónde se registran? | `618` en agosto (folios 0301–0918). Se anota en cuaderno y cobros en Excel de caja diaria; **son dos registros y no siempre coinciden**. | AS-IS modela ambos `DataStore` separados; TO-BE unifica en BD multitenant idempotente + conciliación. |
| **2 · Secuencia** | Último caso concreto paso a paso | 14 prendas, 6,2 kg, revisión de manchas, marcado por prenda, anticipo 50% y papeleta, lavado/secado/planchado/doblado en planta, anaquel, entrega con firma y cobro de saldo. | Estructura troncal de ambos BPMN 2.0. |
| **2 · Roles** | ¿Qué hace mostrador y qué hace planta? | Mostrador recibe, cuenta, pesa, marca, cobra y entrega. Planta lava, seca, plancha, dobla y empaca. Cuando hay cola, QC se salta a mostrador y surgen reclamos. | Carriles claros y QC explícito antes de empaque; en TO-BE escaneo QR obligatorio de QC. |
| **3 · Esperas** | ¿Cuánto se espera entre pasos y de quién depende? | 2–4 h de recepción a máquina (acumulación de carga). En anaquel 1 día normal, pero 2–3 al mes pasan 4–6+ días porque **avisar por WhatsApp no es de nadie** y se olvida cuando hay cola. | Eventos `Timer` explícitos en AS-IS; disparo automático inmediato (0 min) + recordatorios 24h/72h en TO-BE. |
| **4 · Decisiones** | ¿Dónde se decide y con qué criterio? | (1) Aceptar prenda o pedir descargo por mancha/delicada; (2) Normal vs Exprés; (3) Conforme o reproceso. 1 y 3 dependen del criterio subjetivo de quien atienda; sin descargo firmado la propietaria paga el reclamo. | Compuertas exclusivas + flujo obligatorio de descargo digital y tabla DMN de tarifas/SLA en TO-BE. |
| **5 · Excepciones** | ¿Qué pasa cuando no es normal y con qué frecuencia? | Reproceso ~3 de cada 20 (`16,7%`); prenda no ubicada en despacho 2–3/mes (en otro paquete); prenda dañada ~1 cada 2 meses (negociación); no recogidas 2–3/mes (depósito tras 30 días, folios abiertos). | Las 5 rutas de excepción modeladas en AS-IS y gestionadas con trazabilidad QR + HITL en TO-BE. |
| **6 · Errores** | ¿Qué se rehace más y cuánto cuesta? | Planchado y segundo lavado por manchas (~30 min + agua/detergente/máquina + pérdida de confianza). | Bucle de reproceso explícito en planta y en entrega. |
| **7 · Resultado** | ¿Cómo sabe que la orden cerró bien? | Firma de conformidad, prendas entregadas y saldo cobrado (si falta algo, no está cerrada). | Definición objetiva del evento de fin exitoso. |
| **8 · Dolor** | Si pudiera eliminar una sola tarea, ¿cuál sería? | **Avisar y volver a avisar al cliente que su ropa está lista** (quita tiempo, se olvida en cola y llena el anaquel). | Prioridad #1 del TO-BE: notificación automática instantánea y recordatorios escalonados. |

---

## 6. Lista de Cierre del Entregable E1 (Acta de Constitución)

| N.º | Contenido exigido | ¿Presente? | Ubicación / Evidencia |
| :-: | :--- | :-: | :--- |
| 1 | Nombre del proceso en infinitivo | Sí | Sección 2.3 de este documento |
| 2 | Organización piloto y enfoque multitenant | Sí | Sección 1 de este documento |
| 3 | Contacto validador con cargo y contacto | Sí | Sección 1 de este documento |
| 4 | Disparador que inicia el proceso | Sí | Sección 2.3 y `Start_Recepcion` en AS-IS |
| 5 | Resultado verificable con que termina | Sí | Sección 2.3 y eventos de fin en AS-IS |
| 6 | Alcance excluido declarado explícitamente | Sí | Sección 2.3 |
| 7 | Integrantes del equipo con rol asignado | Sí | Sección 1 |
| 8 | Modelo BPMN 2.0 del estado actual (AS-IS) adjunto | Sí | [`lavanderia_pedido_detalle_asis.bpmn`](file:///home/jeancdevx/dev/aquaclean-automa/docs/diagramas/lavanderia_pedido_detalle_asis.bpmn) (validado para `bpmn.io`) |
| 9 | El modelo incluye esperas como eventos de temporizador | Sí | AS-IS: `Ev_EsperaCarga` (2–4 h), `BE_PlazoExcedido` (no interruptor), `Ev_Timer48h`, `Ev_Timer30d` |
| 10 | El modelo incluye rutas de excepción (≥ 3) | Sí | AS-IS: 5 rutas (rechazo por riesgo/descargo, reproceso en planta, prenda dañada/extraviada por Boundary Error, no conformidad en entrega, abandono 30 días) |
| 11 | Las cinco magnitudes de la línea base con valor | Sí | Sección 4 |
| 12 | Cada magnitud cita evidencia verificable | Sí | Secciones 3 y 4 (0 filas sin evidencia) |
| 13 | Método de muestreo declarado (registro, período, n) | Sí | Sección 3 (`n = 18` consecutivos, 01–02/09/2026) |
| 14 | Eficiencia del ciclo (PCE) calculada e interpretada | Sí | Sección 4 (`PCE = 1,61%`, proceso dominado por esperas) |
| 15 | Matriz de idoneidad con candidatos evaluados | Sí | Secciones 2.1 y 2.2 (5 candidatos + puntaje ponderado S01) |
| 16 | Argumentación de la elección del proceso | Sí | Sección 2.3 |
| 17 | Constancia de validación del docente | **Pendiente** | Por registrar firma/aprobación docente en revisión de laboratorio |
| 18 | Declaración de tratamiento y anonimización de datos | Sí | Nombres/teléfonos sustituidos por correlativo `ORD-26-XXXX` en captura; sin DNI; autorización escrita de la propietaria (Ley 29733) |

- **Estado de cierre E1:** `17 de 18` ítems completos (`1` pendiente de firma docente).
