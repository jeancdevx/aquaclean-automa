import { Module } from '@nestjs/common'

import { R2StorageService } from '@/integrations/r2/r2-storage.service'

import { MediaController } from './media.controller'

@Module({
  controllers: [MediaController],
  providers: [R2StorageService],
  exports: [R2StorageService]
})
export class MediaModule {}
