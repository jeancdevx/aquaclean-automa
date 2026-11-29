import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor
} from '@nestjs/common'
import { Request, Response } from 'express'
import { Observable, tap } from 'rxjs'

import { MetricsService } from '@/core/telemetry/metrics.service'

import { AuthUser } from '@/common/types/auth-user.type'

@Injectable()
export class HttpMetricsInterceptor implements NestInterceptor {
  constructor(private readonly metrics: MetricsService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp()
    const req = http.getRequest<Request & { user?: AuthUser }>()
    const res = http.getResponse<Response>()
    const start = process.hrtime.bigint()

    return next.handle().pipe(
      tap({
        next: () => this.record(req, res, start),
        error: () => this.record(req, res, start)
      })
    )
  }

  private record(
    req: Request & { user?: AuthUser },
    res: Response,
    start: bigint
  ): void {
    const route =
      (req.route as { path?: string } | undefined)?.path ??
      req.path ??
      'unknown'

    if (route === '/metrics') {
      return
    }

    const durationSec = Number(process.hrtime.bigint() - start) / 1e9
    const tenantId = req.user?.tenantId ?? 'public'

    this.metrics.httpRequestsTotal.inc({
      method: req.method,
      route,
      status: String(res.statusCode),
      tenant_id: tenantId
    })
    this.metrics.httpDurationSeconds.observe(
      { method: req.method, route, tenant_id: tenantId },
      durationSec
    )
  }
}
