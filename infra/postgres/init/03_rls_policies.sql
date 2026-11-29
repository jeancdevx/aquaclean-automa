DO $$
DECLARE
  t TEXT;
  tenant_tables TEXT[] := ARRAY[
    'sucursales',
    'usuarios',
    'clientes',
    'tarifas_tenant',
    'orden_correlativos',
    'ordenes',
    'orden_items',
    'prenda_etiquetas_qr',
    'trazas_planta_qr',
    'evidencias_multimodales',
    'descargos_digitales',
    'pagos_comprobantes',
    'incidencias_reclamos',
    'confirmacion_tokens',
    'rag_documentos_chunks',
    'hitl_calibracion_eventos'
  ];
BEGIN
  FOREACH t IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY;', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_%I ON %I;', t, t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_%I ON %I USING (tenant_id = app_current_tenant()) WITH CHECK (tenant_id = app_current_tenant());',
      t, t
    );
  END LOOP;
END $$;

-- Permite registrar en la DLQ solicitudes rechazadas antes de resolver un tenant_id válido.
ALTER TABLE dlq_ordenes_fallidas ENABLE ROW LEVEL SECURITY;
ALTER TABLE dlq_ordenes_fallidas FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS dlq_tenant_select ON dlq_ordenes_fallidas;
DROP POLICY IF EXISTS dlq_tenant_insert ON dlq_ordenes_fallidas;
DROP POLICY IF EXISTS dlq_tenant_update ON dlq_ordenes_fallidas;

CREATE POLICY dlq_tenant_select ON dlq_ordenes_fallidas
  FOR SELECT USING (
    tenant_id = app_current_tenant()
    OR (app_current_tenant() = 'PLATFORM_AUDIT')
  );

CREATE POLICY dlq_tenant_insert ON dlq_ordenes_fallidas
  FOR INSERT WITH CHECK (
    tenant_id = app_current_tenant()
    OR tenant_id = 'UNKNOWN'
  );

CREATE POLICY dlq_tenant_update ON dlq_ordenes_fallidas
  FOR UPDATE USING (tenant_id = app_current_tenant())
  WITH CHECK (tenant_id = app_current_tenant());

GRANT SELECT ON tenants TO aquaclean_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  sucursales, usuarios, clientes, tarifas_tenant, orden_correlativos,
  ordenes, orden_items, prenda_etiquetas_qr, trazas_planta_qr,
  evidencias_multimodales, descargos_digitales, pagos_comprobantes,
  incidencias_reclamos, confirmacion_tokens, dlq_ordenes_fallidas,
  rag_documentos_chunks, hitl_calibracion_eventos
TO aquaclean_app;

GRANT EXECUTE ON FUNCTION app_current_tenant() TO aquaclean_app;
GRANT EXECUTE ON FUNCTION next_numero_orden(VARCHAR) TO aquaclean_app;
