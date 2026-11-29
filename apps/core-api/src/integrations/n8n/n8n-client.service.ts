import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

@Injectable()
export class N8nClientService {
  private readonly logger = new Logger(N8nClientService.name)

  private readonly e2WebhookUrl: string

  private readonly notifyWebhookUrl: string

  constructor(private readonly config: ConfigService) {
    this.e2WebhookUrl = this.config.get<string>(
      'n8nWebhookE2Url',
      'http://n8n-engine:5678/webhook/v1/ordenes-detalle'
    )
    this.notifyWebhookUrl = this.config.get<string>(
      'n8nWebhookNotifyUrl',
      'http://n8n-engine:5678/webhook/v1/notificaciones'
    )
  }

  async forwardOrderToE2(
    payload: Record<string, unknown>
  ): Promise<{ status: number; data: unknown }> {
    try {
      const response = await fetch(this.e2WebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(15_000)
      })
      const data = await response.json().catch(() => ({}))

      return { status: response.status, data }
    } catch {
      throw new ServiceUnavailableException(
        'No se pudo contactar al orquestador determinista E2 (n8n).'
      )
    }
  }

  async emitOrderReadyNotification(payload: {
    tenant_id: string
    orden_id: string
    numero_orden: string
    saldo_monto: number
  }): Promise<void> {
    try {
      const response = await fetch(this.notifyWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(10_000)
      })

      if (!response.ok) {
        this.logger.warn(
          `Notificación de orden lista ${payload.numero_orden} devolvió HTTP ${response.status}`
        )
      }
    } catch (error) {
      this.logger.warn(
        `No se pudo enviar notificación de orden lista ${payload.numero_orden}: ${String(error)}`
      )
    }
  }
}
