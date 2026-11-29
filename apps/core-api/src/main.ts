import 'reflect-metadata'
import { ValidationPipe } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'

import { GlobalExceptionFilter } from '@/common/filters/global-exception.filter'

import { AppModule } from './app.module'

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule)
  const config = app.get(ConfigService)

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

  app.useGlobalFilters(new GlobalExceptionFilter())
  app.enableShutdownHooks()

  const port = config.get<number>('port', 3000)

  await app.listen(port)
}

void bootstrap()
