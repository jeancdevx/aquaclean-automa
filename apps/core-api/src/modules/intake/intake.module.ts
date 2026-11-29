import { Module } from '@nestjs/common'

import { AgentRuntimeClientService } from '@/integrations/agent-runtime/agent-runtime-client.service'

import { MediaModule } from '@/modules/media/media.module'

import { IntakeController } from './intake.controller'

@Module({
  imports: [MediaModule],
  controllers: [IntakeController],
  providers: [AgentRuntimeClientService]
})
export class IntakeModule {}
