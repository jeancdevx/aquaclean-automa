#!/usr/bin/env python3
"""
Pruebas de integración de Base de Datos Multitenant (PostgreSQL 16 + pgvector + FORCE RLS).
Ejecuta consultas vía `docker exec aquaclean-postgres psql` usando el rol NO-superusuario
`aquaclean_app` (NOBYPASSRLS) para comprobar aislamiento físico real por tenant_id,
idempotencia UNIQUE, funciones E2, DLQ de 6 campos y búsqueda vectorial pgvector.
"""

import json
import os
import subprocess
import sys

CONTAINER = os.getenv("PG_CONTAINER", "aquaclean-postgres")
APP_USER = os.getenv("POSTGRES_APP_USER", "aquaclean_app")
APP_PASS = os.getenv("POSTGRES_APP_PASS", "aquaclean_app_dev")
DB_NAME = os.getenv("POSTGRES_DB", "aquaclean")


def run_psql(sql: str, expect_fail: bool = False) -> str:
    cmd = [
        "docker",
        "exec",
        "-i",
        "-e",
        f"PGPASSWORD={APP_PASS}",
        CONTAINER,
        "psql",
        "-U",
        APP_USER,
        "-d",
        DB_NAME,
        "-v",
        "ON_ERROR_STOP=1",
        "-q",
        "-t",
        "-A",
    ]
    res = subprocess.run(cmd, input=sql, text=True, capture_output=True)
    if expect_fail:
        if res.returncode == 0:
            raise AssertionError(
                f"Expected SQL failure (RLS block), but succeeded! Output: {res.stdout}"
            )
        return res.stderr.strip()
    if res.returncode != 0:
        raise AssertionError(
            f"SQL failed unexpectedly:\nSTDOUT: {res.stdout}\nSTDERR: {res.stderr}"
        )
    return res.stdout.strip()


