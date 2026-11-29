import { Module } from '@nestjs/common'

import { N8nClientService } from '@/integrations/n8n/n8n-client.service'

import { DlqController } from './dlq.controller'
import { DlqService } from './dlq.service'

@Module({
  controllers: [DlqController],
  providers: [DlqService, N8nClientService]
})
export class DlqModule {}
