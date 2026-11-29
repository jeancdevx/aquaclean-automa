INSERT INTO tenants (tenant_id, nombre_comercial, ruc, moneda, tau_auto, tau_rev, config_sla_recordatorios)
VALUES
  (
    'TEN-LAVA01',
    'Lavandería Comercial Piloto — Trujillo',
    '20601234561',
    'PEN',
    0.900,
    0.650,
    '{"sla_normal_horas": 24, "sla_expres_horas": 6, "recargo_expres_pct": 40, "recordatorio_1_h": 24, "recordatorio_2_h": 72, "abandono_dias": 30}'::jsonb
  ),
  (
    'TEN-LAVA02',
    'Lavandería Express Norte — Tenant Demo B',
    '20609876542',
    'PEN',
    0.920,
    0.700,
    '{"sla_normal_horas": 36, "sla_expres_horas": 8, "recargo_expres_pct": 50, "recordatorio_1_h": 24, "recordatorio_2_h": 72, "abandono_dias": 45}'::jsonb
  ),
  (
    'TEN-C003',
    'Atelier Lino & Seda — Miraflores',
    '20607744331',
    'PEN',
    0.910,
    0.660,
    '{"sla_normal_horas": 24, "sla_expres_horas": 6, "recargo_expres_pct": 40, "recordatorio_1_h": 24, "recordatorio_2_h": 72, "abandono_dias": 30}'::jsonb
  )
ON CONFLICT (tenant_id) DO NOTHING;

INSERT INTO sucursales (tenant_id, sucursal_id, nombre, direccion, telefono) VALUES
  ('TEN-LAVA01', 'SUC-01', 'Sede Principal Centro', 'Trujillo Centro (anonimizado)', '+51949512337'),
  ('TEN-LAVA02', 'SUC-01', 'Sede Norte', 'Av. América Norte (demo)', '+51949000999'),
  ('TEN-C003',   'SUC-01', 'Boutique Miraflores', 'Av. Pardo 420 (demo)', '+51949888777')
ON CONFLICT DO NOTHING;

INSERT INTO tarifas_tenant (tenant_id, servicio_codigo, nombre_servicio, unidad, precio_unitario, recargo_expres_pct) VALUES
  ('TEN-LAVA01', 'LAV_KG',       'Lavado, secado y doblado por kilo', 'kg',  5.50, 40.00),
  ('TEN-LAVA01', 'PLAN_CAM',     'Planchado de camisa / blusa',       'und', 4.00, 40.00),
  ('TEN-LAVA01', 'LAV_SECO',     'Lavado en seco prenda delicada',    'und', 18.00, 40.00),
  ('TEN-LAVA01', 'EDREDON',      'Lavado de edredón / cubrecama',     'und', 25.00, 40.00),
  ('TEN-LAVA01', 'DESMANCHADO',  'Pretratamiento desmanchado intenso','und', 8.00, 40.00),

  ('TEN-LAVA02', 'LAV_KG',       'Lavado al peso estándar',           'kg',  6.00, 50.00),
  ('TEN-LAVA02', 'PLAN_CAM',     'Planchado a vapor unidad',          'und', 4.50, 50.00),
  ('TEN-LAVA02', 'LAV_SECO',     'Tintorería seco delicado',          'und', 20.00, 50.00),
  ('TEN-LAVA02', 'EDREDON',      'Lavado edredón 2 plazas',           'und', 28.00, 50.00),
  ('TEN-LAVA02', 'DESMANCHADO',  'Pretratamiento manchas complejas',  'und', 9.00, 50.00),

  ('TEN-C003',   'LAV_KG',       'Lavado delicado al peso',           'kg',  7.00, 40.00),
  ('TEN-C003',   'PLAN_CAM',     'Planchado artesanal camisa / blusa','und', 6.50, 40.00),
  ('TEN-C003',   'LAV_SECO',     'Lavado en seco seda y sastrería',   'und', 24.00, 40.00),
  ('TEN-C003',   'EDREDON',      'Limpieza edredón pluma',            'und', 32.00, 40.00),
  ('TEN-C003',   'DESMANCHADO',  'Desmanchado enzimático en frío',    'und', 12.00, 40.00)
