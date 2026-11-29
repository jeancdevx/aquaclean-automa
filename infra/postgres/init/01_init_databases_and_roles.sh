#!/bin/bash
set -euo pipefail

# Crea la BD interna para n8n y el rol no-superusuario aquaclean_app (NOBYPASSRLS)
# Nota crítica PostgreSQL: un superusuario ignora RLS incluso con FORCE ROW LEVEL SECURITY.
# Por ello todos los servicios (NestJS, Python, FastMCP, n8n E2) deben operar con aquaclean_app.

APP_USER="${POSTGRES_APP_USER:-aquaclean_app}"
APP_PASS="${POSTGRES_APP_PASS:-aquaclean_app_dev}"
N8N_DB="${N8N_DB_NAME:-n8n}"

psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
  DO \$\$
  BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${APP_USER}') THEN
      CREATE ROLE ${APP_USER} LOGIN PASSWORD '${APP_PASS}' NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
    END IF;
  END
  \$\$;

  GRANT CONNECT ON DATABASE ${POSTGRES_DB} TO ${APP_USER};
  GRANT USAGE ON SCHEMA public TO ${APP_USER};
EOSQL

# Crear BD dedicada para metadatos internos de n8n
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "postgres" <<-EOSQL
  SELECT 'CREATE DATABASE ${N8N_DB}'
  WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${N8N_DB}')\gexec
EOSQL
