import {
  ConflictException,
  Injectable,
  NotFoundException
} from '@nestjs/common'

import { DatabaseService } from '@/core/database/database.service'
import { MetricsService } from '@/core/telemetry/metrics.service'

import { N8nClientService } from '@/integrations/n8n/n8n-client.service'

@Injectable()
export class DlqService {
  constructor(
    private readonly db: DatabaseService,
    private readonly n8n: N8nClientService,
    private readonly metrics: MetricsService
  ) {}

  async list(tenantId: string) {
    const items = await this.db.runAsTenant(tenantId, tx =>
      tx.dlqOrdenFallida.findMany({
        orderBy: { momento: 'desc' },
        take: 100
      })
    )

    const pending = items.filter(i => !i.reprocesado).length

    this.metrics.dlqPendingItems.set({ tenant_id: tenantId }, pending)

    return items
  }

  async reprocess(tenantId: string, dlqId: string) {
    const entry = await this.db.runAsTenant(tenantId, tx =>
      tx.dlqOrdenFallida.findUnique({ where: { id: dlqId } })
    )

    if (!entry) {
      throw new NotFoundException(`Entrada DLQ ${dlqId} no encontrada.`)
    }

    if (entry.reprocesado) {
      throw new ConflictException(
        `La entrada DLQ ${dlqId} ya fue reprocesada anteriormente.`
      )
    }

    const payload = {
      ...(entry.cargaOriginal as Record<string, unknown>),
      tenant_id: tenantId
    }
    const replay = await this.n8n.forwardOrderToE2(payload)

    await this.db.runAsTenant(tenantId, tx =>
      tx.dlqOrdenFallida.update({
        where: { id: dlqId },
        data:
          replay.status < 400
            ? {
                reprocesado: true,
                reprocesadoEn: new Date(),
                intentos: entry.intentos + 1
              }
            : { intentos: entry.intentos + 1 }
      })
    )

    return { ok: replay.status < 400, status: replay.status, data: replay.data }
  }
}
