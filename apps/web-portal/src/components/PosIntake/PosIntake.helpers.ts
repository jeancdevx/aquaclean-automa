import {
  EXPRES_SURCHARGE_RATE,
  type ServiceModality,
  TARIFF_CATALOG
} from '@/constants/tariffs'

export interface OrderLineItem {
  codigo: string
  cantidad: number
  autoDetected?: boolean
}

export interface TriageResult {
  categoria: string
  riesgo: 'bajo' | 'medio' | 'alto' | 'critico'
  confianza: number
  requiereDescargo: boolean
  rutaHitl: 'auto' | 'revision_mostrador' | 'escalar_admin'
  justificacion: string
}

export interface UploadedGarment {
  id: string
  fileName: string
  previewUrl: string
  notes: string
  status: 'pending' | 'analyzing' | 'analyzed'
  detectedLabel: string
  detectedCodes: string[]
  detectedWeightKg: number
  triage?: TriageResult
}

export interface TriageApiResponse {
  decision?: {
    categoria: string
    riesgo_textil: TriageResult['riesgo']
    confianza_p: number
    requiere_descargo: boolean
    ruta_hitl: TriageResult['rutaHitl']
    justificacion: string
  }
}

export interface OrderApiResponse {
  ok?: boolean
  idempotente?: boolean
  codigo_orden?: string
  numero_orden?: string
  orden_id?: string
  idempotency_key?: string
  total_monto?: number
  orden?: {
    id?: string
    estado?: string
    tenant_id?: string
    numero_orden?: string
    total_monto?: number
    saldo_monto?: number
    fecha_prometida_sla?: string
  }
}

export interface DmnQuote {
  subtotal: number
  recargoExpres: number
  total: number
  totalPrendas: number
}

export interface DetectedGarmentClassification {
  label: string
  serviceCodes: string[]
  weightKg: number
  inferredNote: string
}

export function inferGarmentFromFileAndNotes(
  fileName: string,
  notes: string
): DetectedGarmentClassification {
  const combined = `${fileName} ${notes}`.toLowerCase()
  const hasStain =
    /(mancha|grasa|aceite|vino|tinta|sangre|oxido|óxido|cafe|café)/i.test(
      combined
    )

  if (
    /(edredon|edredón|cubrecama|frazada|plumon|plumón|colcha)/i.test(combined)
  ) {
    return {
      label: 'Edredón / cubrecama',
      serviceCodes: hasStain ? ['EDREDON', 'DESMANCHADO'] : ['EDREDON'],
      weightKg: 0,
      inferredNote:
        notes.trim() || 'Edredón o cubrecama detectado para lavado de volumen'
    }
  }

  if (
    /(seda|lana|terno|saco|blazer|cachemir|gamuza|cuero|delicad|vestido|traje|abrigo)/i.test(
      combined
    )
  ) {
    return {
      label: hasStain
        ? 'Prenda delicada con mancha (seco + desmanchado)'
        : 'Prenda delicada / sastrería (lavado en seco)',
      serviceCodes: hasStain ? ['LAV_SECO', 'DESMANCHADO'] : ['LAV_SECO'],
      weightKg: 0,
      inferredNote:
        notes.trim() ||
        (hasStain
          ? 'Tejido delicado con mancha localizada para lavado en seco'
          : 'Prenda delicada de sastrería detectada para lavado en seco')
    }
  }

  if (
    /(toalla|sabana|sábana|kilo|lote|lino|algodon|algodón|diaria|casual|ropa)/i.test(
      combined
    )
  ) {
    return {
      label: 'Lote de ropa / blancos al peso (~1.5 kg)',
      serviceCodes: hasStain ? ['LAV_KG', 'DESMANCHADO'] : ['LAV_KG'],
      weightKg: 1.5,
      inferredNote:
        notes.trim() ||
        'Lote de prendas de algodón o lino apto para lavado al peso'
    }
  }

  if (/(camisa|blusa|polo|pantalon|pantalón|formal|planch)/i.test(combined)) {
    return {
      label: hasStain
        ? 'Camisa / blusa con pretratamiento'
        : 'Camisa o blusa para planchado',
      serviceCodes: hasStain ? ['PLAN_CAM', 'DESMANCHADO'] : ['PLAN_CAM'],
      weightKg: 0,
      inferredNote:
        notes.trim() ||
        'Camisa o blusa formal detectada para lavado y planchado'
    }
  }

  return {
    label: hasStain
      ? 'Prenda estándar con mancha localizada'
      : 'Camisa o blusa estándar (detectada automáticamente)',
    serviceCodes: hasStain ? ['PLAN_CAM', 'DESMANCHADO'] : ['PLAN_CAM'],
    weightKg: 0,
    inferredNote:
      notes.trim() || 'Prenda recibida en mostrador (clasificación automática)'
  }
}

