# Caso de Negocio — Pricing AWS, TCO (3 años), ROI, Retorno (Payback), VAN y Análisis de Sensibilidad

- **Entregable vinculado:** **E11 / E12** (Sesión 12 *Despliegue Multiagentes AWS* y Sesión 13 *ROI y TCO de la Automatización*, Dr. Luis Vladimir Urrelo Huiman · UPAO `ISIA-114`)
- **Principio económico y ético (S13):** El retorno se fundamenta en **eficiencia, reducción de reprocesos y liberación de capacidad operativa**, **no en despido de personal**. Las horas liberadas se contabilizan mediante un **factor conservador de recuperación efectiva** (`50 %` en escenario base; `30 %` en escenario conservador).
- **Enfoque Dual Multitenant:** Al operar **AquaClean Automa** como SaaS multitenant desplegado en **Amazon Web Services (`us-east-1`)**, se modelan ambos retornos:
  1. **Vista A — Lado del Cliente (Lavandería Tenant Piloto):** Retorno económico para una lavandería comercial real con la línea base medida en el Laboratorio 01 (`618` órdenes/mes).
  2. **Vista B — Lado del Proveedor (Operador SaaS en AWS):** Presupuesto real de servicios AWS, TCO 3 años (3 capas + 4 costos ocultos), margen por tenant, punto de equilibrio en número de lavanderías activas, ROI, Payback, VAN (`i = 12 %`) y TIR.

---

## 1. Línea Base Empírica del Tenant Piloto (Laboratorio 01)

