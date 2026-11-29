CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

CREATE OR REPLACE FUNCTION app_current_tenant() RETURNS VARCHAR AS $$
  SELECT NULLIF(current_setting('app.current_tenant_id', true), '')::VARCHAR;
$$ LANGUAGE SQL STABLE;

CREATE TABLE IF NOT EXISTS tenants (
  tenant_id VARCHAR(20) PRIMARY KEY CHECK (tenant_id ~ '^TEN-[A-Z0-9]{4,12}$'),
  nombre_comercial VARCHAR(150) NOT NULL,
  ruc VARCHAR(20),
  moneda VARCHAR(5) NOT NULL DEFAULT 'PEN',
  tau_auto NUMERIC(4,3) NOT NULL DEFAULT 0.900 CHECK (tau_auto BETWEEN 0.500 AND 1.000),
  tau_rev NUMERIC(4,3) NOT NULL DEFAULT 0.650 CHECK (tau_rev BETWEEN 0.100 AND 0.950),
  config_sla_recordatorios JSONB NOT NULL DEFAULT '{"sla_normal_horas": 24, "sla_expres_horas": 6, "recargo_expres_pct": 40, "recordatorio_1_h": 24, "recordatorio_2_h": 72, "abandono_dias": 30}'::jsonb,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sucursales (
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  sucursal_id VARCHAR(12) NOT NULL CHECK (sucursal_id ~ '^SUC-[0-9]{2,4}$'),
  nombre VARCHAR(120) NOT NULL,
  direccion VARCHAR(250),
  telefono VARCHAR(30),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (tenant_id, sucursal_id)
);

CREATE TABLE IF NOT EXISTS usuarios (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  sucursal_id VARCHAR(12),
  email VARCHAR(160) NOT NULL,
  password_hash TEXT NOT NULL,
  nombre_completo VARCHAR(150) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('CLIENT', 'RECEPTION', 'PLANT', 'TENANT_ADMIN', 'PLATFORM_ADMIN')),
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, email)
);

CREATE TABLE IF NOT EXISTS clientes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  cliente_ref VARCHAR(40) NOT NULL,
  nombre VARCHAR(120) NOT NULL,
  telefono VARCHAR(30),
  email VARCHAR(160),
  preferencias JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (tenant_id, cliente_ref)
);

CREATE TABLE IF NOT EXISTS tarifas_tenant (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  servicio_codigo VARCHAR(30) NOT NULL,
  nombre_servicio VARCHAR(120) NOT NULL,
  unidad VARCHAR(10) NOT NULL CHECK (unidad IN ('kg', 'und')),
  precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0),
  recargo_expres_pct NUMERIC(5,2) NOT NULL DEFAULT 40.00,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (tenant_id, servicio_codigo)
);

CREATE TABLE IF NOT EXISTS orden_correlativos (
  tenant_id VARCHAR(20) PRIMARY KEY REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  ultimo_numero INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS ordenes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  sucursal_id VARCHAR(12) NOT NULL,
  numero_orden VARCHAR(30) NOT NULL,
  idempotency_key VARCHAR(40) NOT NULL,
  cliente_id UUID REFERENCES clientes(id),
  cliente_ref VARCHAR(40) NOT NULL,
  cliente_nombre VARCHAR(120) NOT NULL,
  canal_ingreso VARCHAR(20) NOT NULL DEFAULT 'mostrador' CHECK (canal_ingreso IN ('mostrador', 'whatsapp', 'web')),
  modalidad VARCHAR(15) NOT NULL CHECK (modalidad IN ('normal', 'expres')),
  tipo_cobro VARCHAR(15) NOT NULL CHECK (tipo_cobro IN ('peso', 'unidad', 'mixto')),
  fecha_recepcion DATE NOT NULL,
  cantidad_prendas INTEGER NOT NULL CHECK (cantidad_prendas BETWEEN 1 AND 150),
  peso_kg NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (peso_kg >= 0 AND peso_kg <= 80),
  total_monto NUMERIC(10,2) NOT NULL CHECK (total_monto >= 0),
  anticipo_monto NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (anticipo_monto >= 0),
  saldo_monto NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (saldo_monto >= 0),
  tiene_riesgo_mancha BOOLEAN NOT NULL DEFAULT FALSE,
  descargo_aceptado BOOLEAN NOT NULL DEFAULT FALSE,
  observaciones VARCHAR(300) NOT NULL DEFAULT '',
  estado VARCHAR(25) NOT NULL DEFAULT 'RECIBIDA' CHECK (
    estado IN ('RECIBIDA', 'EN_PLANTA', 'QC_REPROCESO', 'LISTA_ANAQUEL', 'ENTREGADA', 'CERRADA_INCIDENCIA', 'CERRADA_ABANDONO', 'ANULADA')
  ),
  fecha_prometida_sla TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_ordenes_tenant_idempotency UNIQUE (tenant_id, idempotency_key),
  CONSTRAINT uq_ordenes_tenant_numero UNIQUE (tenant_id, numero_orden),
  CONSTRAINT ck_descargo_riesgo CHECK (NOT tiene_riesgo_mancha OR descargo_aceptado),
  CONSTRAINT fk_ordenes_sucursal FOREIGN KEY (tenant_id, sucursal_id) REFERENCES sucursales(tenant_id, sucursal_id)
);