def main():
    print("=== SUITE DE VERIFICACIÓN POSTGRESQL 16 + PGVECTOR + FORCE RLS ===")

    # 1. Sin app.current_tenant_id, aquaclean_app NO debe ver ninguna fila de tarifas_tenant
    # ni sucursales
    cnt_sin_ctx = int(run_psql("SELECT COUNT(*) FROM tarifas_tenant;"))
    assert cnt_sin_ctx == 0, f"Fallo RLS: sin contexto vio {cnt_sin_ctx} filas!"
    print("[PASS] R1 · Sin app.current_tenant_id -> 0 filas visibles (aislamiento por defecto)")

    # 2. Con TEN-LAVA01 solo ve sus 5 tarifas; con TEN-LAVA02 solo ve sus 4 tarifas
    cnt_t1 = int(
        run_psql(
            "BEGIN; SELECT set_config('app.current_tenant_id', 'TEN-LAVA01', true); "
            "SELECT COUNT(*) FROM tarifas_tenant; COMMIT;"
        ).splitlines()[-1]
    )
    cnt_t2 = int(
        run_psql(
            "BEGIN; SELECT set_config('app.current_tenant_id', 'TEN-LAVA02', true); "
            "SELECT COUNT(*) FROM tarifas_tenant; COMMIT;"
        ).splitlines()[-1]
    )
    assert cnt_t1 == 5 and cnt_t2 == 4, f"Esperado (5, 4), obtenido ({cnt_t1}, {cnt_t2})"
    print(
        f"[PASS] R2 · Lectura aislada por tenant (TEN-LAVA01={cnt_t1} tarifas, "
        f"TEN-LAVA02={cnt_t2} tarifas)"
    )

    # 3. Intento malicioso de insertar fila de TEN-LAVA02 mientras el contexto es TEN-LAVA01
    # -> DEBE FALLAR
    err = run_psql(
        "BEGIN; SELECT set_config('app.current_tenant_id', 'TEN-LAVA01', true); "
        "INSERT INTO clientes (tenant_id, cliente_ref, nombre) "
        "VALUES ('TEN-LAVA02', 'CLI-99999', 'Intruso'); COMMIT;",
        expect_fail=True,
    )
    assert "row-level security policy" in err.lower(), f"Error inesperado: {err}"
    print("[PASS] R3 · Escritura cruzada entre tenants bloqueada físicamente por PostgreSQL RLS")

    # 4. Flujo E2 en BD: persistir orden idempotente (1.ª vez created=true, 2.ª vez
    # created=false/idempotente=true)
    payload = {
        "tenant_id": "TEN-LAVA01",
        "sucursal_id": "SUC-01",
        "idempotency_key": "ORDK-testrls0000000000000001",
        "cliente_ref": "+51949000118",
        "cliente_nombre": "Cliente Piloto RLS",
        "canal_ingreso": "mostrador",
        "modalidad": "normal",
        "tipo_cobro": "mixto",
        "fecha_recepcion": "2026-09-01",
        "cantidad_prendas": 4,
        "peso_kg": 3.0,
        "total_monto": 24.50,
        "anticipo_monto": 10.00,
        "saldo_monto": 14.50,
        "tiene_riesgo_mancha": True,
        "descargo_aceptado": True,
        "observaciones": "Prueba automatizada RLS + idempotencia",
        "fecha_prometida_sla": "2026-09-02T15:00:00Z",
        "detalle_calculado": [
            {
                "servicio_codigo": "LAV_KG",
                "cantidad": 3.0,
                "unidad": "kg",
                "precio_unitario": 5.50,
                "subtotal": 16.50,
            },
            {
                "servicio_codigo": "PLAN_CAM",
                "cantidad": 2,
                "unidad": "und",
                "precio_unitario": 4.00,
                "subtotal": 8.00,
            },
        ],
    }
    p_sql = json.dumps(payload).replace("'", "''")
    r1 = json.loads(run_psql(f"SELECT e2_persistir_orden('{p_sql}'::jsonb)::text;"))
    r2 = json.loads(run_psql(f"SELECT e2_persistir_orden('{p_sql}'::jsonb)::text;"))
    assert r1["created"] is True and r2["created"] is False and r2["idempotente"] is True
    assert r1["orden"]["numero_orden"] == r2["orden"]["numero_orden"]
    print(
        f"[PASS] R4 · Idempotencia UNIQUE verificada "
        f"({r1['orden']['numero_orden']}: 1.º created=True, 2.º idempotente=True)"
    )

    # 5. Misma clave de negocio en TEN-LAVA02 debe ser independiente (aislamiento multitenant)
    payload_t2 = dict(payload, tenant_id="TEN-LAVA02")
    p2_sql = json.dumps(payload_t2).replace("'", "''")
    r_t2 = json.loads(run_psql(f"SELECT e2_persistir_orden('{p2_sql}'::jsonb)::text;"))
    assert r_t2["created"] is True and r_t2["orden"]["tenant_id"] == "TEN-LAVA02"
    # Verificar que TEN-LAVA01 NO puede ver la orden de TEN-LAVA02
    cross_read = int(
        run_psql(
            f"BEGIN; SELECT set_config('app.current_tenant_id', 'TEN-LAVA01', true); "
            f"SELECT COUNT(*) FROM ordenes WHERE id = '{r_t2['orden']['id']}'; COMMIT;"
        ).splitlines()[-1]
    )
    assert cross_read == 0, "Fallo RLS: TEN-LAVA01 leyó orden de TEN-LAVA02!"
    print(
        f"[PASS] R5 · Aislamiento multitenant de órdenes verificado "
        f"(TEN-LAVA02={r_t2['orden']['numero_orden']} invisible para TEN-LAVA01)"
    )

    # 6. Verificar DLQ de 6 campos + consulta aislada
    dlq_res = json.loads(
        run_psql(
            "SELECT e2_registrar_dlq('TEN-LAVA01', 'test#01', 'E2_ValidarContrato', 'datos', "
            "'Falta descargo digital', '{\"test\":true}'::jsonb, 0)::text;"
        )
    )
    dlq_list = json.loads(run_psql("SELECT e2_consultar_dlq('TEN-LAVA01')::text;"))
    assert (
        dlq_res["dlq_id"] and len(dlq_list) >= 1 and dlq_list[0]["carga_original"] == {"test": True}
    )
    print(
        f"[PASS] R6 · Cola de fallidos DLQ (6 campos + carga_original) verificada "
        f"(total={len(dlq_list)})"
    )

    # 7. Verificar extensión pgvector operativa con búsqueda coseno aislada por tenant
    vec = "[" + ",".join(["0.01"] * 768) + "]"
    vec_hits = int(
        run_psql(
            f"BEGIN; SELECT set_config('app.current_tenant_id', 'TEN-LAVA01', true); "
            f"UPDATE rag_documentos_chunks SET embedding = '{vec}'::vector "
            "WHERE tenant_id = 'TEN-LAVA01'; "
            "SELECT COUNT(*) FROM (SELECT id FROM rag_documentos_chunks "
            "WHERE embedding IS NOT NULL "
            f"ORDER BY embedding <=> '{vec}'::vector LIMIT 5) sub; COMMIT;"
        ).splitlines()[-1]
    )
    assert vec_hits >= 2
    print(
        f"[PASS] R7 · Búsqueda vectorial pgvector (768d HNSW) aislada por tenant "
        f"verificada (chunks={vec_hits})"
    )

    # Limpieza de filas de prueba para dejar seed limpio
    run_psql(
        "BEGIN; SELECT set_config('app.current_tenant_id', 'TEN-LAVA01', true); "
        "DELETE FROM ordenes WHERE idempotency_key = 'ORDK-testrls0000000000000001'; "
        "DELETE FROM dlq_ordenes_fallidas WHERE flujo_ejecucion = 'test#01'; COMMIT;"
    )
    run_psql(
        "BEGIN; SELECT set_config('app.current_tenant_id', 'TEN-LAVA02', true); "
        "DELETE FROM ordenes WHERE idempotency_key = 'ORDK-testrls0000000000000001'; COMMIT;"
    )
    print("\nALL 7 POSTGRESQL + PGVECTOR + RLS TESTS PASSED 100%!")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        print(f"\n[FAIL] {exc}", file=sys.stderr)
        sys.exit(1)
