import { Controller, Get, Header } from '@nestjs/common'

import { MetricsService } from '@/core/telemetry/metrics.service'

@Controller()
export class HealthController {
  constructor(private readonly metrics: MetricsService) {}

  @Get('api/v1/health')
  health() {
    return {
      ok: true,
      service: 'core-api',
      timestamp: new Date().toISOString()
    }
  }

  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  metricsScrape(): Promise<string> {
    return this.metrics.scrape()
  }
}
