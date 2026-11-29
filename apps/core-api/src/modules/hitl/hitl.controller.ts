import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards
} from '@nestjs/common'

import { CurrentUser } from '@/common/decorators/current-user.decorator'
import { Roles } from '@/common/decorators/roles.decorator'

import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard'
import { RolesGuard } from '@/common/guards/roles.guard'

import { AuthUser } from '@/common/types/auth-user.type'

import { ApproveHitlDto } from '@/modules/hitl/dto/approve-hitl.dto'

import { HitlService } from './hitl.service'

@Controller('api/v1/hitl')
@UseGuards(JwtAuthGuard, RolesGuard)
export class HitlController {
  constructor(private readonly hitlService: HitlService) {}

  @Get('pending')
  @Roles('TENANT_ADMIN')
  listPending(@CurrentUser() user: AuthUser) {
    return this.hitlService.listPending(user.tenantId)
  }

  @Post(':id/approve')
  @Roles('TENANT_ADMIN')
  approve(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveHitlDto
  ) {
    return this.hitlService.approveIncident(user, id, dto)
  }
}