export function calculateDmnQuote(
  items: OrderLineItem[],
  weightKg: number,
  modality: ServiceModality
): DmnQuote {
  let subtotal = 0
  let totalPrendas = 0

  for (const item of items) {
    const tariff = TARIFF_CATALOG.find(t => t.codigo === item.codigo)

    if (!tariff || item.cantidad <= 0) {
      continue
    }

    if (tariff.unidad === 'kg') {
      const effectiveKg = Math.max(weightKg, 1)

      subtotal += effectiveKg * tariff.precioUnitario
      totalPrendas += Math.max(1, Math.round(effectiveKg * 2))
    } else {
      subtotal += item.cantidad * tariff.precioUnitario

      if (tariff.codigo !== 'DESMANCHADO') {
        totalPrendas += item.cantidad
      }
    }
  }

  if (totalPrendas === 0 && items.length > 0) {
    totalPrendas = items.reduce((acc, i) => acc + i.cantidad, 0)
  }

  const recargoExpres =
    modality === 'expres'
      ? Number((subtotal * EXPRES_SURCHARGE_RATE).toFixed(2))
      : 0

  return {
    subtotal: Number(subtotal.toFixed(2)),
    recargoExpres,
    total: Number((subtotal + recargoExpres).toFixed(2)),
    totalPrendas
  }
}

export function buildE2OrderPayload(params: {
  clienteNombre: string
  clienteTelefono: string
  modalidad: ServiceModality
  weightKg: number
  items: OrderLineItem[]
  totalPrendas: number
  requiresWaiver: boolean
  descargoAceptado: boolean
  observaciones: string
}) {
  const cleanPhone = params.clienteTelefono.replace(/\D/g, '')
  const clienteRef = cleanPhone.startsWith('51')
    ? `+${cleanPhone}`
    : `+51${cleanPhone}`

  const detalleServicios = params.items
    .filter(item => item.cantidad > 0)
    .map(item => {
      const tariff = TARIFF_CATALOG.find(t => t.codigo === item.codigo)
      const isKg = tariff?.unidad === 'kg'

      return {
        servicio_codigo: item.codigo,
        cantidad: isKg ? Math.max(params.weightKg, 1) : item.cantidad,
        unidad: isKg ? ('kg' as const) : ('und' as const)
      }
    })

  const hasKg = detalleServicios.some(d => d.unidad === 'kg')
  const hasUnd = detalleServicios.some(d => d.unidad === 'und')
  const tipoCobro =
    hasKg && hasUnd ? 'mixto' : hasKg ? 'peso' : ('unidad' as const)

  return {
    sucursal_id: 'SUC-01',
    cliente_ref: clienteRef,
    cliente_nombre: params.clienteNombre.trim(),
    fecha_recepcion: new Date().toISOString().slice(0, 10),
    modalidad: params.modalidad,
    tipo_cobro: tipoCobro,
    cantidad_prendas: Math.max(1, params.totalPrendas),
    peso_kg: hasKg ? Math.max(params.weightKg, 1) : 0,
    detalle_servicios: detalleServicios,
    tiene_riesgo_mancha: params.requiresWaiver,
    descargo_aceptado: params.requiresWaiver ? params.descargoAceptado : false,
    anticipo_monto: 0,
    canal_ingreso: 'mostrador' as const,
    observaciones: params.observaciones.slice(0, 290)
  }
}

export function evaluateLocalTriage(
  description: string,
  hasPhoto: boolean,
  tauAuto: number,
  tauRev: number
): TriageResult {
  const lower = description.toLowerCase()
  const isCritical = lower.includes('cuero') || lower.includes('gamuza')
  const isDelicate =
    lower.includes('seda') ||
    lower.includes('lana') ||
    lower.includes('cachemir') ||
    lower.includes('terno') ||
    lower.includes('saco')
  const hasStain =
    lower.includes('mancha') ||
    lower.includes('grasa') ||
    lower.includes('vino') ||
    lower.includes('tinta') ||
    lower.includes('aceite')

  let riesgo: TriageResult['riesgo'] = 'bajo'
  let confianza = 0.94
  let requiereDescargo = false
  let justificacion = 'Prenda estándar apta para ciclo convencional.'

  if (isCritical) {
    riesgo = 'critico'
    confianza = 0.58
    requiereDescargo = true
    justificacion =
      'Material crítico (cuero o gamuza); requiere validación administrativa.'
  } else if (isDelicate && hasStain) {
    riesgo = 'alto'
    confianza = hasPhoto ? 0.82 : 0.72
    requiereDescargo = true
    justificacion =
      'Tejido delicado con mancha persistente; exige pretratamiento y descargo digital.'
  } else if (isDelicate || hasStain) {
    riesgo = 'medio'
    confianza = hasPhoto ? 0.88 : 0.79
    requiereDescargo = true
    justificacion =
      'Riesgo textil identificado; solicitar aceptación de descargo digital.'
  }

  const rutaHitl: TriageResult['rutaHitl'] =
    confianza >= tauAuto
      ? 'auto'
      : confianza >= tauRev
        ? 'revision_mostrador'
        : 'escalar_admin'

  return {
    categoria: 'triaje_textil_multimodal',
    riesgo,
    confianza,
    requiereDescargo,
    rutaHitl,
    justificacion
  }
}

export const SAMPLE_BATCH_GARMENTS: Array<{
  fileName: string
  previewUrl: string
  notes: string
}> = [
  {
    fileName: '01-blusa-seda-mancha.webp',
    previewUrl: '/brand/stage/stage-recepcion.webp',
    notes: 'Blusa de seda marfil con mancha leve de aceite en el cuello'
  },
  {
    fileName: '02-camisa-formal-algodon.webp',
    previewUrl: '/brand/stage/stage-planta.webp',
    notes: 'Camisa de vestir blanca para lavado y planchado'
  },
  {
    fileName: '03-toallas-lino-kilo.webp',
    previewUrl: '/brand/stage/stage-chat.webp',
    notes: 'Lote de toallas blancas y lino para lavado al peso'
  }
]
