import {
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

import { DlqService } from './dlq.service'

@Controller('api/v1/dlq')
@UseGuards(JwtAuthGuard, RolesGuard)
export class DlqController {
  constructor(private readonly dlqService: DlqService) {}

  @Get()
  @Roles('TENANT_ADMIN')
  list(@CurrentUser() user: AuthUser) {
    return this.dlqService.list(user.tenantId)
  }

  @Post(':id/reprocess')
  @Roles('TENANT_ADMIN')
  reprocess(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string
  ) {
    return this.dlqService.reprocess(user.tenantId, id)
  }
}
