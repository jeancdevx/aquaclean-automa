import { Injectable, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

@Injectable()
export class N8nClientService {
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
        body: JSON.stringify(payload)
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
    await fetch(this.notifyWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).catch(() => undefined)
  }
}