CREATE TABLE IF NOT EXISTS orden_items (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  orden_id UUID NOT NULL REFERENCES ordenes(id) ON DELETE CASCADE,
  servicio_codigo VARCHAR(30) NOT NULL,
  cantidad NUMERIC(8,2) NOT NULL CHECK (cantidad > 0),
  unidad VARCHAR(10) NOT NULL CHECK (unidad IN ('kg', 'und')),
  precio_unitario NUMERIC(10,2) NOT NULL CHECK (precio_unitario >= 0),
  subtotal NUMERIC(10,2) NOT NULL CHECK (subtotal >= 0)
);

CREATE TABLE IF NOT EXISTS prenda_etiquetas_qr (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  orden_id UUID NOT NULL REFERENCES ordenes(id) ON DELETE CASCADE,
  codigo_qr VARCHAR(64) NOT NULL UNIQUE,
  indice_prenda INTEGER NOT NULL CHECK (indice_prenda >= 1),
  descripcion_prenda VARCHAR(150) NOT NULL DEFAULT 'Prenda registrada',
  estado_actual VARCHAR(25) NOT NULL DEFAULT 'ETIQUETADA',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS trazas_planta_qr (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  etiqueta_qr_id UUID NOT NULL REFERENCES prenda_etiquetas_qr(id) ON DELETE CASCADE,
  orden_id UUID NOT NULL REFERENCES ordenes(id) ON DELETE CASCADE,
  estacion VARCHAR(25) NOT NULL CHECK (estacion IN ('INGRESO', 'LAVADO', 'QC_OK', 'QC_REPROC', 'ANAQUEL', 'ENTREGA', 'INCIDENCIA')),
  operario_id UUID REFERENCES usuarios(id),
  nota VARCHAR(250),
  escaneado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS evidencias_multimodales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  orden_id UUID REFERENCES ordenes(id) ON DELETE CASCADE,
  etapa VARCHAR(20) NOT NULL CHECK (etapa IN ('RECEPCION', 'QC', 'INCIDENCIA', 'CHAT')),
  r2_object_key VARCHAR(350) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  analisis_ia_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS descargos_digitales (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  orden_id UUID NOT NULL REFERENCES ordenes(id) ON DELETE CASCADE,
  motivo_riesgo TEXT NOT NULL,
  aceptado BOOLEAN NOT NULL DEFAULT FALSE,
  evidencia_aceptacion JSONB NOT NULL DEFAULT '{}'::jsonb,
  firmado_en TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS pagos_comprobantes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  orden_id UUID NOT NULL REFERENCES ordenes(id) ON DELETE CASCADE,
  tipo_pago VARCHAR(15) NOT NULL CHECK (tipo_pago IN ('ANTICIPO', 'SALDO', 'AJUSTE_COMP')),
  metodo_pago VARCHAR(20) NOT NULL CHECK (metodo_pago IN ('EFECTIVO', 'YAPE_PLIN', 'TARJETA', 'TRANSFERENCIA', 'COMPENSACION')),
  monto NUMERIC(10,2) NOT NULL,
  comprobante_codigo VARCHAR(40),
  registrado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS incidencias_reclamos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  orden_id UUID NOT NULL REFERENCES ordenes(id) ON DELETE CASCADE,
  tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('PRENDA_DANADA', 'PRENDA_EXTRAVIADA', 'RECLAMO_ENTREGA')),
  descripcion TEXT NOT NULL,
  thread_id_langgraph VARCHAR(120),
  dictamen_deep_agent JSONB,
  compensacion_sugerida NUMERIC(10,2),
  compensacion_aprobada NUMERIC(10,2),
  aprobado_por UUID REFERENCES usuarios(id),
  estado VARCHAR(25) NOT NULL DEFAULT 'EN_INVESTIGACION' CHECK (estado IN ('EN_INVESTIGACION', 'PENDIENTE_HITL', 'RESUELTA', 'RECHAZADA')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS confirmacion_tokens (
  testigo_id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  orden_id UUID REFERENCES ordenes(id) ON DELETE CASCADE,
  accion VARCHAR(40) NOT NULL,
  payload_firmado JSONB NOT NULL,
  consumido BOOLEAN NOT NULL DEFAULT FALSE,
  consumido_por VARCHAR(100),
  expira_en TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dlq_ordenes_fallidas (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL DEFAULT 'UNKNOWN',
  momento TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  flujo_ejecucion VARCHAR(160) NOT NULL,
  nodo VARCHAR(100) NOT NULL,
  clase VARCHAR(20) NOT NULL CHECK (clase IN ('transitorio', 'datos', 'sistema')),
  motivo TEXT NOT NULL,
  carga_original JSONB NOT NULL,
  intentos INTEGER NOT NULL DEFAULT 0 CHECK (intentos >= 0),
  reprocesado BOOLEAN NOT NULL DEFAULT FALSE,
  reprocesado_en TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS rag_documentos_chunks (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  documento_nombre VARCHAR(180) NOT NULL,
  categoria VARCHAR(30) NOT NULL CHECK (categoria IN ('tarifario', 'textil', 'politica_descargo', 'politica_reclamo', 'faq')),
  contenido TEXT NOT NULL,
  embedding vector(768),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS hitl_calibracion_eventos (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id VARCHAR(20) NOT NULL REFERENCES tenants(tenant_id) ON DELETE CASCADE,
  tipo_decision VARCHAR(40) NOT NULL,
  confianza_predicha_p NUMERIC(5,4) NOT NULL CHECK (confianza_predicha_p BETWEEN 0 AND 1),
  etiqueta_humana_correcta BOOLEAN NOT NULL,
  ruta_aplicada VARCHAR(25) NOT NULL CHECK (ruta_aplicada IN ('auto', 'revision_mostrador', 'escalar_admin')),
  registrado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ordenes_tenant_estado ON ordenes (tenant_id, estado);
CREATE INDEX IF NOT EXISTS idx_ordenes_tenant_fecha ON ordenes (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dlq_tenant_pendiente ON dlq_ordenes_fallidas (tenant_id, reprocesado, momento DESC);
CREATE INDEX IF NOT EXISTS idx_trazas_orden ON trazas_planta_qr (tenant_id, orden_id, escaneado_en DESC);
CREATE INDEX IF NOT EXISTS idx_rag_tenant_cat ON rag_documentos_chunks (tenant_id, categoria);
CREATE INDEX IF NOT EXISTS idx_rag_embedding_hnsw ON rag_documentos_chunks USING hnsw (embedding vector_cosine_ops);

CREATE OR REPLACE FUNCTION next_numero_orden(p_tenant_id VARCHAR) RETURNS VARCHAR AS $$
DECLARE
  v_seq INTEGER;
BEGIN
  INSERT INTO orden_correlativos (tenant_id, ultimo_numero)
  VALUES (p_tenant_id, 1)
  ON CONFLICT (tenant_id)
  DO UPDATE SET ultimo_numero = orden_correlativos.ultimo_numero + 1
  RETURNING ultimo_numero INTO v_seq;

  RETURN 'ORD-' || to_char(CURRENT_DATE, 'YY') || '-' || lpad(v_seq::text, 4, '0');
END;
$$ LANGUAGE plpgsql;