ON CONFLICT DO NOTHING;

INSERT INTO usuarios (tenant_id, sucursal_id, email, password_hash, nombre_completo, role) VALUES
  ('TEN-LAVA01', 'SUC-01', 'martin@elsol.pe',   '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Martín Quispe',   'TENANT_ADMIN'),
  ('TEN-LAVA01', 'SUC-01', 'sofia@elsol.pe',    '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Sofía Roldán',    'RECEPTION'),
  ('TEN-LAVA01', 'SUC-01', 'carlos@elsol.pe',   '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Carlos Vera',     'PLANT'),
  ('TEN-LAVA01', 'SUC-01', 'camila@elsol.pe',   '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Camila Paredes',  'CLIENT'),

  ('TEN-LAVA02', 'SUC-01', 'elena@norte.pe',    '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Elena Vargas',    'TENANT_ADMIN'),
  ('TEN-LAVA02', 'SUC-01', 'diego@norte.pe',    '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Diego Flores',    'RECEPTION'),
  ('TEN-LAVA02', 'SUC-01', 'jorge@norte.pe',    '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Jorge Ríos',      'PLANT'),
  ('TEN-LAVA02', 'SUC-01', 'lucia@norte.pe',    '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Lucía Méndez',    'CLIENT'),

  ('TEN-C003',   'SUC-01', 'valeria@atelier.pe','$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Valeria León',    'TENANT_ADMIN'),
  ('TEN-C003',   'SUC-01', 'andrea@atelier.pe', '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Andrea Morales',  'RECEPTION'),
  ('TEN-C003',   'SUC-01', 'mateo@atelier.pe',  '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Mateo Silva',     'PLANT'),
  ('TEN-C003',   'SUC-01', 'gabriel@atelier.pe','$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES', 'Gabriel Núñez',   'CLIENT')
ON CONFLICT (tenant_id, email) DO NOTHING;

INSERT INTO rag_documentos_chunks (tenant_id, documento_nombre, categoria, contenido, metadata) VALUES
  (
    'TEN-LAVA01',
    'politica_descargo_v1.md',
    'politica_descargo',
    'Toda prenda de seda, lana, gamuza, cuero o con mancha de grasa/tinta/óxido mayor a 24 horas requiere aceptación explícita del descargo digital antes de ingresar a planta.',
    '{"version": "1.0", "fuente": "Reglas tenant piloto"}'::jsonb
  ),
  (
    'TEN-LAVA01',
    'politica_reclamos_v1.md',
    'politica_reclamo',
    'En caso de daño comprobado sin descargo previo o extravío definitivo confirmado por auditoría QR, la compensación máxima estándar equivale a hasta 5 veces el valor del servicio de la prenda, sujeto siempre a aprobación humana de administración.',
    '{"version": "1.0", "fuente": "Política comercial piloto"}'::jsonb
  ),
  (
    'TEN-LAVA02',
    'politica_reclamos_v1.md',
    'politica_reclamo',
    'Lavandería Express Norte otorga crédito de servicio o reembolso de hasta 3 veces el costo del servicio previa validación del administrador en un plazo de 48 horas.',
    '{"version": "1.0", "fuente": "Política comercial Tenant B"}'::jsonb
  ),
  (
    'TEN-C003',
    'politica_reclamos_v1.md',
    'politica_reclamo',
    'Atelier Lino & Seda ofrece reposición o nota de crédito de hasta 4 veces el servicio previo informe fotográfico y firma de gerencia.',
    '{"version": "1.0", "fuente": "Política comercial Atelier"}'::jsonb
  )
ON CONFLICT DO NOTHING;

-- El correlativo del piloto inicia tras el último folio censado en la línea base (ORD-26-0935).
INSERT INTO orden_correlativos (tenant_id, ultimo_numero) VALUES
  ('TEN-LAVA01', 935),
  ('TEN-LAVA02', 100),
  ('TEN-C003',   300)
ON CONFLICT DO NOTHING;