Fuente verificada en [`docs/Instrumentos_Laboratorio_01.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/Instrumentos_Laboratorio_01.md#L102-L120) (`n = 18` órdenes consecutivas, Trujillo, Perú):

| Magnitud Medida | Valor Real | Impacto Económico Directo |
| :--- | :---: | :--- |
| **Volumen mensual** | `618` órdenes / mes | `7 416` órdenes / año por tenant piloto |
| **Tiempo de ciclo mediano / máximo** | `26,42 h` / `166,50 h` | `PCE = 1,61 %` (`98,4 %` del ciclo son esperas evitables) |
| **Trabajo efectivo promedio** | `25,50` min / orden | Incluye `~10,0` min de gestión administrativa (doble registro, avisos WhatsApp, búsqueda) |
| **Costo horario cargado del rol** | `S/ 9,82` / hora | `(S/ 1 300 × 1,45) / 192 h` (carga social Perú) |
| **Costo mensual de mano de obra** | `S/ 2 577,06` / mes | `S/ 4,17` por orden × `618` órdenes/mes |
| **Tasa de reproceso medida** | `16,67 %` (`3 / 18`) | `~103` reprocesos/mes (`30` min MO + `S/ 3,50` insumos/energía = **`S/ 8,41` por reproceso**) |
| **Tasa de descuento (COK / WACC)** | `12,0 %` anual | Referencia oficial de S13 para el cálculo del **VAN** |
| **Tipo de cambio referencial** | `S/ 3,75` / USD | Conversión de facturación AWS `us-east-1` a soles |

---

## 2. Presupuesto Detallado de Servicios en la Nube AWS (`us-east-1`)

Trazabilidad 1:1 con el **Diagrama de Arquitectura AWS Multitenant** (cumpliendo la prueba ácida de S12):

### 2.1 Infraestructura Base Compartida (Costo Fijo Mensual AWS)
| Servicio AWS (`us-east-1`) | Configuración FinOps Aplicada | USD / mes | S/ / mes |
| :--- | :--- | :---: | :---: |
| **Amazon Aurora PostgreSQL Serverless v2 + `pgvector`** | Piso `0,5 ACU` (`$0,12/ACU-h`), `16 h/día` activas + auto-pausa nocturna (`0 ACU`, `8 h`) + `20 GB` SSD | `$32,00` | `S/ 120,00` |
| **Amazon ECS Fargate (ARM64 Graviton)** | Tareas `core-api`, `web-portal` y `n8n` (`0,5 vCPU / 1 GB` c/u, ahorro `-20 %` Graviton) | `$36,00` | `S/ 135,00` |
| **ALB + Amazon API Gateway + Route 53 + CloudFront** | Exposición HTTPS `:443`, CDN estático y enrutamiento `*.aquaclean.pe` | `$26,00` | `S/ 97,50` |
| **AWS WAF + VPC Endpoints Privados** | Web ACL OWASP + endpoints privados S3/Bedrock/Secrets (evita sobrepago de NAT Gateway) | `$16,00` | `S/ 60,00` |
| **Amazon ElastiCache Redis + Secrets Manager + ECR** | `cache.t4g.micro` (rate limit/circuit breaker), bóveda de secretos por tenant e imágenes ARM64 | `$18,00` | `S/ 67,50` |
| **Amazon CloudWatch + AWS X-Ray + LangSmith Dev** | Logs JSON por `tenant_id`, métricas FinOps y trazas distribuidas OpenTelemetry | `$14,00` | `S/ 52,50` |
| **Amazon Cognito (Essentials Tier)** | User Pools JWT con `custom:tenant_id` (capa gratuita permanente hasta `10 000 MAU`) | `$0,00` | `S/ 0,00` |
| **Subtotal Infraestructura Fija AWS** | — | **`$142,00`** | **`S/ 532,50`** |

### 2.2 Costo Variable por Tenant Activo (`618` órdenes/mes)
| Servicio AWS / Mensajería | Consumo Estimado por Tenant | USD / mes | S/ / mes |
| :--- | :--- | :---: | :---: |
| **Amazon Bedrock AgentCore Runtime & Gateway (MCP)** | `~2 400` invocaciones/mes ARM64 (facturación por segundo activo, pausa en espera I/O) | `$1,40` | `S/ 5,25` |
| **Amazon Bedrock Inferencia Híbrida (FinOps por rol)** | `90 %` modelo rápido/visión (`Nova Lite` / `Gemini Flash`) + `10 %` `Claude Sonnet` Deep Agent + *Prompt Caching* (`-28 %`) | `$4,20` | `S/ 15,75` |
| **Amazon S3 Media (KMS) + SageMaker Calibración Batch** | `~1,8 GB/mes` en `s3://bucket/tenants/{tenant_id}/` + *lifecycle* Glacier + calibración Brier/ECE | `$0,60` | `S/ 2,25` |
| **Amazon Pinpoint / WhatsApp Business Cloud API** | `618` tickets digitales (`0 min`) + `~250` recordatorios (`24h / 72h`) | `$3,40` | `S/ 12,75` |
| **Total Variable por Tenant Activo** | — | **`$9,60`** | **`S/ 36,00`** |

---

## 3. Vista A — Retorno Financiero para el Cliente (Lavandería Tenant Piloto)

### 3.1 Beneficios Financieros Directos (Conservadores — Entran al ROI)
1. **Tiempo administrativo liberado:** Eliminar doble registro (cuaderno + Excel), automatizar avisos `0m / 24h / 72h` y acelerar búsqueda por QR libera **`7,0` min/orden** (`72,10` h/mes × `S/ 9,82/h` = **`S/ 708,02/mes` bruto**). En caso base se computa solo el **`50 %` de recuperación efectiva** (`S/ 354,01/mes`).
2. **Reducción de reprocesos (`16,67 % → 6,67 %`, `-10 pp`):** `61,8` reprocesos evitados/mes × `S/ 8,41` = **`S/ 519,74/mes`**.
3. **Compensaciones evitadas por descargo digital y QR:** Reducción de `75 %` sobre `S/ 80/mes` de pérdida histórica = **`S/ 60,00/mes`**.
4. **Retiro de talonarios físicos y plumones textiles:** **`S/ 55,00/mes`**.
- **Beneficio financiero directo (Base 50 %):** **`S/ 988,75 / mes`** (`S/ 11 865,00 / año`).

### 3.2 TCO a 3 Años del Tenant Piloto
- **Inversión Inicial (`Año 0`):** **`S/ 1 500,00`** (impresora térmica QR `S/ 650` + capacitación y gestión del cambio `S/ 550` + limpieza/carga de tarifario `S/ 300`).
- **OPEX Mensual:** Suscripción AquaClean Plan Pro (`S/ 259,00`) + rollos térmicos QR (`S/ 45,00`) + supervisión HITL propietaria (`S/ 36,00`) = **`S/ 340,00 / mes`** (`S/ 4 080,00 / año`).
- **TCO Total 3 Años (Tenant):** **`S/ 13 740,00`**.

### 3.3 Resultados y Sensibilidad — Cliente Tenant (`i = 12 %`)

| Escenario (Factor Recuperación Efectiva) | Beneficio Mensual | Flujo Neto Anual | TCO 3 Años | **ROI (3 años)** | **Retorno (Payback)** | **VAN (`12 %`)** | **TIR** |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Conservador (`30 %` tiempo · `70 %` calidad)** | `S/ 673,22` | `S/ 3 998,68` | `S/ 13 740,00` | **`76,4 %`** | **`4,5 meses`** | **`S/ 8 104,15`** | `260,9 %` |
| **Base (`50 %` tiempo · `100 %` calidad)** | **`S/ 988,75`** | **`S/ 7 784,99`** | **`S/ 13 740,00`** | **`159,1 %`** | **`2,3 meses`** | **`S/ 17 198,23`** | **`516,8 %`** |
| **Optimista (`65 %` tiempo · `115 %` calidad)** | `S/ 1 181,91` | `S/ 10 102,96` | `S/ 13 740,00` | **`209,7 %`** | **`1,8 meses`** | **`S/ 22 765,60`** | `672,1 %` |

---

## 4. Vista B — Modelo Económico del Proveedor SaaS en AWS (AquaClean Automa)

### 4.1 Estructura TCO (3 Capas + 4 Costos Ocultos S13)
- **CAPEX Implementación (`Año 0`, Capa 2 + Costos Ocultos):** **`S/ 20 000,00`** (ingeniería plataforma/agentes `S/ 14 000`, seguridad RLS/IAM/IaC/pruebas `S/ 3 500`, adquisición/anonimización de datos y manuales de gestión del cambio `S/ 2 500`).
- **Costo Fijo Mensual (Capa 1 AWS + Capa 3 Operación Continua):** `S/ 532,50` (AWS fijo) + `S/ 675,00` (`15 h/mes × S/ 45/h` soporte, prompts y FinOps) = **`S/ 1 207,50 / mes`** (`S/ 14 490,00 / año`).
- **Economía Unitaria:** Precio Plan Pro `S/ 259,00/mes` − Costo variable AWS/WA `S/ 36,00/mes` = **Margen de contribución `S/ 223,00/mes` (`86,1 %`)**.
- **Punto de equilibrio operativo:** `S/ 1 207,50 / S/ 223,00 = 5,41` ⇒ **`6 lavanderías activas`**.

### 4.2 Proyección a 3 Años y Sensibilidad — Operador SaaS AWS (`i = 12 %`)

| Escenario (Tenants promedio A1 → A2 → A3) | Ingresos 3 Años | TCO 3 Años | Peso Cloud en TCO | Flujos Netos (A1 / A2 / A3) | **ROI (3 años)** | **Payback** | **VAN (`12 %`)** | **TIR** |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **Conservador (`8 → 12 → 16`)** | `S/ 111 888,00` | `S/ 79 022,00` | `43,9 %` | `S/ 6 918` · `S/ 17 622` · `S/ 28 326` | **`41,6 %`** | `20,9 meses` | **`S/ 20 386,82`** | `52,9 %` |
| **Base (`10 → 18 → 28`)** | **`S/ 174 048,00`** | **`S/ 87 662,00`** | **`49,5 %`** | `S/ 12 270` · `S/ 33 678` · `S/ 60 438` | **`98,5 %`** | **`14,8 meses`** | **`S/ 60 821,83`** | **`110,0 %`** |
| **Optimista (`14 → 26 → 40`)** | `S/ 248 640,00` | `S/ 98 030,00` | `54,8 %` | `S/ 22 974` · `S/ 55 086` · `S/ 92 550` | **`153,6 %`** | **`10,4 meses`** | **`S/ 110 301,98`** | `175,7 %` |

---

## 5. Las 5 Palancas FinOps Aplicadas en AWS y Beneficios Estratégicos

| Palanca FinOps (S13) | Implementación AWS / AquaClean | Impacto |
| :--- | :--- | :---: |
| **1. Un modelo por rol** | `Nova Lite / Gemini Flash` para ruteo/triaje/chat (`90 %`); `Claude Sonnet` solo en Deep Agent (`10 %`). | `-22 %` a `-55 %` tokens |
| **2. Caché de prompt** | Reutilización de bloques YAML `v1.1` del sistema y políticas de tenant en Amazon Bedrock. | `-28 %` tokens entrada |
| **3. Procesamiento por lotes** | Recordatorios `24h/72h/30d`, SLA `80 %` y calibración SageMaker en horarios batch (cero LLM en timers). | `-18 %` costo cómputo |
| **4. Aurora Serverless v2 + Graviton** | Auto-pausa a `0 ACU` en madrugadas (`8 h`), contenedores `linux/arm64` (`-20 %`) y VPC Endpoints sin NAT ocioso. | `-30 %` costo infra |
| **5. Etiquetado por `tenant_id`** | Tags AWS + métricas CloudWatch/Prometheus `tenant_id` para atribución exacta de costo y alertas de cuota. | Protección de margen |

**Beneficios estratégicos (fuera del cálculo de ROI):** Reducción de ciclo máximo (`166,50 h → < 48 h`), menor saturación de anaquel, retención de clientes vía chat 24/7 y analítica operativa por sucursal.
