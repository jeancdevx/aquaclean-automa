import {
  ForbiddenException,
  Injectable,
  UnauthorizedException
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcryptjs'

import { DatabaseService } from '@/core/database/database.service'

import { AuthUser, UserRole } from '@/common/types/auth-user.type'

import { DemoSessionDto } from '@/modules/auth/dto/demo-session.dto'
import { LoginDto } from '@/modules/auth/dto/login.dto'

const DUMMY_BCRYPT_HASH =
  '$2b$10$DdJ2HiBlOoTXSph46Ax7Guq2NHAE3voSdCQAYMvUwABixYT9cghES'

@Injectable()
export class AuthService {
  constructor(
    private readonly db: DatabaseService,
    private readonly jwtService: JwtService
  ) {}

  async login(dto: LoginDto): Promise<{ accessToken: string; user: AuthUser }> {
    const record = await this.db.runAsTenant(dto.tenant_id, tx =>
      tx.usuario.findFirst({
        where: {
          tenantId: dto.tenant_id,
          email: dto.email.trim().toLowerCase(),
          activo: true
        }
      })
    )

    const hashToCompare = record ? record.passwordHash : DUMMY_BCRYPT_HASH
    const matches = await bcrypt.compare(dto.password, hashToCompare)

    if (!record || !matches) {
      throw new UnauthorizedException('Credenciales inválidas.')
    }

    const user: AuthUser = {
      sub: record.id,
      tenantId: record.tenantId,
      sucursalId: record.sucursalId ?? 'SUC-01',
      email: record.email,
      role: record.role as UserRole
    }
    const accessToken = await this.jwtService.signAsync(user)

    return { accessToken, user }
  }

  async createDemoSession(
    dto: DemoSessionDto
  ): Promise<{ accessToken: string; user: AuthUser }> {
    const isDemoAllowed =
      process.env.DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production'

    if (!isDemoAllowed) {
      throw new ForbiddenException(
        'El cambio rápido de sesión demo solo está habilitado en entornos de evaluación.'
      )
    }

    const record = await this.db.runAsTenant(dto.tenant_id, tx =>
      tx.usuario.findFirst({
        where: {
          tenantId: dto.tenant_id,
          role: dto.role,
          activo: true
        }
      })
    )

    if (!record) {
      throw new UnauthorizedException('Perfil de evaluación no disponible.')
    }

    const user: AuthUser = {
      sub: record.id,
      tenantId: record.tenantId,
      sucursalId: record.sucursalId ?? 'SUC-01',
      email: record.email,
      role: record.role as UserRole
    }
    const accessToken = await this.jwtService.signAsync(user)

    return { accessToken, user }
  }
}
