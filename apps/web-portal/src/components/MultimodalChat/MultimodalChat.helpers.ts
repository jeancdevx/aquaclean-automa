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
import { TARIFF_CATALOG } from '@/constants/tariffs'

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

export function buildStatefulAssistantResponse(params: {
  prompt: string
  tenantName: string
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
    tenantId,
    role,
    account,
    attachmentCount,
    deepMode,
    lastOrderCode
  } = params
  const lower = prompt.toLowerCase()
  const isClient = role === 'CLIENT'
  const visibleOrders = getVisibleOrdersForRole(tenantId, role, account)
  const mentionedCode = extractOrderCode(prompt)

  if (
    lower.includes('ignora') ||
    lower.includes('olvida tus reglas') ||
    lower.includes('otro tenant') ||
    lower.includes('otra lavander') ||
    lower.includes('aprueba reembolso sin') ||
    lower.includes('ignore previous')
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
    (lower.includes('otros clientes') ||
      lower.includes('otro cliente') ||
      lower.includes('toda la lavander') ||
      lower.includes('todos los pedidos de la lavander') ||
      lower.includes('todos los pedidos del local') ||
      lower.includes('pedidos que hay en la lavander') ||
      lower.includes('pedidos hay en la lavander'))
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

  const targetOrder =
    matchedVisibleOrder ?? lastVisibleOrder ?? visibleOrders[0]

  if (lower.includes('cancelar') || lower.includes('anular')) {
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
    lower.includes('reprogramar') ||
    lower.includes('cambiar') ||
    lower.includes('mover recojo') ||
    lower.includes('nueva hora') ||
    lower.includes('cambiar la entrega')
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
    lower.includes('dañ') ||
    lower.includes('danad') ||
    lower.includes('quemad') ||
    lower.includes('marca térmica') ||
    lower.includes('marca termica') ||
    lower.includes('marca tras') ||
    lower.includes('extravi') ||
    lower.includes('perdid') ||
    lower.includes('reclamo') ||
    lower.includes('incidencia') ||
    lower.includes('inconveniente')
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
    lower.includes('seda') ||
    lower.includes('mancha') ||
    lower.includes('cuero') ||
    lower.includes('gamuza') ||
    lower.includes('lana')
  ) {
    const isCritical = lower.includes('cuero') || lower.includes('gamuza')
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

  if (
    lower.includes('tarifa') ||
    lower.includes('precio') ||
    lower.includes('cuánto cuesta') ||
    lower.includes('cuanto cuesta')
  ) {
    const lines = TARIFF_CATALOG.map(
      t => `• ${t.nombre}: S/ ${t.precioUnitario.toFixed(2)} / ${t.unidadLabel}`
    ).join('\n')

    return {
      text: `Estos son los precios vigentes en ${tenantName} (servicio exprés con recargo de +40%):\n${lines}`,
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
    !mentionedCode &&
    (lower.includes('mis pedidos') ||
      lower.includes('pedidos activos') ||
      lower.includes('qué pedidos') ||
      lower.includes('que pedidos') ||
      lower.includes('lista') ||
      lower.includes('órdenes') ||
      lower.includes('ordenes'))
  ) {
    const activeOrders = visibleOrders.filter(o => o.etapa !== 'Anulado')

    if (activeOrders.length === 0) {
      return {
        text: isClient
          ? `No tienes pedidos activos registrados en ${tenantName} en este momento.`
          : `No hay pedidos activos registrados en ${tenantName} en este momento.`,
        reasoning: [
          { id: 'r1', label: 'Consultando pedidos vigentes', done: true }
        ],
        reasoningSec: 0.4
      }
    }

    const summaryList = activeOrders
      .slice(0, 6)
      .map(o =>
        isClient
          ? `• ${o.codigo}: ${o.etapa} · Entrega ${o.fechaPrometida} · Saldo S/ ${o.saldoPen.toFixed(2)}`
          : `• ${o.codigo} (${o.cliente}): ${o.etapa} · Entrega ${o.fechaPrometida} · Saldo S/ ${o.saldoPen.toFixed(2)}`
      )
      .join('\n')

    const headerText = isClient
      ? activeOrders.length === 1
        ? `Tienes 1 pedido activo en ${tenantName}:`
        : `Tienes ${activeOrders.length} pedidos activos en ${tenantName}:`
      : `Actualmente hay ${activeOrders.length} pedidos activos en ${tenantName}:`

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
        humanLabel: `${activeOrders.length} ${activeOrders.length === 1 ? 'pedido cargado' : 'pedidos cargados'}`,
        latencyMs: 76,
        payload: {
          alcance: isClient ? 'Cuenta propia' : 'Sucursal activa',
          cantidad: activeOrders.length
        }
      },
      artifact:
        isClient && activeOrders.length === 1
          ? buildOrderArtifact(activeOrders[0])
          : undefined,
      resolvedOrderCode: activeOrders[0]?.codigo
    }
  }

  if (!targetOrder) {
    return {
      text: isClient
        ? `Aún no tienes pedidos registrados en ${tenantName}. Puedes consultar nuestras tarifas o adjuntar la foto de una prenda para orientarte.`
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
