#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f .env ]]; then
  echo "Falta .env en la raíz del proyecto." >&2
  exit 1
fi

set -a
source .env
set +a

echo "[1/5] Levantando stack completo (base + apps + observabilidad)..."
docker compose --profile apps --profile obs up -d --build

echo "[2/5] Esperando servicios saludables (Postgres, Redis, n8n)..."
for svc in aquaclean-postgres aquaclean-redis aquaclean-n8n; do
  for _ in $(seq 1 40); do
    status="$(docker inspect -f '{{.State.Health.Status}}' "$svc" 2>/dev/null || echo starting)"
    if [[ "$status" == "healthy" ]]; then
      echo "  ✓ $svc healthy"
      break
    fi
    sleep 2
  done
done

echo "[3/5] Importando flujos E2 en n8n..."
docker exec aquaclean-n8n n8n import:workflow --input=/files/workflows/flujo-e2-registrar-orden-detalle.json || true
docker exec aquaclean-n8n n8n import:workflow --input=/files/workflows/flujo-e2-consultar-dlq.json || true

echo "[4/5] Ejecutando suite de aislamiento físico RLS + pgvector + DLQ..."
python3 tests/e2/test_rls_isolation.py

echo "[5/5] Verificando endpoints HTTP de aplicaciones y observabilidad..."
for url in \
  "http://localhost:${CORE_API_PORT:-3000}/api/v1/health" \
  "http://localhost:${AGENT_RUNTIME_PORT:-8000}/health" \
  "http://localhost:${WEB_PORTAL_PORT:-4321}/" \
  "http://localhost:${N8N_PORT:-5678}/healthz" \
  "http://localhost:${GRAFANA_PORT:-3001}/api/health"; do
  code="$(curl -s -o /dev/null -w '%{http_code}' "$url" || echo 000)"
  echo "  $url -> HTTP $code"
done

echo ""
echo "Listo. Si aún no creaste la credencial 'PostgreSQL AquaClean App' en n8n (http://localhost:${N8N_PORT:-5678}),"
echo "vincúlala con usuario '${POSTGRES_APP_USER}' y activa ambos flujos, luego ejecuta:"
echo "  python3 tests/e2/probar_flujo.py --base-url http://localhost:${N8N_PORT:-5678}"
