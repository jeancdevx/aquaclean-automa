export type PlantStationId =
  | 'RECEPCION'
  | 'PRETRATAMIENTO'
  | 'LAVADO'
  | 'PLANCHADO'
  | 'CONTROL_CALIDAD'
  | 'LISTO_ANAQUEL'

export type OrderStageLabel =
  | 'Recepción'
  | 'Pretratamiento'
  | 'Lavado'
  | 'Planchado'
  | 'Control de calidad'
  | 'Listo en anaquel'
  | 'Entregado'
  | 'Anulado'

export interface WorkspaceOrder {
  id?: string
  codigo: string
  cliente: string
  station: PlantStationId
  etapa: OrderStageLabel
  fechaPrometida: string
  totalPen: number
  saldoPen: number
  prendas: number
  scannedCodes: string[]
  notas?: string
  updatedAt: string
}

export interface WorkspaceIncident {
  id?: string
  threadId: string
  orden: string
  cliente: string
  resumen: string
  estacionQr: string
  descargoFirmado: boolean
  iteraciones: number
  compensacionSugerida: number
  topePolitica: number
  dictamen: string
  estado: 'Pendiente' | 'Aprobado' | 'Rechazado'
}

export interface WorkspaceDlqItem {
  id: string
  eventoId: string
  tipo: 'Validación' | 'Conexión' | 'Sistema'
  mensaje: string
  reintentos: number
  fecha: string
  reprocesado: boolean
}

export interface TenantWorkspaceState {
  orders: WorkspaceOrder[]
  incidents: WorkspaceIncident[]
  dlq: WorkspaceDlqItem[]
}

export const STATION_ID_TO_LABEL: Record<PlantStationId, OrderStageLabel> = {
  RECEPCION: 'Recepción',
  PRETRATAMIENTO: 'Pretratamiento',
  LAVADO: 'Lavado',
  PLANCHADO: 'Planchado',
  CONTROL_CALIDAD: 'Control de calidad',
  LISTO_ANAQUEL: 'Listo en anaquel'
}

const STORAGE_PREFIX = 'aquaclean_workspace_v3:'

