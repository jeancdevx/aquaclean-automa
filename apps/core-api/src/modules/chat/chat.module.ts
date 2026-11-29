import { Module } from '@nestjs/common'

import { AgentRuntimeClientService } from '@/integrations/agent-runtime/agent-runtime-client.service'

import { MediaModule } from '@/modules/media/media.module'

import { ChatController } from './chat.controller'

@Module({
  imports: [MediaModule],
  controllers: [ChatController],
  providers: [AgentRuntimeClientService]
})
export class ChatModule {}
