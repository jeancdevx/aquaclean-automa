# Sesión 13 — ROI y TCO de la Automatización

- **Fuente:** `automatizacion-proyecto/S13_ROI_y_TCO_de_la_Automatizacion_UPAO_ISIA.pdf`
- **Docente:** Dr. Luis Vladimir Urrelo Huiman · UPAO ISIA · Semana 13
- **Entregable vinculado:** **E12** (Caso de negocio con línea base, ahorro proyectado, TCO a 3 años, ROI, payback, VAN y análisis de sensibilidad).

---

## 1. Realidad Económica y Gobernanza del Retorno

- **< 25%** de proyectos de IA en PyMEs logra ROI medible en el año 1. Causas: (1) fallas de gestión, (2) casos de uso difusos, (3) gobernanza ausente — **rara vez la tecnología**.
- Contar con un **dueño de negocio** (no solo TI) multiplica por **2.5×** la probabilidad de ROI medible.
- **Principio ético y práctico:** El objetivo es **eficiencia y capacidad**, NO despedir personal. El ahorro solo existe en caja si las horas liberadas se **reasignan** a trabajo de valor o absorben mayor volumen/reducen pérdidas reales.

---

## 2. Las Cuatro Métricas Financieras

| Métrica | Fórmula | Pregunta que responde | Criterio sano |
| :--- | :--- | :--- | :--- |
| **ROI** | `(Beneficio − Costo) / Costo` (declarar periodo) | ¿Cuánto devuelve por cada sol invertido? | Positivo y defendible con supuestos conservadores |
| **TCO (3 años)** | `Inversión única + (Recurrente × años)` | ¿Cuánto cuesta todo incluido? | Incluye las 3 capas y costos ocultos |
| **Payback (Recuperación)** | `Costo / Beneficio mensual` | ¿En cuánto tiempo se paga solo? | **< 12 meses** |
| **VAN** | `Σ Flujo_t / (1 + i)^t` (ej. `i = 12%`) | ¿Crea valor sobre tasa de descuento? | **VAN > 0** |

---

## 3. Estructura del TCO (3 Capas + 4 Costos Ocultos)

1. **Plataforma y modelo (variable/mensual):** inferencia LLM (tokens entrada/salida — suele ser ~50–93% del gasto variable), runtime de cómputo, BD/almacenamiento/observabilidad, plan n8n.
2. **Implementación (única):** diseño de flujos/agentes, prompts, limpieza de datos, IaC, seguridad/aislamiento multitenant, pruebas y capacitación.
3. **Operación continua (anual):** mantenimiento ante cambios de reglas, soporte, revisión humana muestral (HITL) y FinOps.

### 4 Costos Ocultos que Nunca Deben Omitirse
1. Adquisición, anonimización y limpieza de datos.
2. Talento especializado.
3. **Gestión del cambio** (capacitación y adopción — sin esto se construye y no se usa).
4. **Integración con sistemas legados** (~70% de los fracasos según Gartner).

> En el caso de referencia del curso, la nube representa apenas ~26% del TCO a 3 años; el resto es trabajo humano (implementación + operación).

---

## 4. Beneficios, Doble Retorno (Multitenant SaaS) y Sensibilidad

### Separar Beneficio Financiero Directo vs Estratégico
- **Entra al ROI (conservador):** (1) Tiempo liberado valorizado al costo horario × **factor de recuperación efectiva** (ej. **50%** en caso base), (2) Reducción de errores, reprocesos y pérdidas/reclamos evitados, (3) Retiro de herramientas heredadas.
- **NO inflar el ROI con beneficios estratégicos** (satisfacción del cliente, escalabilidad, analítica, cultura): documentarlos en sección aparte.

### Modelo Económico Dual para Proyectos Multitenant
En una solución multitenant (como nuestro proyecto del sector lavandería), se analizan **dos retornos**:
1. **Lado del Cliente (cada lavandería tenant):** `Beneficio neto anual` vs `(Suscripción anual + costo de adopción interna)`.
2. **Lado del Proveedor (operador de la plataforma SaaS):** `Ingreso por tenant` vs `Costo variable por tenant + Costo fijo de plataforma` → margen por tenant, número de tenants al punto de equilibrio y payback de la plataforma.

### Análisis de Sensibilidad (3 Escenarios)
Variar la variable más incierta (factor de recuperación efectiva / adopción):
- **Conservador (30%)** · **Base (50%)** · **Optimista (65%)**.

### 5 Palancas FinOps para Proteger el Margen
1. **Un modelo por rol** (modelo económico para enrutamiento, potente solo donde se requiere criterio) → `-22%`.
2. **Caché de prompt** (reutilizar bloques de sistema/políticas repetitivos) → `-28%`.
3. **Procesamiento por lotes nocturnos** para tareas no interactivas → `-18%`.
4. **Base de datos serverless con piso bajo y auto-pausa**.
5. **Etiquetado por `tenant_id`** para atribución exacta de factura.