const SEED_BY_TENANT: Record<string, TenantWorkspaceState> = {
  'TEN-LAVA01': {
    orders: [
      {
        codigo: 'ORD-26-0936',
        cliente: 'Camila Paredes',
        station: 'LISTO_ANAQUEL',
        etapa: 'Listo en anaquel',
        fechaPrometida: 'Hoy 18:00',
        totalPen: 48.5,
        saldoPen: 24.5,
        prendas: 4,
        scannedCodes: ['QR-0936-01', 'QR-0936-02', 'QR-0936-03', 'QR-0936-04'],
        notas: 'Blusa de seda + 3 camisas formales listas en anaquel B-04',
        updatedAt: '2026-11-26T08:00:00Z'
      },
      {
        codigo: 'ORD-26-0944',
        cliente: 'Carlos Mendoza',
        station: 'RECEPCION',
        etapa: 'Recepción',
        fechaPrometida: 'Mañana 18:00',
        totalPen: 22.0,
        saldoPen: 22.0,
        prendas: 2,
        scannedCodes: ['QR-0944-01'],
        notas: '2 camisas algodón',
        updatedAt: '2026-11-26T08:15:00Z'
      },
      {
        codigo: 'ORD-26-0940',
        cliente: 'Jorge Ríos',
        station: 'PRETRATAMIENTO',
        etapa: 'Pretratamiento',
        fechaPrometida: 'Hoy 20:00',
        totalPen: 26.0,
        saldoPen: 13.0,
        prendas: 2,
        scannedCodes: ['QR-0940-01'],
        notas: 'Blusa delicada con mancha orgánica',
        updatedAt: '2026-11-26T08:10:00Z'
      },
      {
        codigo: 'ORD-26-0941',
        cliente: 'Andrea Torres',
        station: 'LAVADO',
        etapa: 'Lavado',
        fechaPrometida: 'Mañana 16:00',
        totalPen: 36.0,
        saldoPen: 36.0,
        prendas: 3,
        scannedCodes: ['QR-0941-01'],
        notas: 'Lavado estándar + 1 edredón',
        updatedAt: '2026-11-26T08:20:00Z'
      },
      {
        codigo: 'ORD-26-0939',
        cliente: 'Elena Vargas',
        station: 'PLANCHADO',
        etapa: 'Planchado',
        fechaPrometida: 'Hoy 19:00',
        totalPen: 18.0,
        saldoPen: 18.0,
        prendas: 3,
        scannedCodes: ['QR-0939-01', 'QR-0939-02'],
        notas: '3 camisas blancas',
        updatedAt: '2026-11-26T08:25:00Z'
      },
      {
        codigo: 'ORD-26-0938',
        cliente: 'Diego Flores',
        station: 'CONTROL_CALIDAD',
        etapa: 'Control de calidad',
        fechaPrometida: 'Hoy 18:30',
        totalPen: 44.0,
        saldoPen: 20.0,
        prendas: 2,
        scannedCodes: ['QR-0938-01'],
        notas: 'Terno azul marino al seco',
        updatedAt: '2026-11-26T08:30:00Z'
      },
      {
        codigo: 'ORD-26-0912',
        cliente: 'Roberto Saldaña',
        station: 'PLANCHADO',
        etapa: 'Planchado',
        fechaPrometida: 'Hoy 17:00',
        totalPen: 36.0,
        saldoPen: 0.0,
        prendas: 2,
        scannedCodes: ['QR-0912-01', 'QR-0912-02'],
        notas: 'Saco azul marino con revisión de calidad abierta',
        updatedAt: '2026-11-26T07:50:00Z'
      }
    ],
    incidents: [
      {
        threadId: 'TEN-LAVA01:inc-0912',
        orden: 'ORD-26-0912',
        cliente: 'Roberto Saldaña',
        resumen: 'Marca térmica detectada en la solapa de un saco azul marino.',
        estacionQr: 'Planchado · 14:22',
        descargoFirmado: false,
        iteraciones: 2,
        compensacionSugerida: 45.0,
        topePolitica: 90.0,
        dictamen:
          'La foto de recepción no mostraba daño previo y el último escaneo ocurrió en planchado sin conformidad firmada. Se sugiere nota de crédito parcial por S/ 45.00 dentro del tope del local.',
        estado: 'Pendiente'
      },
      {
        threadId: 'TEN-LAVA01:inc-0928',
        orden: 'ORD-26-0928',
        cliente: 'Lucía Chávez',
        resumen:
          'Chaqueta de gamuza con mancha de tinta requiere taller externo.',
        estacionQr: 'Recepción · 11:05',
        descargoFirmado: true,
        iteraciones: 1,
        compensacionSugerida: 0.0,
        topePolitica: 90.0,
        dictamen:
          'Prenda de material crítico con baja confianza de lavado en local. Se recomienda autorizar derivación a curtiembre asociada sin costo adicional para el cliente.',
        estado: 'Pendiente'
      }
    ],
    dlq: [
      {
        id: 'dlq-sol-101',
        eventoId: 'EVT-9F2A',
        tipo: 'Validación',
        mensaje:
          'Faltó confirmar el descargo digital para una prenda delicada.',
        reintentos: 0,
        fecha: 'Hoy 10:14',
        reprocesado: false
      },
      {
        id: 'dlq-sol-102',
        eventoId: 'EVT-4B8D',
        tipo: 'Conexión',
        mensaje: 'El envío de WhatsApp expiró temporalmente tras 3 intentos.',
        reintentos: 3,
        fecha: 'Hoy 12:41',
        reprocesado: false
      }
    ]
  },
  'TEN-LAVA02': {
    orders: [
      {
        codigo: 'ORD-26-0105',
        cliente: 'Lucía Méndez',
        station: 'LAVADO',
        etapa: 'Lavado',
        fechaPrometida: 'Mañana 15:00',
        totalPen: 42.0,
        saldoPen: 42.0,
        prendas: 5,
        scannedCodes: ['QR-0105-01', 'QR-0105-02'],
        notas: 'Ropa de cama y camisas',
        updatedAt: '2026-11-26T08:00:00Z'
      },
      {
        codigo: 'ORD-26-0104',
        cliente: 'Raúl Castro',
        station: 'LISTO_ANAQUEL',
        etapa: 'Listo en anaquel',
        fechaPrometida: 'Hoy 19:00',
        totalPen: 28.0,
        saldoPen: 18.0,
        prendas: 3,
        scannedCodes: ['QR-0104-01', 'QR-0104-02', 'QR-0104-03'],
        notas: 'Edredón 2 plazas',
        updatedAt: '2026-11-26T08:05:00Z'
      }
    ],
    incidents: [
      {
        threadId: 'TEN-LAVA02:inc-0102',
        orden: 'ORD-26-0102',
        cliente: 'Marcos Díaz',
        resumen: 'Retraso mayor a 24 h por falla temporal de secadora.',
        estacionQr: 'Lavado · 10:15',
        descargoFirmado: true,
        iteraciones: 1,
        compensacionSugerida: 15.0,
        topePolitica: 60.0,
        dictamen:
          'Retraso atribuible a planta; corresponde cupón de S/ 15.00 sujeto a aprobación gerencial.',
        estado: 'Pendiente'
      }
    ],
    dlq: [
      {
        id: 'dlq-norte-201',
        eventoId: 'EVT-N71C',
        tipo: 'Conexión',
        mensaje: 'Reintento pendiente de comprobante digital para Sede Norte.',
        reintentos: 2,
        fecha: 'Hoy 11:20',
        reprocesado: false
      }
    ]
  },
  'TEN-C003': {
    orders: [
      {
        codigo: 'ORD-26-0302',
        cliente: 'Gabriel Núñez',
        station: 'CONTROL_CALIDAD',
        etapa: 'Control de calidad',
        fechaPrometida: 'Hoy 18:00',
        totalPen: 54.0,
        saldoPen: 24.0,
        prendas: 2,
        scannedCodes: ['QR-0302-01'],
        notas: 'Vestido de lino y blusa de seda',
        updatedAt: '2026-11-26T08:00:00Z'
      },
      {
        codigo: 'ORD-26-0301',
        cliente: 'Sofía Benites',
        station: 'RECEPCION',
        etapa: 'Recepción',
        fechaPrometida: 'Mañana 12:00',
        totalPen: 78.0,
        saldoPen: 78.0,
        prendas: 4,
        scannedCodes: ['QR-0301-01'],
        notas: 'Sastrería premium',
        updatedAt: '2026-11-26T08:10:00Z'
      }
    ],
    incidents: [],
    dlq: []
  }
}

