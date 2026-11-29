import { Injectable, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

@Injectable()
export class AgentRuntimeClientService {
  private readonly baseUrl: string

  constructor(private readonly config: ConfigService) {
    this.baseUrl = this.config.get<string>(
      'agentRuntimeUrl',
      'http://agent-runtime:8000'
    )
  }

  async runTriage(payload: Record<string, unknown>): Promise<unknown> {
    return this.postJson('/ai/triage', payload)
  }

  async startIncidentDeepAgent(
    payload: Record<string, unknown>
  ): Promise<unknown> {
    return this.postJson('/ai/incidents/start', payload)
  }

  async resumeIncidentDeepAgent(
    payload: Record<string, unknown>
  ): Promise<unknown> {
    return this.postJson('/ai/incidents/resume', payload)
  }

  async openChatStream(payload: Record<string, unknown>): Promise<Response> {
    try {
      const response = await fetch(`${this.baseUrl}/ai/chat/stream`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!response.ok || !response.body) {
        throw new ServiceUnavailableException(
          'El motor multiagente IA no pudo iniciar el flujo SSE.'
        )
      }

      return response
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error
      }

      throw new ServiceUnavailableException(
        'No se pudo contactar al servicio agent-runtime.'
      )
    }
  }

  private async postJson(
    path: string,
    payload: Record<string, unknown>
  ): Promise<unknown> {
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new ServiceUnavailableException(
          `agent-runtime respondió ${response.status}`
        )
      }

      return data
    } catch (error) {
      if (error instanceof ServiceUnavailableException) {
        throw error
      }

      throw new ServiceUnavailableException(
        'No se pudo contactar al servicio agent-runtime.'
      )
    }
  }
}
