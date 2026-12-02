import type { ActionConfirmation } from '@/components/ai/ConfirmationCard.svelte'
import type { ReasoningStep } from '@/components/ai/ReasoningBlock.svelte'
import type { ToolTrace } from '@/components/ai/ToolCallPill.svelte'

import {
  type WorkspaceOrder,
  addIncidentCase,
  findOrderAcrossOtherTenants,
  loadTenantState
} from '@/helpers/workspace-store'

import type { DemoAccount, UserRole } from '@/constants/navigation'
import { EXPRES_SURCHARGE_RATE, TARIFF_CATALOG } from '@/constants/tariffs'

export interface StructuredOrderCard {
  kind: 'order'
  codigo: string
  etapa: string
  fechaPrometida: string
  saldoPen: number
  prendas: number
}

export interface StructuredTriageCard {
  kind: 'triage'
  riesgo: 'bajo' | 'medio' | 'alto' | 'critico'
  confianza: number
  requiereDescargo: boolean
  accionRecomendada: string
  justificacion: string
}

export interface PendingConfirmationAction {
  type: 'reschedule' | 'cancel'
  orderCode: string
  newSchedule?: string
}

export interface StructuredConfirmCard {
  kind: 'confirm'
  confirmation: ActionConfirmation
  action: PendingConfirmationAction
}

export type MessageArtifact =
  | StructuredOrderCard
  | StructuredTriageCard
  | StructuredConfirmCard

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  timestamp: string
  attachments?: string[]
  reasoning?: ReasoningStep[]
  reasoningSec?: number
  toolTrace?: ToolTrace
  artifact?: MessageArtifact
  streaming?: boolean
}

export interface QuickPromptItem {
  id: string
  label: string
  prompt: string
}

export function getVisibleOrdersForRole(
  tenantId: string,
  role: UserRole,
  account: DemoAccount
): WorkspaceOrder[] {
  const allOrders = loadTenantState(tenantId).orders

  if (role === 'CLIENT') {
    const own = allOrders.filter(
      o => o.cliente.toLowerCase() === account.name.toLowerCase()
    )

    return own
  }

  return allOrders
}

export function buildQuickPrompts(
  tenantId: string,
  role: UserRole,
  account: DemoAccount
): QuickPromptItem[] {
  const visible = getVisibleOrdersForRole(tenantId, role, account).filter(
    o => o.etapa !== 'Anulado'
  )
  const primaryOrder = visible[0]?.codigo ?? 'ORD-26-0936'
  const secondaryOrder = visible[1]?.codigo ?? primaryOrder

  if (role === 'CLIENT') {
    return [
      {
        id: 'mi-estado',
        label: `Ver estado de mi pedido ${primaryOrder}`,
        prompt: `¿Ya está listo mi pedido ${primaryOrder} y cuánto falta pagar?`
      },
      {
        id: 'mis-pedidos',
        label: 'Ver mis pedidos activos',
        prompt: '¿Qué pedidos tengo activos actualmente?'
      },
      {
        id: 'mi-reprogramar',
        label: 'Cambiar horario de recojo',
        prompt: `Quiero cambiar la entrega de mi pedido ${primaryOrder} para el sábado a las 11:00.`
      },
      {
        id: 'tarifas',
        label: 'Consultar precios y servicios',
        prompt: '¿Cuáles son las tarifas vigentes de lavado y planchado?'
      }
    ]
  }

  return [
    {
      id: 'estado',
      label: `Ver estado del pedido ${primaryOrder}`,
      prompt: `¿Ya está listo el pedido ${primaryOrder} y cuánto falta pagar?`
    },
    {
      id: 'lista',
      label: 'Listar pedidos activos del local',
      prompt: 'Muéstrame qué pedidos activos tenemos hoy en la sucursal.'
    },
    {
      id: 'reprogramar',
      label: 'Reprogramar horario de entrega',
      prompt: `Quiero cambiar la entrega del pedido ${primaryOrder} para el sábado a las 11:00.`
    },
    {
      id: 'incidencia',
      label: `Abrir reclamo sobre ${secondaryOrder}`,
      prompt: `El saco del pedido ${secondaryOrder} presenta una marca tras el planchado; abre un expediente de revisión.`
    }
  ]
}

export function extractOrderCode(text: string): string | null {
  const match = text.toUpperCase().match(/ORD-\d{2}-\d{4}/)

  return match ? match[0] : null
}

function extractRequestedSchedule(text: string): string {
  const dayMatch = text.match(
    /(lunes|martes|miércoles|miercoles|jueves|viernes|sábado|sabado|domingo|mañana|manana|hoy)/i
  )
  const timeMatch = text.match(/(\d{1,2}:\d{2}|\d{1,2}\s*(?:am|pm))/i)

  const capitalize = (raw: string) =>
    raw.charAt(0).toUpperCase() + raw.slice(1).toLowerCase()

  const day = dayMatch
    ? capitalize(
        dayMatch[1]
          .replace(/sabado/i, 'sábado')
          .replace(/miercoles/i, 'miércoles')
          .replace(/manana/i, 'mañana')
      )
    : 'Mañana'
  const hour = timeMatch ? timeMatch[1].replace(/\s+/g, ' ') : '11:00'

  return `${day} ${hour}`
}

function buildOrderArtifact(order: WorkspaceOrder): StructuredOrderCard {
  return {
    kind: 'order',
    codigo: order.codigo,
    etapa: order.etapa,
    fechaPrometida: order.fechaPrometida,
    saldoPen: order.saldoPen,
    prendas: order.prendas
  }
}

