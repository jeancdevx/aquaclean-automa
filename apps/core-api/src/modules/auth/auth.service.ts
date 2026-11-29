import { Injectable, UnauthorizedException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import * as bcrypt from 'bcryptjs'

import { DatabaseService } from '@/core/database/database.service'

import { AuthUser, UserRole } from '@/common/types/auth-user.type'

import { LoginDto } from '@/modules/auth/dto/login.dto'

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

    if (!record) {
      throw new UnauthorizedException('Credenciales inválidas.')
    }

    const matches = await bcrypt.compare(dto.password, record.passwordHash)

    if (!matches) {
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
}
