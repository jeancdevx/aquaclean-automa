import { Module } from '@nestjs/common'

import { N8nClientService } from '@/integrations/n8n/n8n-client.service'

import { OrdersController } from './orders.controller'
import { OrdersService } from './orders.service'

@Module({
  controllers: [OrdersController],
  providers: [OrdersService, N8nClientService],
  exports: [OrdersService]
})
export class OrdersModule {}
