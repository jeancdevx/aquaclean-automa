# Guion de Video Demo — AquaClean Automa (Entregable Final)

- **Duración objetivo:** `7 minutos` (rango ideal `6–8 min`, ritmo ágil, sin tiempos muertos)
- **Resolución recomendada:** `1920×1080` (1080p, 30 fps) · Navegador con zoom `100%` y audio claro sin ruido de fondo
- **URL del video publicado (completar al subir):**
  > 🔗 **Enlace del video de la aplicación:** `[PENDIENTE: pegar aquí enlace de YouTube (No listado) / Google Drive público tras grabar]`

---

## 1. Preparación Previa a la Grabación (Checklist 2 min)

1. Confirmar que el stack completo está levantado y saludable:
   ```bash
   docker compose --profile obs --profile apps ps
   ```
2. Abrir estas pestañas ordenadas en el navegador:
   - Pestaña 1: `http://localhost:4321/` (Landing SaaS)
   - Pestaña 2: `http://localhost:4321/login` (Inicio de sesión real)
   - Pestaña 3: `http://localhost:5678` (n8n — flujos E2 activos y ejecuciones)
   - Pestaña 4: `http://localhost:3001` (Grafana / métricas Prometheus)
3. Tener en el escritorio una carpeta con 2–3 fotos de prendas de prueba (ej. una camisa blanca con mancha y un abrigo/saco delicado) para demostrar la carga múltiple en `/pos`.
4. Verificar que el tenant inicial sea **Lavandería El Sol (`TEN-LAVA01`)**.

---

## 2. Escaleta Escena por Escena (7 Minutos)

| Tiempo | Escena | Pantalla / Ruta | Acción en Vivo | Mensaje Clave (Narración) |
| :---: | :--- | :--- | :--- | :--- |
| `0:00 – 0:45` | **1. Problema y Propuesta SaaS** | `http://localhost:4321/` | Recorrer Hero, slider de inspección textil y recorrido interactivo de etapas. | *"En nuestro diagnóstico de campo (Lab 01) en una lavandería de 618 órdenes/mes, la eficiencia del ciclo era 1,61% y el reproceso 16,67%. AquaClean Automa resuelve el proceso P1 con determinismo E2 + multiagentes IA + aislamiento multitenant."* |
| `0:45 – 1:25` | **2. Acceso Real JWT y Multitenancy** | `http://localhost:4321/login` | Iniciar sesión con credenciales reales (`sofia@elsol.pe` o `martin@elsol.pe`) o mostrar selector rápido de cuentas piloto. | *"La autenticación emite un JWT firmado con `tenant_id` y `role`. Toda transacción SQL ejecuta `SET LOCAL app.current_tenant_id` bajo `FORCE ROW LEVEL SECURITY` en PostgreSQL 16 con rol `NOBYPASSRLS`."* |
| `1:25 – 2:45` | **3. POS Mostrador + Triaje Multimodal + Flujo E2** | `http://localhost:4321/pos` | Subir **2 fotos de prendas** a la vez → ver detección automática de tipo de prenda/fibra y confianza (`Gemini 2.5 Flash`) → marcar riesgo de mancha → aceptar descargo digital → registrar orden. | *"El agente analiza varias prendas en lote, detecta tela y riesgo, y propone la tarifa DMN. Al guardar, dispara el flujo determinista E2 en n8n con clave de idempotencia SHA-256 sin timestamps: si se reenvía por doble clic, devuelve 200 sin duplicar."* |
| `2:45 – 3:35` | **4. Planta QR y Control de Calidad** | `http://localhost:4321/planta` | Cambiar cuenta a `Planta`, seleccionar la orden creada, avanzar etiquetas por `Recepción → Pretratamiento → Lavado → QC Gate → Listo en anaquel`. | *"Cada prenda lleva su código QR. Al pasar a `Listo en anaquel`, se dispara el aviso automático de 0 minutos y los recordatorios escalonados 24h / 72h / 30d en n8n, atacando la espera que llevaba el ciclo máximo a 166,5 horas."* |
| `3:35 – 4:45` | **5. Chat Multimodal Cliente + Confirmación en 2 Pasos** | `http://localhost:4321/chat` | Cambiar cuenta a `Cliente`: (1) Preguntar *"¿Ya está listo mi pedido ORD-26-0936 y cuánto falta pagar?"*; (2) Pedir *"Quiero cambiar la entrega de mi pedido ORD-26-0936 para el sábado a las 11:00"*; (3) Aprobar tarjeta de confirmación; (4) Volver a consultar el estado y mostrar la nueva hora persistida; (5) Intentar consultar una orden de otro cliente/lavandería y ver el bloqueo de privacidad. | *"El cliente solo ve sus propias órdenes (anti-BOLA). Las acciones que modifican una orden exigen confirmación explícita con testigo de un solo uso consumido en el servidor."* |
| `4:45 – 5:55` | **6. Deep Agent de Incidencias + HITL + DLQ** | `http://localhost:4321/admin` | Cambiar a `Admin`: mostrar una incidencia investigada por el Deep Agent (Subagente Investigador → `hallazgos.md` + Subagente Crítico → `dictamen.md`), pausada con `interrupt_before` en `PostgresSaver`. Aprobar la compensación HITL y mostrar la cola de fallidos DLQ aislada por tenant. | *"Las incidencias críticas usan un Deep Agent con freno duro `MAX_ITER=3` y pausa obligatoria `interrupt_before`: ninguna compensación económica se aplica sin aprobación humana."* |
| `5:55 – 6:35` | **7. Orquestación n8n y Observabilidad** | `http://localhost:5678` y `http://localhost:3001` | Mostrar los 3 flujos activos en n8n (`registrar-orden-detalle`, `consultar-dlq`, `notificaciones-sla`) con ejecuciones recientes + métricas en Grafana/Prometheus (`core-api` y `agent-runtime` UP). | *"Cero credenciales hardcodeadas en JSONs; trazas, latencia y consumo de tokens por tenant visibles en tiempo real para control FinOps."* |
| `6:35 – 7:00` | **8. Cierre Financiero (ROI / TCO / VAN)** | Diapositiva resumen o `docs/sdd/03_Caso_de_Negocio_ROI_TCO_VAN.md` | Mostrar tabla resumen: Tenant Piloto (**Payback 2,3 meses, ROI 166%, VAN S/ 17 486**) y Operador SaaS (**equilibrio en 6 lavanderías, VAN S/ 61 126**). | *"Con supuestos conservadores y sin despedir personal, el proyecto se paga en menos de un trimestre para cada lavandería y escala de forma rentable como SaaS multitenant."* |

---

## 3. Verificación Post-Grabación Antes de Entregar
- [ ] El audio se escucha nítido y sin ecos.
- [ ] Ninguna pantalla expuso el archivo `.env` ni claves reales de Gemini/Cloudflare.
- [ ] Se muestran explícitamente: Login JWT, POS multi-prenda, Planta QR, Chat con reprogramación persistida, Deep Agent con HITL, n8n con los 3 flujos activos y el resumen ROI/TCO/VAN.
- [ ] El enlace del video está pegado en la cabecera de este documento y configurado como **público o no listado** para el docente.
