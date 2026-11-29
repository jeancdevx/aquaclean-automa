import { Injectable, NotFoundException } from '@nestjs/common'

import { DatabaseService } from '@/core/database/database.service'

import { N8nClientService } from '@/integrations/n8n/n8n-client.service'

@Injectable()
export class DlqService {
  constructor(
    private readonly db: DatabaseService,
    private readonly n8n: N8nClientService
  ) {}

  async list(tenantId: string) {
    return this.db.runAsTenant(tenantId, tx =>
      tx.dlqOrdenFallida.findMany({
        orderBy: { momento: 'desc' },
        take: 100
      })
    )
  }

  async reprocess(tenantId: string, dlqId: string) {
    const entry = await this.db.runAsTenant(tenantId, tx =>
      tx.dlqOrdenFallida.findUnique({ where: { id: dlqId } })
    )

    if (!entry) {
      throw new NotFoundException(`Entrada DLQ ${dlqId} no encontrada.`)
    }

    const payload = {
      ...(entry.cargaOriginal as Record<string, unknown>),
      tenant_id: tenantId
    }
    const replay = await this.n8n.forwardOrderToE2(payload)

    if (replay.status < 400) {
      await this.db.runAsTenant(tenantId, tx =>
        tx.dlqOrdenFallida.update({
          where: { id: dlqId },
          data: { reprocesado: true, reprocesadoEn: new Date() }
        })
      )
    }

    return { ok: replay.status < 400, status: replay.status, data: replay.data }
  }
}
