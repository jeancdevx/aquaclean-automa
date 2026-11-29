import {
  ConflictException,
  Injectable,
  NotFoundException
} from '@nestjs/common'

import { DatabaseService } from '@/core/database/database.service'

import { AuthUser } from '@/common/types/auth-user.type'

import { AgentRuntimeClientService } from '@/integrations/agent-runtime/agent-runtime-client.service'

import { ApproveHitlDto } from '@/modules/hitl/dto/approve-hitl.dto'

@Injectable()
export class HitlService {
  constructor(
    private readonly db: DatabaseService,
    private readonly agentClient: AgentRuntimeClientService
  ) {}

  async listPending(tenantId: string) {
    return this.db.runAsTenant(tenantId, tx =>
      tx.incidenciaReclamo.findMany({
        where: { estado: 'PENDIENTE_HITL' },
        orderBy: { createdAt: 'desc' }
      })
    )
  }

  async approveIncident(
    user: AuthUser,
    incidentId: string,
    dto: ApproveHitlDto
  ) {
    const { incident, token } = await this.db.runAsTenant(
      user.tenantId,
      async tx => {
        const found = await tx.incidenciaReclamo.findUnique({
          where: { id: incidentId }
        })

        if (!found) {
          throw new NotFoundException(`Incidencia ${incidentId} no encontrada.`)
        }

        if (found.estado !== 'PENDIENTE_HITL') {
          throw new ConflictException(
            `La incidencia ya fue procesada (estado actual: ${found.estado}).`
          )
        }

        const createdToken = await tx.confirmacionToken.create({
          data: {
            tenantId: user.tenantId,
            ordenId: found.ordenId,
            accion: dto.aprobar
              ? 'APROBAR_COMPENSACION'
              : 'RECHAZAR_COMPENSACION',
            payloadFirmado: {
              incidentId,
              compensacion_aprobada: dto.compensacion_aprobada,
              nota_admin: dto.nota_admin ?? ''
            },
            expiraEn: new Date(Date.now() + 10 * 60 * 1000)
          }
        })

        const updated = await tx.incidenciaReclamo.update({
          where: { id: incidentId },
          data: {
            estado: dto.aprobar ? 'RESUELTA' : 'RECHAZADA',
            compensacionAprobada: dto.aprobar ? dto.compensacion_aprobada : 0,
            aprobadoPor: user.sub,
            resolvedAt: new Date()
          }
        })

        const dictamen = (found.dictamenDeepAgent ?? {}) as {
          confianza_p?: number
        }
        const confianzaPredicha =
          typeof dictamen.confianza_p === 'number' ? dictamen.confianza_p : 0.75

        await tx.hitlCalibracionEvento.create({
          data: {
            tenantId: user.tenantId,
            tipoDecision: 'incidencia_compensacion',
            confianzaPredichaP: confianzaPredicha,
            etiquetaHumanaCorrecta: dto.modelo_acerto ?? dto.aprobar,
            rutaAplicada: 'escalar_admin'
          }
        })

        return { incident: updated, token: createdToken }
      }
    )

    let resumeResult: unknown = null

    if (incident.threadIdLanggraph) {
      resumeResult = await this.agentClient
        .resumeIncidentDeepAgent({
          tenant_id: user.tenantId,
          thread_id: incident.threadIdLanggraph,
          testigo_id: token.testigoId,
          aprobado: dto.aprobar,
          compensacion_aprobada: dto.compensacion_aprobada
        })
        .catch(() => ({ resumed: false }))
    }

    return {
      ok: true,
      incident,
      testigo_id: token.testigoId,
      resume: resumeResult
    }
  }
}
