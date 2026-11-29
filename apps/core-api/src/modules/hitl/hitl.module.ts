import { Module } from '@nestjs/common'

import { AgentRuntimeClientService } from '@/integrations/agent-runtime/agent-runtime-client.service'

import { HitlController } from './hitl.controller'
import { HitlService } from './hitl.service'

@Module({
  controllers: [HitlController],
  providers: [HitlService, AgentRuntimeClientService]
})
export class HitlModule {}