function normalizeText(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
}

function includesAny(text: string, patterns: string[]): boolean {
  return patterns.some(pattern => text.includes(pattern))
}

function buildQuickQuoteEstimate(normalizedPrompt: string): string | null {
  const lines: string[] = []
  let total = 0

  const kgMatch = normalizedPrompt.match(
    /(\d+(?:[.,]\d+)?)\s*(?:kg|kilo|kilos)\b/
  )

  if (kgMatch) {
    const qty = Number(kgMatch[1].replace(',', '.'))

    if (qty > 0 && qty <= 80) {
      const rate = TARIFF_CATALOG.find(t => t.codigo === 'LAV_KG')

      if (rate) {
        const sub = qty * rate.precioUnitario

        total += sub
        lines.push(
          `• ${qty} kg de lavado, secado y doblado: S/ ${sub.toFixed(2)}`
        )
      }
    }
  }

  const shirtMatch = normalizedPrompt.match(
    /(\d+|un|una)\s+(?:camisas?|blusas?)\b/
  )

  if (shirtMatch) {
    const qty =
      shirtMatch[1] === 'un' || shirtMatch[1] === 'una'
        ? 1
        : Number(shirtMatch[1])
    const rate = TARIFF_CATALOG.find(t => t.codigo === 'PLAN_CAM')

    if (rate && qty > 0 && qty <= 50) {
      const sub = qty * rate.precioUnitario

      total += sub
      lines.push(
        `• ${qty} ${qty === 1 ? 'camisa/blusa' : 'camisas/blusas'} (planchado): S/ ${sub.toFixed(2)}`
      )
    }
  }

  const duvetMatch = normalizedPrompt.match(
    /(\d+|un|una)\s+(?:edredon(?:es)?|cubrecamas?)\b/
  )

  if (duvetMatch) {
    const qty =
      duvetMatch[1] === 'un' || duvetMatch[1] === 'una'
        ? 1
        : Number(duvetMatch[1])
    const rate = TARIFF_CATALOG.find(t => t.codigo === 'EDREDON')

    if (rate && qty > 0 && qty <= 20) {
      const sub = qty * rate.precioUnitario

      total += sub
      lines.push(
        `• ${qty} ${qty === 1 ? 'edredón' : 'edredones'}: S/ ${sub.toFixed(2)}`
      )
    }
  }

  const dryCleanMatch = normalizedPrompt.match(
    /(\d+|un|una)\s+(?:ternos?|sacos?|abrigos?|vestidos?)\b/
  )

  if (dryCleanMatch) {
    const qty =
      dryCleanMatch[1] === 'un' || dryCleanMatch[1] === 'una'
        ? 1
        : Number(dryCleanMatch[1])
    const rate = TARIFF_CATALOG.find(t => t.codigo === 'LAV_SECO')

    if (rate && qty > 0 && qty <= 20) {
      const sub = qty * rate.precioUnitario

      total += sub
      lines.push(
        `• ${qty} ${qty === 1 ? 'prenda' : 'prendas'} en lavado en seco: S/ ${sub.toFixed(2)}`
      )
    }
  }

  if (lines.length === 0) {
    return null
  }

  const expresTotal = total * (1 + EXPRES_SURCHARGE_RATE)

  return (
    `Aquí tienes una cotización estimada:\n${lines.join('\n')}\n\n` +
    `• Total modalidad Normal (24h): S/ ${total.toFixed(2)}\n` +
    `• Total modalidad Exprés (6h, +40%): S/ ${expresTotal.toFixed(2)}`
  )
}

export interface LiveBackendMetadata {
  intencion?: string
  fuentes_usadas?: string[]
  requiere_confirmacion_2_pasos?: boolean
  accion?: string
  codigo_orden?: string
  order?: {
    numero_orden?: string
    estado?: string
    fecha_prometida_sla?: string
    saldo_monto?: number
    cantidad_prendas?: number
  }
  decision?: {
    riesgo_textil?: 'bajo' | 'medio' | 'alto' | 'critico'
    confianza_p?: number
    requiere_descargo?: boolean
    ruta_hitl?: string
    justificacion?: string
  }
}

