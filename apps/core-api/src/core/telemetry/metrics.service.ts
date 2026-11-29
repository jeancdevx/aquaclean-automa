import { Injectable } from '@nestjs/common'
import {
  Counter,
  Gauge,
  Histogram,
  Registry,
  collectDefaultMetrics
} from 'prom-client'

@Injectable()
export class MetricsService {
  readonly registry = new Registry()

  readonly httpRequestsTotal: Counter

  readonly httpDurationSeconds: Histogram

  readonly e2OrdersTotal: Counter

  readonly e2ErrorsTotal: Counter

  readonly dlqPendingItems: Gauge

  constructor() {
    collectDefaultMetrics({ register: this.registry, prefix: 'aquaclean_' })

    this.httpRequestsTotal = new Counter({
      name: 'aquaclean_http_requests_total',
      help: 'Total HTTP requests processed by core-api',
      labelNames: ['method', 'route', 'status', 'tenant_id'],
      registers: [this.registry]
    })

    this.httpDurationSeconds = new Histogram({
      name: 'aquaclean_http_duration_seconds',
      help: 'HTTP request latency in seconds',
      labelNames: ['method', 'route', 'tenant_id'],
      buckets: [0.05, 0.1, 0.25, 0.5, 1, 2.5, 5],
      registers: [this.registry]
    })

    this.e2OrdersTotal = new Counter({
      name: 'aquaclean_e2_orders_total',
      help: 'Orders forwarded to deterministic E2 flow',
      labelNames: ['tenant_id', 'status'],
      registers: [this.registry]
    })

    this.e2ErrorsTotal = new Counter({
      name: 'aquaclean_e2_errors_total',
      help: 'Failed E2 submissions by error class',
      labelNames: ['tenant_id', 'clase'],
      registers: [this.registry]
    })

    this.dlqPendingItems = new Gauge({
      name: 'aquaclean_dlq_pending_items',
      help: 'Pending dead-letter queue orders per tenant',
      labelNames: ['tenant_id'],
      registers: [this.registry]
    })
  }

  async scrape(): Promise<string> {
    return this.registry.metrics()
  }
}
