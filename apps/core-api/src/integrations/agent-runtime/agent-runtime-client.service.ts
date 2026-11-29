import { Injectable, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

@Injectable()
export class AgentRuntimeClientService {
  private readonly baseUrl: string

  private readonly internalToken: string

  constructor(private readonly config: ConfigService) {
    this.baseUrl = this.config.get<string>(
      'agentRuntimeUrl',
      'http://agent-runtime:8000'
    )
    this.internalToken = process.env.INTERNAL_SERVICE_TOKEN ?? ''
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

  async openChatStream(
    payload: Record<string, unknown>,
    signal?: AbortSignal
  ): Promise<Response> {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      }

      if (this.internalToken) {
        headers['X-Internal-Token'] = this.internalToken
      }

      const response = await fetch(`${this.baseUrl}/ai/chat/stream`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: signal ?? AbortSignal.timeout(30_000)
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
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      }

      if (this.internalToken) {
        headers['X-Internal-Token'] = this.internalToken
      }

      const response = await fetch(`${this.baseUrl}${path}`, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(20_000)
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