function cloneSeed(tenantId: string): TenantWorkspaceState {
  const base = SEED_BY_TENANT[tenantId] ?? SEED_BY_TENANT['TEN-LAVA01']

  return JSON.parse(JSON.stringify(base)) as TenantWorkspaceState
}

export function loadTenantState(tenantId: string): TenantWorkspaceState {
  if (typeof window === 'undefined') {
    return cloneSeed(tenantId)
  }

  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${tenantId}`)

    if (raw) {
      const parsed = JSON.parse(raw) as Partial<TenantWorkspaceState>
      const fallback = cloneSeed(tenantId)

      return {
        orders: Array.isArray(parsed.orders) ? parsed.orders : fallback.orders,
        incidents: Array.isArray(parsed.incidents)
          ? parsed.incidents
          : fallback.incidents,
        dlq: Array.isArray(parsed.dlq) ? parsed.dlq : fallback.dlq
      }
    }
  } catch {
    // Falls back to seed when localStorage is corrupted
  }

  const seeded = cloneSeed(tenantId)

  saveTenantState(tenantId, seeded)

  return seeded
}

export function saveTenantState(
  tenantId: string,
  state: TenantWorkspaceState
): void {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.setItem(
    `${STORAGE_PREFIX}${tenantId}`,
    JSON.stringify(state)
  )
  window.dispatchEvent(
    new CustomEvent('aquaclean:store-update', { detail: { tenantId } })
  )
}

export function countPendingIncidents(tenantId: string): number {
  return loadTenantState(tenantId).incidents.filter(
    i => i.estado === 'Pendiente'
  ).length
}

export function findOrderAcrossOtherTenants(
  currentTenantId: string,
  orderCode: string
): boolean {
  const normalized = orderCode.toUpperCase()

  return Object.entries(SEED_BY_TENANT).some(
    ([tid, state]) =>
      tid !== currentTenantId &&
      state.orders.some(o => o.codigo.toUpperCase() === normalized)
  )
}

export function findOrder(
  tenantId: string,
  orderCode: string
): WorkspaceOrder | undefined {
  const normalized = orderCode.toUpperCase()

  return loadTenantState(tenantId).orders.find(
    o => o.codigo.toUpperCase() === normalized
  )
}

export function upsertOrder(tenantId: string, order: WorkspaceOrder): void {
  const state = loadTenantState(tenantId)
  const exists = state.orders.some(
    o => o.codigo.toUpperCase() === order.codigo.toUpperCase()
  )

  const orders = exists
    ? state.orders.map(o =>
        o.codigo.toUpperCase() === order.codigo.toUpperCase() ? order : o
      )
    : [order, ...state.orders]

  saveTenantState(tenantId, { ...state, orders })
}

export function mergeOrdersFromApi(
  tenantId: string,
  apiOrders: WorkspaceOrder[]
): void {
  if (apiOrders.length === 0) {
    return
  }

  const state = loadTenantState(tenantId)
  const byCode = new Map(
    state.orders.map(o => [o.codigo.toUpperCase(), o] as const)
  )

  for (const incoming of apiOrders) {
    const key = incoming.codigo.toUpperCase()
    const existing = byCode.get(key)

    byCode.set(key, existing ? { ...existing, ...incoming } : incoming)
  }

  saveTenantState(tenantId, {
    ...state,
    orders: Array.from(byCode.values())
  })
}

export function rescheduleOrder(
  tenantId: string,
  orderCode: string,
  newSchedule: string
): WorkspaceOrder | null {
  const state = loadTenantState(tenantId)
  let updated: WorkspaceOrder | null = null

  const orders = state.orders.map(o => {
    if (o.codigo.toUpperCase() !== orderCode.toUpperCase()) {
      return o
    }

    updated = {
      ...o,
      fechaPrometida: newSchedule,
      updatedAt: new Date().toISOString()
    }

    return updated
  })

  if (updated) {
    saveTenantState(tenantId, { ...state, orders })
  }

  return updated
}

export function cancelOrder(
  tenantId: string,
  orderCode: string
): WorkspaceOrder | null {
  const state = loadTenantState(tenantId)
  let updated: WorkspaceOrder | null = null

  const orders = state.orders.map(o => {
    if (o.codigo.toUpperCase() !== orderCode.toUpperCase()) {
      return o
    }

    updated = {
      ...o,
      etapa: 'Anulado',
      saldoPen: 0,
      updatedAt: new Date().toISOString()
    }

    return updated
  })

  if (updated) {
    saveTenantState(tenantId, { ...state, orders })
  }

  return updated
}

export function markOrderDelivered(
  tenantId: string,
  orderCode: string
): WorkspaceOrder | null {
  const state = loadTenantState(tenantId)
  let updated: WorkspaceOrder | null = null

  const orders = state.orders.map(o => {
    if (o.codigo.toUpperCase() !== orderCode.toUpperCase()) {
      return o
    }

    updated = {
      ...o,
      etapa: 'Entregado',
      saldoPen: 0,
      updatedAt: new Date().toISOString()
    }

    return updated
  })

  if (updated) {
    saveTenantState(tenantId, { ...state, orders })
  }

  return updated
}

export function updateOrderStationAndScans(
  tenantId: string,
  orderCode: string,
  station: PlantStationId,
  scannedCodes: string[]
): void {
  const state = loadTenantState(tenantId)
  const orders = state.orders.map(o =>
    o.codigo.toUpperCase() === orderCode.toUpperCase()
      ? {
          ...o,
          station,
          etapa: STATION_ID_TO_LABEL[station],
          scannedCodes,
          updatedAt: new Date().toISOString()
        }
      : o
  )

  saveTenantState(tenantId, { ...state, orders })
}

export function addIncidentCase(
  tenantId: string,
  incident: WorkspaceIncident
): void {
  const state = loadTenantState(tenantId)
  const filtered = state.incidents.filter(i => i.threadId !== incident.threadId)

  saveTenantState(tenantId, {
    ...state,
    incidents: [incident, ...filtered]
  })
}

export function resolveIncidentCase(
  tenantId: string,
  threadId: string,
  estado: 'Aprobado' | 'Rechazado'
): void {
  const state = loadTenantState(tenantId)
  const incidents = state.incidents.map(i =>
    i.threadId === threadId ? { ...i, estado } : i
  )

  saveTenantState(tenantId, { ...state, incidents })
}

export function markDlqReprocessed(tenantId: string, rowId: string): void {
  const state = loadTenantState(tenantId)
  const dlq = state.dlq.map(r =>
    r.id === rowId ? { ...r, reprocesado: true } : r
  )

  saveTenantState(tenantId, { ...state, dlq })
}

export function replaceDlqFromApi(
  tenantId: string,
  rows: WorkspaceDlqItem[]
): void {
  const state = loadTenantState(tenantId)

  saveTenantState(tenantId, { ...state, dlq: rows })
}
