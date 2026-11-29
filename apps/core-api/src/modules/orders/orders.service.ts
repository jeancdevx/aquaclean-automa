import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from '@nestjs/common'

import { DatabaseService } from '@/core/database/database.service'
import { MetricsService } from '@/core/telemetry/metrics.service'

import { AuthUser } from '@/common/types/auth-user.type'

import { N8nClientService } from '@/integrations/n8n/n8n-client.service'

import { CreateOrderDto } from '@/modules/orders/dto/create-order.dto'
import { PlantStation, QrScanDto } from '@/modules/orders/dto/qr-scan.dto'

const STATION_TO_ORDER_STATUS: Record<PlantStation, string> = {
  INGRESO: 'EN_PLANTA',
  LAVADO: 'EN_PLANTA',
  QC_OK: 'EN_PLANTA',
  QC_REPROC: 'QC_REPROCESO',
  ANAQUEL: 'LISTA_ANAQUEL',
  ENTREGA: 'ENTREGADA',
  INCIDENCIA: 'CERRADA_INCIDENCIA'
}

const TERMINAL_STATES = new Set([
  'ENTREGADA',
  'ANULADA',
  'CERRADA_ABANDONO',
  'CERRADA_INCIDENCIA'
])

@Injectable()
export class OrdersService {
  constructor(
    private readonly db: DatabaseService,
    private readonly n8n: N8nClientService,
    private readonly metrics: MetricsService
  ) {}

  async createViaE2(user: AuthUser, dto: CreateOrderDto) {
    const payload = {
      ...dto,
      tenant_id: user.tenantId
    }
    const result = await this.n8n.forwardOrderToE2(payload)

    this.metrics.e2OrdersTotal.inc({
      tenant_id: user.tenantId,
      status: String(result.status)
    })

    if (result.status >= 400) {
      this.metrics.e2ErrorsTotal.inc({
        tenant_id: user.tenantId,
        clase: result.status === 400 ? 'datos' : 'transitorio'
      })
    }

    return result
  }

  async findAll(tenantId: string) {
    return this.db.runAsTenant(tenantId, tx =>
      tx.orden.findMany({
        orderBy: { createdAt: 'desc' },
        take: 100
      })
    )
  }

  async findOne(user: AuthUser, id: string) {
    const order = await this.db.runAsTenant(user.tenantId, async tx => {
      const found = await tx.orden.findUnique({ where: { id } })

      if (!found) {
        return null
      }

      if (user.role === 'CLIENT') {
        const account = await tx.usuario.findUnique({
          where: { id: user.sub }
        })

        if (
          !account ||
          found.clienteNombre.trim().toLowerCase() !==
            account.nombreCompleto.trim().toLowerCase()
        ) {
          return null
        }
      }

      return found
    })

    if (!order) {
      throw new NotFoundException(`Orden ${id} no encontrada.`)
    }

    return order
  }

  async registerQrScan(user: AuthUser, orderId: string, dto: QrScanDto) {
    if (dto.estacion === 'ENTREGA' && user.role === 'PLANT') {
      throw new ForbiddenException(
        'Solo recepción o administración pueden registrar la entrega final.'
      )
    }

    if (dto.estacion === 'INCIDENCIA' && user.role !== 'TENANT_ADMIN') {
      throw new ForbiddenException(
        'El cierre por incidencia requiere aprobación administrativa.'
      )
    }

    const outcome = await this.db.runAsTenant(user.tenantId, async tx => {
      const existingOrder = await tx.orden.findUnique({
        where: { id: orderId }
      })

      if (!existingOrder) {
        throw new NotFoundException(`Orden ${orderId} no encontrada.`)
      }

      if (TERMINAL_STATES.has(existingOrder.estado)) {
        throw new BadRequestException(
          `La orden ya se encuentra en estado final (${existingOrder.estado}).`
        )
      }

      if (dto.estacion === 'ENTREGA' && Number(existingOrder.saldoMonto) > 0) {
        throw new BadRequestException(
          'No se puede entregar una orden con saldo pendiente.'
        )
      }

      const label = await tx.prendaEtiquetaQr.findFirst({
        where: { ordenId: orderId, codigoQr: dto.codigo_qr }
      })

      if (!label) {
        throw new NotFoundException(
          `Etiqueta QR ${dto.codigo_qr} no encontrada para la orden.`
        )
      }

      const trace = await tx.trazaPlantaQr.create({
        data: {
          tenantId: user.tenantId,
          etiquetaQrId: label.id,
          ordenId: orderId,
          estacion: dto.estacion,
          operarioId: user.sub,
          nota: dto.nota ?? null
        }
      })

      await tx.prendaEtiquetaQr.update({
        where: { id: label.id },
        data: { estadoActual: dto.estacion }
      })

      let nextStatus = STATION_TO_ORDER_STATUS[dto.estacion]

      if (dto.estacion === 'ANAQUEL') {
        const pendingLabels = await tx.prendaEtiquetaQr.count({
          where: { ordenId: orderId, estadoActual: { not: 'ANAQUEL' } }
        })

        if (pendingLabels > 0) {
          nextStatus = 'EN_PLANTA'
        }
      }

      const updatedOrder = await tx.orden.update({
        where: { id: orderId },
        data: { estado: nextStatus, updatedAt: new Date() }
      })

      return { trace, order: updatedOrder }
    })

    if (outcome.order.estado === 'LISTA_ANAQUEL') {
      await this.n8n.emitOrderReadyNotification({
        tenant_id: user.tenantId,
        orden_id: outcome.order.id,
        numero_orden: outcome.order.numeroOrden,
        saldo_monto: Number(outcome.order.saldoMonto)
      })
    }

    return outcome
  }
}
