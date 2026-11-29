import { Controller, Get, Header } from '@nestjs/common'

import { DatabaseService } from '@/core/database/database.service'
import { MetricsService } from '@/core/telemetry/metrics.service'

@Controller()
export class HealthController {
  constructor(
    private readonly metrics: MetricsService,
    private readonly db: DatabaseService
  ) {}

  @Get('api/v1/health')
  async health() {
    const dbOk = await this.db.checkHealth()

    return {
      ok: dbOk,
      service: 'core-api',
      database: dbOk ? 'up' : 'down',
      timestamp: new Date().toISOString()
    }
  }

  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  metricsScrape(): Promise<string> {
    return this.metrics.scrape()
  }
}
