-- Las funciones usan SECURITY INVOKER para que PostgreSQL haga cumplir RLS bajo aquaclean_app.

CREATE OR REPLACE FUNCTION e2_consultar_contexto(
  p_tenant_id VARCHAR,
  p_sucursal_id VARCHAR,
  p_idempotency_key VARCHAR
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_tenant RECORD;
  v_sucursal_ok BOOLEAN := FALSE;
  v_orden_existente JSONB := NULL;
  v_tarifas JSONB := '[]'::jsonb;
BEGIN
  PERFORM set_config('app.current_tenant_id', p_tenant_id, true);

  SELECT tenant_id, nombre_comercial, activo, config_sla_recordatorios
  INTO v_tenant
  FROM tenants
  WHERE tenant_id = p_tenant_id;

  IF NOT FOUND OR NOT v_tenant.activo THEN
    RETURN jsonb_build_object(
      'tenant_activo', FALSE,
      'sucursal_valida', FALSE,
      'duplicada', FALSE
    );
  END IF;

  SELECT EXISTS(
    SELECT 1 FROM sucursales
    WHERE tenant_id = p_tenant_id AND sucursal_id = p_sucursal_id AND activo = TRUE
  ) INTO v_sucursal_ok;

  SELECT jsonb_build_object(
    'id', id,
    'numero_orden', numero_orden,
    'tenant_id', tenant_id,
    'estado', estado,
    'total_monto', total_monto,
    'anticipo_monto', anticipo_monto,
    'saldo_monto', saldo_monto,
    'fecha_prometida_sla', fecha_prometida_sla
  )
  INTO v_orden_existente
  FROM ordenes
  WHERE tenant_id = p_tenant_id AND idempotency_key = p_idempotency_key;

  SELECT COALESCE(
    jsonb_agg(jsonb_build_object(
      'servicio_codigo', servicio_codigo,
      'unidad', unidad,
      'precio_unitario', precio_unitario,
      'recargo_expres_pct', recargo_expres_pct
    )),
    '[]'::jsonb
  )
  INTO v_tarifas
  FROM tarifas_tenant
  WHERE tenant_id = p_tenant_id AND activo = TRUE;

  RETURN jsonb_build_object(
    'tenant_activo', TRUE,
    'nombre_comercial', v_tenant.nombre_comercial,
    'sucursal_valida', v_sucursal_ok,
    'sla_config', v_tenant.config_sla_recordatorios,
    'duplicada', (v_orden_existente IS NOT NULL),
    'orden_existente', v_orden_existente,
    'tarifas', v_tarifas
  );
END;
$$;

CREATE OR REPLACE FUNCTION e2_persistir_orden(p_data JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_tenant_id VARCHAR := p_data->>'tenant_id';
  v_idemp_key VARCHAR := p_data->>'idempotency_key';
  v_cliente_id UUID;
  v_orden_id UUID;
  v_numero_orden VARCHAR;
  v_item JSONB;
  v_existente JSONB;
BEGIN
  PERFORM set_config('app.current_tenant_id', v_tenant_id, true);

  INSERT INTO clientes (tenant_id, cliente_ref, nombre, telefono)
  VALUES (
    v_tenant_id,
    p_data->>'cliente_ref',
    p_data->>'cliente_nombre',
    CASE WHEN (p_data->>'cliente_ref') LIKE '+%' THEN p_data->>'cliente_ref' ELSE NULL END
  )
  ON CONFLICT (tenant_id, cliente_ref)
  DO UPDATE SET nombre = EXCLUDED.nombre
  RETURNING id INTO v_cliente_id;

  v_numero_orden := next_numero_orden(v_tenant_id);

  BEGIN
    INSERT INTO ordenes (
      tenant_id, sucursal_id, numero_orden, idempotency_key,
      cliente_id, cliente_ref, cliente_nombre, canal_ingreso,
      modalidad, tipo_cobro, fecha_recepcion, cantidad_prendas, peso_kg,
      total_monto, anticipo_monto, saldo_monto,
      tiene_riesgo_mancha, descargo_aceptado, observaciones,
      estado, fecha_prometida_sla
    )
    VALUES (
      v_tenant_id,
      p_data->>'sucursal_id',
      v_numero_orden,
      v_idemp_key,
      v_cliente_id,
      p_data->>'cliente_ref',
      p_data->>'cliente_nombre',
      COALESCE(p_data->>'canal_ingreso', 'mostrador'),
      p_data->>'modalidad',
      p_data->>'tipo_cobro',
      (p_data->>'fecha_recepcion')::DATE,
      (p_data->>'cantidad_prendas')::INTEGER,
      COALESCE((p_data->>'peso_kg')::NUMERIC, 0),
      (p_data->>'total_monto')::NUMERIC,
      (p_data->>'anticipo_monto')::NUMERIC,
      (p_data->>'saldo_monto')::NUMERIC,
      COALESCE((p_data->>'tiene_riesgo_mancha')::BOOLEAN, FALSE),
      COALESCE((p_data->>'descargo_aceptado')::BOOLEAN, FALSE),
      COALESCE(p_data->>'observaciones', ''),
      'RECIBIDA',
      (p_data->>'fecha_prometida_sla')::TIMESTAMPTZ
    )
    RETURNING id INTO v_orden_id;
  EXCEPTION WHEN unique_violation THEN
    -- Resuelve condiciones de carrera concurrentes devolviendo la orden ya persistida.
    SELECT jsonb_build_object(
      'id', id,
      'numero_orden', numero_orden,
      'tenant_id', tenant_id,
      'estado', estado,
      'total_monto', total_monto,
      'anticipo_monto', anticipo_monto,
      'saldo_monto', saldo_monto,
      'fecha_prometida_sla', fecha_prometida_sla
    )
    INTO v_existente
    FROM ordenes
    WHERE tenant_id = v_tenant_id AND idempotency_key = v_idemp_key;

    RETURN jsonb_build_object('created', FALSE, 'idempotente', TRUE, 'orden', v_existente);
  END;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_data->'detalle_calculado') LOOP
    INSERT INTO orden_items (tenant_id, orden_id, servicio_codigo, cantidad, unidad, precio_unitario, subtotal)
    VALUES (
      v_tenant_id,
      v_orden_id,
      v_item->>'servicio_codigo',
      (v_item->>'cantidad')::NUMERIC,
      v_item->>'unidad',
      (v_item->>'precio_unitario')::NUMERIC,
      (v_item->>'subtotal')::NUMERIC
    );
  END LOOP;

  IF COALESCE((p_data->>'tiene_riesgo_mancha')::BOOLEAN, FALSE) THEN
    INSERT INTO descargos_digitales (tenant_id, orden_id, motivo_riesgo, aceptado, firmado_en)
    VALUES (
      v_tenant_id,
      v_orden_id,
      COALESCE(NULLIF(p_data->>'observaciones', ''), 'Riesgo de mancha difícil o tela delicada'),
      TRUE,
      NOW()
    );
  END IF;

  IF COALESCE((p_data->>'anticipo_monto')::NUMERIC, 0) > 0 THEN
    INSERT INTO pagos_comprobantes (tenant_id, orden_id, tipo_pago, metodo_pago, monto)
    VALUES (v_tenant_id, v_orden_id, 'ANTICIPO', 'EFECTIVO', (p_data->>'anticipo_monto')::NUMERIC);
  END IF;

  RETURN jsonb_build_object(
    'created', TRUE,
    'idempotente', FALSE,
    'orden', jsonb_build_object(
      'id', v_orden_id,
      'numero_orden', v_numero_orden,
      'tenant_id', v_tenant_id,
      'estado', 'RECIBIDA',
      'total_monto', (p_data->>'total_monto')::NUMERIC,
      'anticipo_monto', (p_data->>'anticipo_monto')::NUMERIC,
      'saldo_monto', (p_data->>'saldo_monto')::NUMERIC,
      'fecha_prometida_sla', p_data->>'fecha_prometida_sla'
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION e2_generar_etiquetas_qr(
  p_tenant_id VARCHAR,
  p_orden_id UUID,
  p_numero_orden VARCHAR,
  p_cantidad_prendas INTEGER
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  i INTEGER;
  v_qr VARCHAR;
  v_codes JSONB := '[]'::jsonb;
BEGIN
  PERFORM set_config('app.current_tenant_id', p_tenant_id, true);

  FOR i IN 1..LEAST(p_cantidad_prendas, 150) LOOP
    v_qr := p_tenant_id || '-' || p_numero_orden || '-P' || lpad(i::text, 3, '0');
    INSERT INTO prenda_etiquetas_qr (tenant_id, orden_id, codigo_qr, indice_prenda)
    VALUES (p_tenant_id, p_orden_id, v_qr, i)
    ON CONFLICT (codigo_qr) DO NOTHING;
    v_codes := v_codes || to_jsonb(v_qr);
  END LOOP;

  RETURN jsonb_build_object('total_etiquetas', jsonb_array_length(v_codes), 'qr_codes', v_codes);
END;
$$;

CREATE OR REPLACE FUNCTION e2_registrar_dlq(
  p_tenant_id VARCHAR,
  p_flujo_ejecucion VARCHAR,
  p_nodo VARCHAR,
  p_clase VARCHAR,
  p_motivo TEXT,
  p_carga_original JSONB,
  p_intentos INTEGER DEFAULT 0
) RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_tid VARCHAR := COALESCE(NULLIF(p_tenant_id, ''), 'UNKNOWN');
  v_id UUID;
BEGIN
  PERFORM set_config('app.current_tenant_id', v_tid, true);

  INSERT INTO dlq_ordenes_fallidas (
    tenant_id, flujo_ejecucion, nodo, clase, motivo, carga_original, intentos
  )
  VALUES (v_tid, p_flujo_ejecucion, p_nodo, p_clase, p_motivo, p_carga_original, p_intentos)
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('dlq_id', v_id, 'tenant_id', v_tid, 'clase', p_clase);
END;
$$;

CREATE OR REPLACE FUNCTION e2_consultar_dlq(p_tenant_id VARCHAR)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_rows JSONB;
BEGIN
  PERFORM set_config('app.current_tenant_id', p_tenant_id, true);

  SELECT COALESCE(jsonb_agg(row_to_json(d) ORDER BY d.momento DESC), '[]'::jsonb)
  INTO v_rows
  FROM (
    SELECT id, tenant_id, momento, flujo_ejecucion, nodo, clase, motivo, carga_original, intentos, reprocesado
    FROM dlq_ordenes_fallidas
    WHERE tenant_id = p_tenant_id
    ORDER BY momento DESC
    LIMIT 100
  ) d;

  RETURN v_rows;
END;
$$;

GRANT EXECUTE ON FUNCTION e2_consultar_contexto(VARCHAR, VARCHAR, VARCHAR) TO aquaclean_app;
GRANT EXECUTE ON FUNCTION e2_persistir_orden(JSONB) TO aquaclean_app;
GRANT EXECUTE ON FUNCTION e2_generar_etiquetas_qr(VARCHAR, UUID, VARCHAR, INTEGER) TO aquaclean_app;
GRANT EXECUTE ON FUNCTION e2_registrar_dlq(VARCHAR, VARCHAR, VARCHAR, VARCHAR, TEXT, JSONB, INTEGER) TO aquaclean_app;
GRANT EXECUTE ON FUNCTION e2_consultar_dlq(VARCHAR) TO aquaclean_app;
