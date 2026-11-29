import { Body, Controller, Post, UseGuards } from '@nestjs/common'

import { CurrentUser } from '@/common/decorators/current-user.decorator'

import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard'

import { AuthUser } from '@/common/types/auth-user.type'

import { R2StorageService } from '@/integrations/r2/r2-storage.service'

import { PresignMediaDto } from '@/modules/media/dto/presign.dto'

@Controller('api/v1/media')
@UseGuards(JwtAuthGuard)
export class MediaController {
  constructor(private readonly r2: R2StorageService) {}

  @Post('presign')
  presign(@CurrentUser() user: AuthUser, @Body() dto: PresignMediaDto) {
    return this.r2.createPresignedUploadUrl(
      user.tenantId,
      dto.stage,
      dto.mime_type,
      dto.extension
    )
  }
}
