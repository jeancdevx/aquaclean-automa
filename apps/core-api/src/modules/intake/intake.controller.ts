import { Body, Controller, Post, UseGuards } from '@nestjs/common'

import { CurrentUser } from '@/common/decorators/current-user.decorator'
import { Roles } from '@/common/decorators/roles.decorator'

import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard'
import { RolesGuard } from '@/common/guards/roles.guard'

import { AuthUser } from '@/common/types/auth-user.type'

import { AgentRuntimeClientService } from '@/integrations/agent-runtime/agent-runtime-client.service'
import { R2StorageService } from '@/integrations/r2/r2-storage.service'

import { RunTriageDto } from '@/modules/intake/dto/triage.dto'

@Controller('api/v1/intake')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IntakeController {
  constructor(
    private readonly agentClient: AgentRuntimeClientService,
    private readonly r2: R2StorageService
  ) {}

  @Post('triage')
  @Roles('CLIENT', 'RECEPTION', 'TENANT_ADMIN')
  async triage(@CurrentUser() user: AuthUser, @Body() dto: RunTriageDto) {
    const mediaSignedUrl = dto.media_key
      ? await this.r2.createPresignedReadUrl(user.tenantId, dto.media_key)
      : null

    return this.agentClient.runTriage({
      tenant_id: user.tenantId,
      sucursal_id: user.sucursalId,
      user_role: user.role,
      session_id: dto.session_id ?? `intake-${Date.now()}`,
      descripcion: dto.descripcion,
      media_key: dto.media_key ?? null,
      media_url: mediaSignedUrl,
      canal: dto.canal ?? 'mostrador'
    })
  }
}
