import 'reflect-metadata'
import { Logger, ValidationPipe } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { NextFunction, Request, Response } from 'express'

import { MetricsService } from '@/core/telemetry/metrics.service'

import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter'

import { HttpMetricsInterceptor } from '@/common/interceptors/http-metrics.interceptor'

import { AppModule } from './app.module'

async function bootstrap(): Promise<void> {
  const logger = new Logger('Bootstrap')
  const app = await NestFactory.create(AppModule)
  const config = app.get(ConfigService)

  const jwtSecret = config.get<string>('jwtSecret', '')

  if (
    process.env.NODE_ENV === 'production' &&
    (jwtSecret.length < 32 || jwtSecret.includes('dev_only'))
  ) {
    throw new Error(
      'JWT_SECRET inválido para producción: exige al menos 32 caracteres sin valores de desarrollo.'
    )
  }

  const expressApp = app.getHttpAdapter().getInstance() as {
    disable?: (setting: string) => void
  }

  expressApp.disable?.('x-powered-by')

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader('Referrer-Policy', 'no-referrer')
    next()
  })

  app.enableCors({
    origin: process.env.CORS_ORIGIN ?? 'http://localhost:4321',
    credentials: true
  })

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true
    })
  )

  app.useGlobalInterceptors(new HttpMetricsInterceptor(app.get(MetricsService)))
  app.useGlobalFilters(new GlobalExceptionFilter())
  app.enableShutdownHooks()

  const port = config.get<number>('port', 3000)

  await app.listen(port)
  logger.log(`core-api listening on :${port}`)
}

bootstrap().catch((err: unknown) => {
  const logger = new Logger('Bootstrap')

  logger.error('Failed to start core-api', err)
  process.exit(1)
})
