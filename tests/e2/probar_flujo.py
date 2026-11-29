#!/usr/bin/env python3
"""
Banco de Pruebas Oficial E2 (P1 a P6) — AquaClean Automa (Proceso P1: Lavandería al Detalle)
Sin dependencias externas (solo stdlib Python 3).
Uso:
  python3 tests/e2/probar_flujo.py --base-url http://localhost:5678
"""

import argparse
import json
import sys
import urllib.error
import urllib.request
from datetime import date


def post_json(url: str, payload: dict):
    data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        url, data=data, headers={"Content-Type": "application/json"}, method="POST"
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="replace")
        try:
            return e.code, json.loads(body)
        except Exception:
            return e.code, {"raw": body}


def get_json(url: str):
    req = urllib.request.Request(url, method="GET")
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.status, json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, {"raw": e.read().decode("utf-8", errors="replace")}


def valid_order(
    tenant="TEN-LAVA01", cliente="+51949000118", prendas=6, peso=3.5, modalidad="normal"
):
    return {
        "tenant_id": tenant,
        "sucursal_id": "SUC-01",
        "cliente_ref": cliente,
        "cliente_nombre": "Cliente Anonimizado E2",
        "fecha_recepcion": date.today().isoformat(),
        "modalidad": modalidad,
        "tipo_cobro": "mixto",
        "cantidad_prendas": prendas,
        "peso_kg": peso,
        "detalle_servicios": [
            {"servicio_codigo": "LAV_KG", "cantidad": peso, "unidad": "kg"},
            {"servicio_codigo": "PLAN_CAM", "cantidad": 2, "unidad": "und"},
        ],
        "tiene_riesgo_mancha": False,
        "descargo_aceptado": False,
        "anticipo_monto": 10.00,
        "canal_ingreso": "mostrador",
        "observaciones": "Prueba automatizada E2",
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://localhost:5678", help="URL base de n8n")
    args = ap.parse_args()

    url_orden = f"{args.base_url.rstrip('/')}/webhook/v1/ordenes-detalle"
    url_dlq = f"{args.base_url.rstrip('/')}/webhook/v1/dlq"
    resultados = []

    # P1 · Validación de contrato (5 solicitudes mal formadas -> todas 400)
    malos = [
        {**valid_order(), "tenant_id": "INVALIDO"},
        {**valid_order(), "cantidad_prendas": 0},
        {**valid_order(), "tiene_riesgo_mancha": True, "descargo_aceptado": False},
        {**valid_order(), "modalidad": "ultra_rapido"},
        {**valid_order(), "detalle_servicios": []},
    ]
    p1_codes = [post_json(url_orden, m)[0] for m in malos]
    p1_ok = all(c == 400 for c in p1_codes)
    resultados.append(("P1 · Validación (5 casos 400)", p1_ok, f"codes={p1_codes}"))

    # P2 · Idempotencia (doble envío idéntico -> 201 y luego 200 con mismo numero_orden)
    orden_p2 = valid_order(cliente="+51949000201", prendas=7, peso=4.2)
    c1, b1 = post_json(url_orden, orden_p2)
    c2, b2 = post_json(url_orden, orden_p2)
    n1 = (b1.get("orden") or {}).get("numero_orden")
    n2 = (b2.get("orden") or {}).get("numero_orden")
    p2_ok = (
        c1 in (200, 201)
        and c2 == 200
        and n1 is not None
        and n1 == n2
        and b2.get("idempotente") is True
    )
    resultados.append(("P2 · Idempotencia (doble envío)", p2_ok, f"1.º={c1}({n1}), 2.º={c2}({n2})"))

    # P3 · Cola de fallidos DLQ (6 campos mínimos + carga original completa)
    dlq_code, dlq_body = get_json(f"{url_dlq}?tenant_id=TEN-LAVA01")
    items = dlq_body.get("items", [])
    req_fields = {
        "momento",
        "flujo_ejecucion",
        "nodo",
        "clase",
        "motivo",
        "carga_original",
        "intentos",
    }
    p3_ok = dlq_code == 200 and len(items) >= 1 and req_fields.issubset(set(items[0].keys()))
    resultados.append(
        ("P3 · Cola de fallidos DLQ (6 campos)", p3_ok, f"http={dlq_code}, entries={len(items)}")
    )

    # P4 · Códigos de respuesta por clase (válida nueva=201, duplicada=200, inválida=400,
    # servicio DMN inexistente=400)
    bad_dmn = {
        **valid_order(cliente="+51949000204"),
        "detalle_servicios": [{"servicio_codigo": "NO_EXISTE", "cantidad": 1, "unidad": "und"}],
    }
    c_dmn, _ = post_json(url_orden, bad_dmn)
    p4_ok = p1_ok and p2_ok and c_dmn == 400
    resultados.append(("P4 · Códigos HTTP por clase", p4_ok, f"dmn_invalido={c_dmn}"))

    # P5 · Lote múltiple (3 órdenes distintas -> exactamente 3 números de orden distintos)
    lote_nums = []
    for idx in range(3):
        c_l, b_l = post_json(
            url_orden, valid_order(cliente=f"+5194900030{idx}", prendas=3 + idx, peso=2.0 + idx)
        )
        if c_l in (200, 201):
            lote_nums.append((b_l.get("orden") or {}).get("numero_orden"))
    p5_ok = len(set(lote_nums)) == 3
    resultados.append(("P5 · Lote múltiple (3 órdenes)", p5_ok, f"ordenes={lote_nums}"))

    # P6 · Aislamiento multitenant (mismo pedido en TEN-LAVA01 y TEN-LAVA02 -> órdenes
    # separadas con tarifas distintas)
    c_t1, b_t1 = post_json(
        url_orden, valid_order(tenant="TEN-LAVA01", cliente="+51949000601", prendas=5, peso=3.0)
    )
    c_t2, b_t2 = post_json(
        url_orden, valid_order(tenant="TEN-LAVA02", cliente="+51949000601", prendas=5, peso=3.0)
    )
    tot1 = (b_t1.get("orden") or {}).get("total_monto")
    tot2 = (b_t2.get("orden") or {}).get("total_monto")
    p6_ok = c_t1 in (200, 201) and c_t2 in (200, 201) and tot1 != tot2
    resultados.append(
        (
            "P6 · Aislamiento multitenant (tarifas)",
            p6_ok,
            f"TEN-LAVA01=S/{tot1}, TEN-LAVA02=S/{tot2}",
        )
    )

    print("\n=== RESULTADOS BANCO DE PRUEBAS E2 (P1–P6) ===")
    passed = 0
    for name, ok, detail in resultados:
        status = "PASS" if ok else "FAIL"
        if ok:
            passed += 1
        print(f"[{status}] {name} -> {detail}")
    print(f"\nResumen: {passed} de {len(resultados)} pruebas superadas.")
    sys.exit(0 if passed == len(resultados) else 1)


if __name__ == "__main__":
    main()
