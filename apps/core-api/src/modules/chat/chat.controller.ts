import { Body, Controller, Post, Req, Res, UseGuards } from '@nestjs/common'
import { Request, Response } from 'express'

import { CurrentUser } from '@/common/decorators/current-user.decorator'

import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard'

import { AuthUser } from '@/common/types/auth-user.type'

import { AgentRuntimeClientService } from '@/integrations/agent-runtime/agent-runtime-client.service'
import { R2StorageService } from '@/integrations/r2/r2-storage.service'

import { ChatStreamDto } from '@/modules/chat/dto/chat-stream.dto'

@Controller('api/v1/chat')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(
    private readonly agentClient: AgentRuntimeClientService,
    private readonly r2: R2StorageService
  ) {}

  @Post('stream')
  async stream(
    @CurrentUser() user: AuthUser,
    @Body() dto: ChatStreamDto,
    @Req() req: Request,
    @Res() res: Response
  ): Promise<void> {
    const mediaUrls = await Promise.all(
      (dto.media_keys ?? []).map(key =>
        this.r2.createPresignedReadUrl(user.tenantId, key)
      )
    )
    const rawSession = (dto.session_id ?? 'default').replace(
      /[^a-zA-Z0-9_-]/g,
      ''
    )
    const threadId = `${user.tenantId}:${user.sub}:${rawSession}`
    const controller = new AbortController()

    req.on('close', () => {
      controller.abort()
    })

    const upstream = await this.agentClient.openChatStream(
      {
        tenant_id: user.tenantId,
        sucursal_id: user.sucursalId,
        user_role: user.role,
        thread_id: threadId,
        message: dto.message,
        media_keys: dto.media_keys ?? [],
        media_urls: mediaUrls
      },
      controller.signal
    )

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8')
    res.setHeader('Cache-Control', 'no-cache, no-transform')
    res.setHeader('Connection', 'keep-alive')
    res.flushHeaders()

    const reader = upstream.body?.getReader()

    if (!reader) {
      res.end()

      return
    }

    try {
      while (true) {
        if (controller.signal.aborted) {
          await reader.cancel()

          break
        }

        const { done, value } = await reader.read()

        if (done) {
          break
        }

        res.write(Buffer.from(value))
      }
    } finally {
      reader.releaseLock()
      res.end()
    }
  }
}
