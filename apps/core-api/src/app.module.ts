import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'

import { loadConfig } from '@/core/config/app.config'
import { DatabaseModule } from '@/core/database/database.module'
import { TelemetryModule } from '@/core/telemetry/telemetry.module'

import { AuthModule } from '@/modules/auth/auth.module'
import { ChatModule } from '@/modules/chat/chat.module'
import { DlqModule } from '@/modules/dlq/dlq.module'
import { HealthModule } from '@/modules/health/health.module'
import { HitlModule } from '@/modules/hitl/hitl.module'
import { IntakeModule } from '@/modules/intake/intake.module'
import { MediaModule } from '@/modules/media/media.module'
import { OrdersModule } from '@/modules/orders/orders.module'

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [loadConfig]
    }),
    DatabaseModule,
    TelemetryModule,
    HealthModule,
    AuthModule,
    MediaModule,
    IntakeModule,
    OrdersModule,
    ChatModule,
    HitlModule,
    DlqModule
  ]
})
export class AppModule {}
