import { Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'

import { AuthUser } from '@/common/types/auth-user.type'

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get<string>('jwtSecret', 'dev_only_jwt_secret')
    })
  }

  validate(payload: AuthUser): AuthUser {
    return {
      sub: payload.sub,
      tenantId: payload.tenantId,
      sucursalId: payload.sucursalId,
      email: payload.email,
      role: payload.role
    }
  }
}
