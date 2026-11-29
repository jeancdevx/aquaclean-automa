import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common'

import { CurrentUser } from '@/common/decorators/current-user.decorator'

import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard'

import { AuthUser } from '@/common/types/auth-user.type'

import { DemoSessionDto } from '@/modules/auth/dto/demo-session.dto'
import { LoginDto } from '@/modules/auth/dto/login.dto'

import { AuthService } from './auth.service'

@Controller('api/v1/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto)
  }

  @Post('demo-session')
  demoSession(@Body() dto: DemoSessionDto) {
    return this.authService.createDemoSession(dto)
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return { ok: true, user }
  }
}
