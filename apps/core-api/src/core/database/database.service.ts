import {
  BadRequestException,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit
} from '@nestjs/common'
import { Prisma, PrismaClient } from '@prisma/client'

const TENANT_ID_PATTERN = /^TEN-[A-Z0-9]{4,12}$/

@Injectable()
export class DatabaseService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(DatabaseService.name)

  async onModuleInit(): Promise<void> {
    if (process.env.SKIP_DB_CONNECT === 'true') {
      return
    }

    await this.$connect()

    const rows = await this.$queryRaw<
      Array<{ rolsuper: boolean; rolbypassrls: boolean; rolname: string }>
    >`SELECT rolname, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`

    const role = rows[0]

    if (role && (role.rolsuper || role.rolbypassrls)) {
      throw new Error(
        `Violación de seguridad RLS: core-api no puede operar con el rol privilegiado '${role.rolname}'.`
      )
    }

    this.logger.log(
      `Conexión PostgreSQL verificada con rol NOBYPASSRLS (${role?.rolname ?? 'ok'}).`
    )
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect()
  }

  async checkHealth(): Promise<boolean> {
    try {
      await this.$queryRaw`SELECT 1`

      return true
    } catch {
      return false
    }
  }

  async runAsTenant<T>(
    tenantId: string,
    fn: (tx: Prisma.TransactionClient) => Promise<T>
  ): Promise<T> {
    if (!TENANT_ID_PATTERN.test(tenantId)) {
      throw new BadRequestException('Identificador de empresa inválido.')
    }

    return this.$transaction(async tx => {
      await tx.$executeRaw`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`

      return fn(tx)
    })
  }
}