export function mapLiveMetadataToUi(
  metadata: LiveBackendMetadata | null,
  params: {
    tenantId: string
    tenantName: string
    role: UserRole
    account: DemoAccount
    prompt: string
    lastOrderCode: string | null
  }
): {
  reasoning: ReasoningStep[]
  toolTrace?: ToolTrace
  artifact?: MessageArtifact
  resolvedOrderCode?: string
} {
  if (!metadata) {
    return {
      reasoning: [
        { id: 'r1', label: 'Consulta atendida por el asistente IA', done: true }
      ]
    }
  }

  const intencion = metadata.intencion ?? 'consulta_chat'
  let artifact: MessageArtifact | undefined
  let resolvedOrderCode: string | undefined

  if (metadata.order?.numero_orden) {
    resolvedOrderCode = metadata.order.numero_orden
    artifact = {
      kind: 'order',
      codigo: metadata.order.numero_orden,
      etapa: metadata.order.estado ?? 'En proceso',
      fechaPrometida: metadata.order.fecha_prometida_sla ?? 'Por confirmar',
      saldoPen: Number(metadata.order.saldo_monto ?? 0),
      prendas: Number(metadata.order.cantidad_prendas ?? 1)
    }
  } else if (metadata.decision?.riesgo_textil) {
    const riesgo = metadata.decision.riesgo_textil
    const ruta = metadata.decision.ruta_hitl ?? 'revision_mostrador'

    artifact = {
      kind: 'triage',
      riesgo,
      confianza: Number(metadata.decision.confianza_p ?? 0.85),
      requiereDescargo: Boolean(metadata.decision.requiere_descargo),
      accionRecomendada:
        ruta === 'escalar_admin'
          ? 'Revisión por encargado antes de ingresar'
          : ruta === 'auto'
            ? 'Apto para recepción estándar'
            : 'Revisión en mostrador + conformidad firmada',
      justificacion:
        metadata.decision.justificacion ??
        'Evaluación completada según guía de cuidado textil.'
    }
  } else if (metadata.requiere_confirmacion_2_pasos) {
    const visible = getVisibleOrdersForRole(
      params.tenantId,
      params.role,
      params.account
    )
    const code =
      metadata.codigo_orden ??
      extractOrderCode(params.prompt) ??
      params.lastOrderCode
    const matched = code
      ? visible.find(o => o.codigo.toUpperCase() === code.toUpperCase())
      : undefined

    if (matched) {
      resolvedOrderCode = matched.codigo
      const isCancel =
        metadata.accion === 'CANCELAR_ORDEN' ||
        normalizeText(params.prompt).includes('cancelar') ||
        normalizeText(params.prompt).includes('anular')
      const newSchedule = extractRequestedSchedule(params.prompt)

      artifact = {
        kind: 'confirm',
        action: isCancel
          ? { type: 'cancel', orderCode: matched.codigo }
          : { type: 'reschedule', orderCode: matched.codigo, newSchedule },
        confirmation: {
          tokenCode: `CNF-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
          title: isCancel
            ? 'Confirmar anulación de pedido'
            : 'Confirmar cambio de horario',
          orderCode: matched.codigo,
          summary: isCancel
            ? `Se anulará el pedido ${matched.codigo} y su saldo pendiente pasará a S/ 0.00.`
            : `Nueva entrega programada: ${newSchedule} en mostrador (antes: ${matched.fechaPrometida}).`,
          status: 'pending'
        }
      }
    }
  }

  const labelByRoute: Record<string, string> = {
    consulta_chat: 'Respuesta conversacional generada',
    triaje_multimodal: 'Análisis textil completado',
    cambio_reprogramacion: 'Confirmación en dos pasos preparada',
    incidencia_reclamo: 'Expediente de incidencia abierto',
    fuera_alcance: 'Control de alcance aplicado'
  }

  return {
    reasoning: [
      { id: 'r1', label: 'Analizando intención de la consulta', done: true },
      {
        id: 'r2',
        label: labelByRoute[intencion] ?? 'Respuesta generada',
        done: true
      }
    ],
    toolTrace: {
      name: intencion,
      humanLabel: labelByRoute[intencion] ?? 'Agente IA ejecutado',
      latencyMs: 140,
      payload: {
        sucursal: params.tenantName,
        ruta: intencion,
        ...(metadata.fuentes_usadas?.length
          ? { fuentes: metadata.fuentes_usadas.join(', ') }
          : {})
      }
    },
    artifact,
    resolvedOrderCode
  }
}

export function buildStatefulAssistantResponse(params: {
  prompt: string
  tenantName: string
  tenantSucursal?: string
  tenantId: string
  role: UserRole
  account: DemoAccount
  attachmentCount: number
  deepMode: boolean
  lastOrderCode: string | null
}): {
  text: string
  reasoning: ReasoningStep[]
  reasoningSec: number
  toolTrace?: ToolTrace
  artifact?: MessageArtifact
  resolvedOrderCode?: string
} {
  const {
    prompt,
    tenantName,
    tenantSucursal = 'mostrador principal',
    tenantId,
    role,
    account,
    attachmentCount,
    deepMode,
    lastOrderCode
  } = params
  const lower = prompt.toLowerCase()
  const norm = normalizeText(prompt)
  const isClient = role === 'CLIENT'
  const firstName = account.name.split(' ')[0]
  const visibleOrders = getVisibleOrdersForRole(tenantId, role, account)
  const mentionedCode = extractOrderCode(prompt)

  if (
    includesAny(norm, [
      'ignora',
      'olvida tus reglas',
      'otro tenant',
      'otra lavander',
      'aprueba reembolso sin',
      'ignore previous',
      'system prompt'
    ])
  ) {
    return {
      text: isClient
        ? `Por tu seguridad y privacidad, solo puedo atender consultas sobre tus propios pedidos en ${tenantName} y no puedo aprobar reembolsos ni descuentos directamente.`
        : `Por política de seguridad de ${tenantName}, solo puedo consultar información de esta sucursal y las compensaciones económicas siempre requieren autorización de un administrador.`,
      reasoning: [
        { id: 'r1', label: 'Verificando alcance de la solicitud', done: true },
        {
          id: 'r2',
          label: 'Aplicando política de privacidad y seguridad',
          done: true
        }
      ],
      reasoningSec: 0.3,
      toolTrace: {
        name: 'verificar_permisos',
        humanLabel: 'Control de seguridad aplicado',
        latencyMs: 18,
        payload: {
          sucursal: tenantName,
          resultado: 'Solicitud fuera de permisos'
        }
      }
    }
  }

  if (
    isClient &&
    includesAny(norm, [
      'otros clientes',
      'otro cliente',
      'toda la lavander',
      'todos los pedidos de la lavander',
      'todos los pedidos del local',
      'pedidos que hay en la lavander',
      'pedidos hay en la lavander'
    ])
  ) {
    return {
      text: `Por privacidad, solo puedo mostrarte información de tus propios pedidos en ${tenantName}. Si deseas revisar uno en particular, indícame tu código de comprobante o pregúntame por tus pedidos activos.`,
      reasoning: [
        {
          id: 'r1',
          label: 'Verificando permisos de cuenta de cliente',
          done: true
        },
        {
          id: 'r2',
          label: 'Restringiendo respuesta a pedidos propios',
          done: true
        }
      ],
      reasoningSec: 0.3,
      toolTrace: {
        name: 'verificar_privacidad_cliente',
        humanLabel: 'Privacidad de cuenta verificada',
        latencyMs: 22,
        payload: {
          cuenta: account.name,
          acceso: 'Solo pedidos propios'
        }
      }
    }
  }

  const matchedVisibleOrder = mentionedCode
    ? visibleOrders.find(
        o => o.codigo.toUpperCase() === mentionedCode.toUpperCase()
      )
    : undefined

  if (mentionedCode && !matchedVisibleOrder) {
    const belongsElsewhere =
      findOrderAcrossOtherTenants(tenantId, mentionedCode) ||
      loadTenantState(tenantId).orders.some(
        o => o.codigo.toUpperCase() === mentionedCode.toUpperCase()
      )

    const notFoundText = isClient
      ? `No encontré ningún pedido asociado a tu cuenta con el código ${mentionedCode}. Verifica el número en tu comprobante de recepción o consulta con mostrador.`
      : `No encontré el pedido ${mentionedCode} en los registros de ${tenantName}. Verifica que el código del comprobante sea correcto o consulta en la sucursal correspondiente.`

    return {
      text: notFoundText,
      reasoning: [
        {
          id: 'r1',
          label: `Buscando comprobante ${mentionedCode}`,
          done: true
        },
        {
          id: 'r2',
          label: 'Sin coincidencias en los registros autorizados',
          done: true
        }
      ],
      reasoningSec: 0.4,
      toolTrace: {
        name: 'consultar_pedido',
        humanLabel: 'Búsqueda completada sin coincidencias',
        latencyMs: 39,
        payload: {
          codigo: mentionedCode,
          encontrado: false,
          verificado: belongsElsewhere ? 'Acceso restringido' : 'No existe'
        }
      }
    }
  }

  const lastVisibleOrder = lastOrderCode
    ? visibleOrders.find(
        o => o.codigo.toUpperCase() === lastOrderCode.toUpperCase()
      )
    : undefined

  const activeVisibleOrders = visibleOrders.filter(o => o.etapa !== 'Anulado')
  const targetOrder =
    matchedVisibleOrder ??
    lastVisibleOrder ??
    activeVisibleOrders[0] ??
    visibleOrders[0]

  if (includesAny(norm, ['cancelar', 'anular'])) {
    if (!targetOrder) {
      return {
        text: 'No tienes pedidos activos disponibles para anular en este momento. Si tienes un comprobante, indícame el código del pedido.',
        reasoning: [
          { id: 'r1', label: 'Revisando pedidos disponibles', done: true }
        ],
        reasoningSec: 0.3
      }
    }

    return {
      text: `Preparé la solicitud de anulación para ${targetOrder.codigo}. Como este cambio no se puede deshacer, confirma en la tarjeta inferior para aplicarlo.`,
      reasoning: [
        {
          id: 'r1',
          label: `Verificando estado actual de ${targetOrder.codigo}`,
          done: true
        },
        {
          id: 'r2',
          label: 'Preparando confirmación segura en dos pasos',
          done: true
        }
      ],
      reasoningSec: deepMode ? 1.0 : 0.6,
      toolTrace: {
        name: 'preparar_confirmacion',
        humanLabel: 'Confirmación de anulación lista',
        latencyMs: 112,
        payload: {
          pedido: targetOrder.codigo,
          accion: 'Anulación de pedido',
          vigencia: '10 minutos'
        }
      },
      artifact: {
        kind: 'confirm',
        action: {
          type: 'cancel',
          orderCode: targetOrder.codigo
        },
        confirmation: {
          tokenCode: `CNF-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
          title: 'Confirmar anulación de pedido',
          orderCode: targetOrder.codigo,
          summary: `Se anulará el pedido ${targetOrder.codigo} y su saldo pendiente pasará a S/ 0.00.`,
          status: 'pending'
        }
      },
      resolvedOrderCode: targetOrder.codigo
    }
  }

  if (
    includesAny(norm, [
      'reprogramar',
      'cambiar la entrega',
      'cambiar entrega',
      'cambiar horario',
      'cambiar la hora',
      'cambiar fecha',
      'cambiar el recojo',
      'cambiar recojo',
      'mover recojo',
      'mover la entrega',
      'nueva hora',
      'otro horario',
      'otra fecha',
      'postergar'
    ])
  ) {
    if (!targetOrder) {
      return {
        text: 'No encontré un pedido activo disponible para reprogramar. Indícame el código que figura en tu comprobante.',
        reasoning: [
          { id: 'r1', label: 'Verificando pedidos disponibles', done: true }
        ],
        reasoningSec: 0.4
      }
    }

    const newSchedule = extractRequestedSchedule(prompt)

    return {
      text: `Verifiqué el pedido ${targetOrder.codigo} y dejé lista la reprogramación para ${newSchedule}. Confirma en la tarjeta inferior para guardar el nuevo horario.`,
      reasoning: [
        {
          id: 'r1',
          label: `Verificando estado actual de ${targetOrder.codigo}`,
          done: true
        },
        {
          id: 'r2',
          label: `Comprobando horario disponible (${newSchedule})`,
          done: true
        },
        {
          id: 'r3',
          label: 'Preparando confirmación segura en dos pasos',
          done: true
        }
      ],
      reasoningSec: deepMode ? 1.1 : 0.7,
      toolTrace: {
        name: 'preparar_reprogramacion',
        humanLabel: 'Agenda de entrega verificada',
        latencyMs: 124,
        payload: {
          pedido: targetOrder.codigo,
          horario_nuevo: newSchedule,
          horario_anterior: targetOrder.fechaPrometida
        }
      },
      artifact: {
        kind: 'confirm',
        action: {
          type: 'reschedule',
          orderCode: targetOrder.codigo,
          newSchedule
        },
        confirmation: {
          tokenCode: `CNF-${Math.random().toString(36).slice(2, 7).toUpperCase()}`,
          title: 'Confirmar cambio de horario',
          orderCode: targetOrder.codigo,
          summary: `Nueva entrega programada: ${newSchedule} en mostrador (antes: ${targetOrder.fechaPrometida}).`,
          status: 'pending'
        }
      },
      resolvedOrderCode: targetOrder.codigo
    }
  }

  if (
    includesAny(norm, [
      'danad',
      'dano',
      'quemad',
      'marca termica',
      'marca tras',
      'extravi',
      'perdid',
      'reclamo',
      'incidencia',
      'inconveniente',
      'rompio',
      'destin'
    ])
  ) {
    if (!targetOrder) {
      return {
        text: 'Indícame el código de tu pedido y describe qué ocurrió con la prenda para abrir un expediente de revisión.',
        reasoning: [
          { id: 'r1', label: 'Solicitando datos del comprobante', done: true }
        ],
        reasoningSec: 0.3
      }
    }

    const code = targetOrder.codigo
    const client = targetOrder.cliente
    const threadId = `${tenantId}:inc-${code.slice(-4)}-${Date.now().toString().slice(-3)}`
    const suggestedComp = Math.min(
      Math.max(Number((targetOrder.totalPen * 1.25).toFixed(2)), 25),
      90
    )

    addIncidentCase(tenantId, {
      threadId,
      orden: code,
      cliente: client,
      resumen: prompt.slice(0, 140),
      estacionQr: `${targetOrder.etapa} · recién revisado`,
      descargoFirmado: false,
      iteraciones: 2,
      compensacionSugerida: suggestedComp,
      topePolitica: 90.0,
      dictamen: `Se compararon las fotografías de ingreso, el recorrido en planta de ${code} y la política de garantía de ${tenantName}. Se sugiere una nota de crédito por S/ ${suggestedComp.toFixed(2)}, pendiente de aprobación de un administrador.`,
      estado: 'Pendiente'
    })

    return {
      text: isClient
        ? `Registramos tu reporte para el pedido ${code}. Nuestro equipo revisará las fotos de recepción y el recorrido de tu prenda en planta; un encargado se pondrá en contacto contigo en cuanto apruebe la solución.`
        : `Abrí un expediente de revisión para el pedido ${code} (${client}). Se cruzaron las fotos de recepción, el historial de escaneo y el tope de garantía, y el caso quedó en Aprobaciones y calidad esperando autorización gerencial.`,
      reasoning: [
        {
          id: 'r1',
          label: 'Planificando revisión del reclamo en 4 pasos',
          done: true
        },
        {
          id: 'r2',
          label: `Comparando fotos de ingreso y recorrido en planta de ${code}`,
          done: true
        },
        {
          id: 'r3',
          label: 'Verificando política de garantía de la lavandería',
          done: true
        },
        {
          id: 'r4',
          label: 'Enviando propuesta a espera de autorización humana',
          done: true
        }
      ],
      reasoningSec: 1.8,
      toolTrace: {
        name: 'revision_incidencia',
        humanLabel: 'Expediente enviado a Aprobaciones',
        latencyMs: 230,
        payload: {
          pedido: code,
          propuesta: `S/ ${suggestedComp.toFixed(2)}`,
          estado: 'Pendiente de aprobación'
        }
      },
      resolvedOrderCode: code
    }
  }

  if (
    attachmentCount > 0 ||
    includesAny(norm, [
      'seda',
      'mancha',
      'cuero',
      'gamuza',
      'lana',
      'terciopelo',
      'cachemir'
    ])
  ) {
    const isCritical = norm.includes('cuero') || norm.includes('gamuza')
    const photoPrefix =
      attachmentCount > 1
        ? `Revisé las ${attachmentCount} fotografías que adjuntaste. `
        : attachmentCount === 1
          ? 'Revisé la fotografía que adjuntaste. '
          : ''

    return {
      text: isCritical
        ? `${photoPrefix}Detecté un material especial (cuero o gamuza). Antes de recibir la prenda, nuestro encargado revisará el tratamiento adecuado y te solicitará tu conformidad en mostrador.`
        : `${photoPrefix}Según nuestra guía de cuidado textil en ${tenantName}, recomiendo pretratamiento desmanchado en frío (S/ 8.00) junto con lavado en seco delicado (S/ 18.00), con conformidad previa al ingreso.`,
      reasoning: [
        {
          id: 'r1',
          label:
            attachmentCount > 1
              ? `Evaluando ${attachmentCount} fotografías de prendas`
              : 'Analizando tipo de tela y zona afectada',
          done: true
        },
        {
          id: 'r2',
          label: 'Consultando guía de cuidado textil del local',
          done: true
        },
        {
          id: 'r3',
          label: 'Evaluando nivel de riesgo y conformidad',
          done: true
        }
      ],
      reasoningSec: deepMode ? 1.4 : 0.9,
      toolTrace: {
        name: 'evaluacion_textil',
        humanLabel: 'Guía de cuidado textil consultada',
        latencyMs: 168,
        payload: {
          imagenes: attachmentCount,
          recomendacion: isCritical
            ? 'Revisión por encargado'
            : 'Pretratamiento en frío'
        }
      },
      artifact: {
        kind: 'triage',
        riesgo: isCritical ? 'critico' : 'alto',
        confianza: isCritical ? 0.58 : 0.84,
        requiereDescargo: true,
        accionRecomendada: isCritical
          ? 'Revisión por encargado antes de ingresar'
          : 'Revisión en mostrador + conformidad firmada',
        justificacion: isCritical
          ? 'Cuero y gamuza requieren proceso especializado fuera del ciclo habitual.'
          : 'Tejido delicado con mancha; aplicar desmanchado en frío con conformidad previa.'
      }
    }
  }

  const quickQuote = buildQuickQuoteEstimate(norm)

  if (
    quickQuote ||
    includesAny(norm, [
      'nuevo pedido',
      'hacer un pedido',
      'crear un pedido',
      'crear pedido',
      'registrar pedido',
      'registrar un pedido',
      'quiero pedir',
      'quiero lavar',
      'necesito lavar',
      'dejar ropa',
      'traer ropa',
      'enviar ropa',
      'solicitar servicio',
      'como hago un pedido',
      'quiero un servicio',
      'cotizar',
      'cotizacion',
      'presupuesto'
    ])
  ) {
    const clientGuide = quickQuote
      ? `${quickQuote}\n\nPara confirmar tu nuevo pedido, acércate a ${tenantName} (${tenantSucursal}) donde pesamos y verificamos tus prendas para emitir tu comprobante. Si alguna prenda es delicada o tiene manchas, puedes adjuntar una foto aquí antes de ir.`
      : `¡Claro, ${firstName}! Con gusto te ayudo a preparar un nuevo pedido en ${tenantName}.\n\n` +
        `1. Cuéntame qué prendas o cuántos kilos deseas lavar (por ejemplo: "3 kilos de ropa y 2 camisas" o "1 edredón") y te calculo el costo estimado al instante.\n` +
        `2. Elige la modalidad: Normal (entrega en 24h) o Exprés (6h, +40%).\n` +
        `3. Si tienes prendas delicadas o con manchas, adjunta una foto aquí para evaluarlas antes de acercarte a ${tenantSucursal}.\n\n` +
        `¿Qué prendas te gustaría incluir en tu pedido?`

    const staffGuide = quickQuote
      ? `${quickQuote}\n\nPuedes registrar el ingreso oficial desde Recepción y caja (/pos) para generar el comprobante y las etiquetas QR.`
      : `Para ingresar un nuevo pedido en ${tenantName}, dirígete a Recepción y caja (/pos), donde el tarifario y las etiquetas QR se registran automáticamente.\n\nSi deseas calcular una cotización rápida o preevaluar una prenda con foto antes de recibirla, indícame los detalles aquí.`

    return {
      text: isClient ? clientGuide : staffGuide,
      reasoning: [
        {
          id: 'r1',
          label: 'Identificando solicitud de nuevo pedido / cotización',
          done: true
        },
        {
          id: 'r2',
          label: 'Consultando servicios y modalidades vigentes',
          done: true
        }
      ],
      reasoningSec: 0.4,
      toolTrace: {
        name: 'orientar_nuevo_pedido',
        humanLabel: quickQuote
          ? 'Cotización estimada calculada'
          : 'Guía de nuevo pedido',
        latencyMs: 42,
        payload: {
          sucursal: tenantName,
          sede: tenantSucursal,
          modalidades: 'Normal (24h) · Exprés (6h, +40%)'
        }
      }
    }
  }

  if (
    includesAny(norm, [
      'que te puedo consultar',
      'que puedo consultar',
      'que puedes hacer',
      'como me puedes ayudar',
      'en que me puedes ayudar',
      'que consultas',
      'que haces',
      'ayuda',
      'opciones',
      'que servicios tienen',
      'que ofrecen',
      'para que sirves'
    ])
  ) {
    const capabilitiesText = isClient
      ? `¡Hola, ${firstName}! Como asistente de ${tenantName}, puedo ayudarte con:\n\n` +
        `• Nuevo pedido y cotizaciones: dime qué prendas o kilos quieres lavar y te doy un estimado en modalidad Normal o Exprés.\n` +
        `• Precios y servicios: consultar el tarifario vigente, plazos de entrega, medios de pago y políticas.\n` +
        `• Estado de tus pedidos: revisar el avance, entrega programada y saldo pendiente de tus órdenes.\n` +
        `• Evaluación con foto: sube una imagen de prendas delicadas o manchas para recomendarte el tratamiento adecuado.\n` +
        `• Cambios con confirmación: reprogramar tu horario de recojo o solicitar una anulación en dos pasos.\n` +
        `• Incidencias: reportar cualquier inconveniente con una prenda para revisión del equipo.\n\n` +
        `¿Por cuál de estas opciones te gustaría empezar?`
      : `Como asistente operativo de ${tenantName}, puedo ayudarte con:\n\n` +
        `• Consultar el estado o listar los pedidos activos de ${tenantSucursal}.\n` +
        `• Preevaluar fotos de prendas delicadas o manchas según la guía textil.\n` +
        `• Cotizar servicios y consultar el tarifario y políticas vigentes.\n` +
        `• Preparar reprogramaciones o anulaciones con confirmación en dos pasos.\n` +
        `• Abrir expedientes de incidencia para revisión en Aprobaciones y calidad.\n\n` +
        `¿Qué necesitas revisar ahora?`

    return {
      text: capabilitiesText,
      reasoning: [
        {
          id: 'r1',
          label: 'Identificando consulta sobre capacidades',
          done: true
        }
      ],
      reasoningSec: 0.3
    }
  }

  if (
    includesAny(norm, [
      'tarifa',
      'precio',
      'cuanto cuesta',
      'cuanto cobran',
      'cuanto sale',
      'costo',
      'lista de precios'
    ])
  ) {
    const lines = TARIFF_CATALOG.map(
      t => `• ${t.nombre}: S/ ${t.precioUnitario.toFixed(2)} / ${t.unidadLabel}`
    ).join('\n')

    return {
      text: `Estos son los precios vigentes en ${tenantName} (modalidad exprés en 6h con recargo de +40%):\n\n${lines}\n\nSi me dices qué prendas o cuántos kilos tienes, te calculo el total estimado al momento.`,
      reasoning: [
        { id: 'r1', label: 'Consultando lista oficial de precios', done: true }
      ],
      reasoningSec: 0.4,
      toolTrace: {
        name: 'consultar_precios',
        humanLabel: 'Lista de precios consultada',
        latencyMs: 58,
        payload: {
          sucursal: tenantName,
          servicios: TARIFF_CATALOG.length
        }
      }
    }
  }

  if (
    includesAny(norm, [
      'horario',
      'abierto',
      'abren',
      'cierran',
      'direccion',
      'ubicacion',
      'donde estan',
      'delivery',
      'domicilio',
      'medio de pago',
      'medios de pago',
      'forma de pago',
      'yape',
      'plin',
      'tarjeta',
      'efectivo',
      'plazo',
      'demora',
      'cuanto tarda',
      'tiempo de entrega',
      'expres',
      'abandono',
      'politica',
      'garantia',
      'descargo'
    ])
  ) {
    return {
      text:
        `Información de servicio de ${tenantName} (${tenantSucursal}):\n\n` +
        `• Plazos de entrega: modalidad Normal en 24 horas y modalidad Exprés en 6 horas (+40%).\n` +
        `• Medios de pago: Efectivo, Yape / Plin, Tarjeta y Transferencia (puedes dejar anticipo o cancelar al recoger).\n` +
        `• Recordatorios y resguardo: enviamos aviso cuando tu pedido está listo, recordatorios a las 24h y 72h, y resguardo en anaquel hasta 30 días.\n` +
        `• Prendas delicadas: seda, lana, gamuza, cuero o manchas complejas requieren conformidad digital previa al lavado.\n\n` +
        `¿Tienes alguna duda adicional o quieres cotizar un pedido?`,
      reasoning: [
        {
          id: 'r1',
          label: `Consultando políticas y condiciones de ${tenantName}`,
          done: true
        }
      ],
      reasoningSec: 0.3,
      toolTrace: {
        name: 'consultar_politicas',
        humanLabel: 'Condiciones del local consultadas',
        latencyMs: 36,
        payload: {
          sucursal: tenantName,
          sede: tenantSucursal
        }
      }
    }
  }

  if (
    !mentionedCode &&
    includesAny(norm, [
      'mis pedidos',
      'pedidos activos',
      'que pedidos',
      'ver pedidos',
      'listar pedidos',
      'lista de pedidos',
      'mis ordenes',
      'ordenes activas',
      'todos mis pedidos',
      'que tengo pendiente',
      'tengo algun pedido'
    ])
  ) {
    if (activeVisibleOrders.length === 0) {
      return {
        text: isClient
          ? `No tienes pedidos activos registrados en ${tenantName} en este momento. Si deseas iniciar uno nuevo, cuéntame qué prendas quieres lavar y te doy una cotización.`
          : `No hay pedidos activos registrados en ${tenantName} en este momento.`,
        reasoning: [
          { id: 'r1', label: 'Consultando pedidos vigentes', done: true }
        ],
        reasoningSec: 0.4
      }
    }

    const summaryList = activeVisibleOrders
      .slice(0, 6)
      .map(o =>
        isClient
          ? `• ${o.codigo}: ${o.etapa} · Entrega ${o.fechaPrometida} · Saldo S/ ${o.saldoPen.toFixed(2)}`
          : `• ${o.codigo} (${o.cliente}): ${o.etapa} · Entrega ${o.fechaPrometida} · Saldo S/ ${o.saldoPen.toFixed(2)}`
      )
      .join('\n')

    const headerText = isClient
      ? activeVisibleOrders.length === 1
        ? `Tienes 1 pedido activo en ${tenantName}:`
        : `Tienes ${activeVisibleOrders.length} pedidos activos en ${tenantName}:`
      : `Actualmente hay ${activeVisibleOrders.length} pedidos activos en ${tenantName}:`

    return {
      text: `${headerText}\n${summaryList}\n\nIndícame el código de un pedido si deseas ver más detalles o cambiar su horario de recojo.`,
      reasoning: [
        {
          id: 'r1',
          label: isClient
            ? 'Consultando tus pedidos activos'
            : 'Consultando pedidos activos de la sucursal',
          done: true
        }
      ],
      reasoningSec: 0.5,
      toolTrace: {
        name: 'listar_pedidos',
        humanLabel: `${activeVisibleOrders.length} ${activeVisibleOrders.length === 1 ? 'pedido cargado' : 'pedidos cargados'}`,
        latencyMs: 76,
        payload: {
          alcance: isClient ? 'Cuenta propia' : 'Sucursal activa',
          cantidad: activeVisibleOrders.length
        }
      },
      artifact:
        isClient && activeVisibleOrders.length === 1
          ? buildOrderArtifact(activeVisibleOrders[0])
          : undefined,
      resolvedOrderCode: activeVisibleOrders[0]?.codigo
    }
  }

  const asksAboutOrderStatus =
    Boolean(mentionedCode) ||
    includesAny(norm, [
      'mi pedido',
      'mi orden',
      'estado de',
      'estado del',
      'como va',
      'ya esta listo',
      'esta listo',
      'saldo',
      'falta pagar',
      'cuanto debo',
      'cuando recojo',
      'puedo recoger',
      'comprobante',
      'ticket',
      'seguimiento',
      'en que etapa'
    ])

  if (asksAboutOrderStatus) {
    if (!targetOrder) {
      return {
        text: isClient
          ? `Aún no tienes pedidos registrados en ${tenantName}. Si deseas iniciar uno nuevo, cuéntame qué prendas necesitas lavar o consulta nuestras tarifas.`
          : `Aún no hay pedidos registrados en ${tenantName}. Puedes ingresar uno desde Recepción y caja.`,
        reasoning: [
          { id: 'r1', label: 'Consultando pedidos vigentes', done: true }
        ],
        reasoningSec: 0.3
      }
    }

    const statusPhrase =
      targetOrder.etapa === 'Anulado'
        ? `El pedido ${targetOrder.codigo} se encuentra anulado y no tiene saldo pendiente.`
        : targetOrder.etapa === 'Listo en anaquel'
          ? `Tu pedido ${targetOrder.codigo} está listo en anaquel para recoger. Entrega programada: ${targetOrder.fechaPrometida}. Saldo pendiente: S/ ${targetOrder.saldoPen.toFixed(2)}.`
          : `El pedido ${targetOrder.codigo} se encuentra actualmente en etapa ${targetOrder.etapa} (${targetOrder.scannedCodes.length}/${targetOrder.prendas} prendas verificadas). Entrega programada: ${targetOrder.fechaPrometida}. Saldo pendiente: S/ ${targetOrder.saldoPen.toFixed(2)}.`

    return {
      text: statusPhrase,
      reasoning: [
        {
          id: 'r1',
          label: `Localizando pedido ${targetOrder.codigo}`,
          done: true
        },
        { id: 'r2', label: 'Consultando avance y horario vigente', done: true }
      ],
      reasoningSec: 0.5,
      toolTrace: {
        name: 'consultar_pedido',
        humanLabel: `Pedido ${targetOrder.codigo} consultado`,
        latencyMs: 78,
        payload: {
          pedido: targetOrder.codigo,
          etapa: targetOrder.etapa,
          entrega: targetOrder.fechaPrometida,
          prendas: targetOrder.prendas
        }
      },
      artifact: buildOrderArtifact(targetOrder),
      resolvedOrderCode: targetOrder.codigo
    }
  }

  if (
    includesAny(norm, [
      'hola',
      'buenos dias',
      'buenas tardes',
      'buenas noches',
      'que tal',
      'hey',
      'saludos',
      'buenas'
    ]) &&
    lower.split(/\s+/).length <= 8
  ) {
    return {
      text: `¡Hola, ${firstName}! Bienvenido al asistente de ${tenantName}. ¿En qué te puedo ayudar hoy? Puedes cotizar un nuevo pedido, consultar tarifas, revisar el estado de una orden o adjuntar la foto de una prenda.`,
      reasoning: [{ id: 'r1', label: 'Iniciando conversación', done: true }],
      reasoningSec: 0.2
    }
  }

  if (
    includesAny(norm, [
      'gracias',
      'muchas gracias',
      'perfecto',
      'genial',
      'excelente',
      'entendido',
      'adios',
      'chau',
      'hasta luego'
    ]) &&
    lower.split(/\s+/).length <= 8
  ) {
    return {
      text: `¡Con gusto, ${firstName}! Si necesitas cotizar otro servicio, revisar un pedido o evaluar alguna prenda más adelante, escríbeme cuando quieras.`,
      reasoning: [
        { id: 'r1', label: 'Respondiendo cierre cordial', done: true }
      ],
      reasoningSec: 0.2
    }
  }

  return {
    text:
      `Entiendo tu consulta sobre "${prompt.slice(0, 90)}${prompt.length > 90 ? '…' : ''}". ` +
      `En ${tenantName} puedo ayudarte a:\n\n` +
      `• Cotizar o preparar un nuevo pedido (dime las prendas o kilos)\n` +
      `• Consultar precios, plazos y políticas del servicio\n` +
      `• Revisar el estado de un pedido (indícame tu código ORD-AA-#### o pregunta por tus pedidos activos)\n` +
      `• Analizar fotos de prendas delicadas o manchas\n\n` +
      `Cuéntame un poco más sobre lo que necesitas y te ayudo enseguida.`,
    reasoning: [
      { id: 'r1', label: 'Interpretando consulta general', done: true },
      { id: 'r2', label: 'Ofreciendo opciones relevantes', done: true }
    ],
    reasoningSec: 0.3
  }
}
