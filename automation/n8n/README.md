# Flujos Deterministas n8n — Entregable E2 (Sin credenciales embebidas)

Estos archivos JSON están versionados **sin ninguna credencial ni secreto** (Ítem 13 de [`Instrumentos_Laboratorio_02.md`](file:///home/jeancdevx/dev/aquaclean-automa/docs/Instrumentos_Laboratorio_02.md)).

## Puesta en marcha local
1. Copiar `.env.example` a `.env` y levantar los servicios:
   ```bash
   cp .env.example .env
   docker compose --profile obs up -d
   ```
2. Abrir n8n en `http://localhost:5678` y crear la cuenta local de administración.
3. Crear **una sola credencial** en *Credentials → Postgres*:
   - **Name:** `PostgreSQL AquaClean App`
   - **Host:** `postgres-pgvector` · **Port:** `5432` · **Database:** `aquaclean`
   - **User:** `aquaclean_app` *(rol no-superusuario con `NOBYPASSRLS`)* · **Password:** el valor de `POSTGRES_APP_PASS` en `.env`.
4. Importar los 2 flujos desde `automation/n8n/`:
   - `flujo-e2-registrar-orden-detalle.json`
   - `flujo-e2-consultar-dlq.json`
5. Vincular los nodos Postgres de ambos flujos a la credencial `PostgreSQL AquaClean App` y **activar** ambos workflows (`Active = ON`).
6. Ejecutar el banco de pruebas `P1–P6`:
   ```bash
   python3 tests/e2/probar_flujo.py --base-url http://localhost:5678
   ```
