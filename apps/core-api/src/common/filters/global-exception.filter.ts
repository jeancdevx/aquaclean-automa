import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { Request, Response } from 'express'

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name)

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()
    const request = ctx.getRequest<Request>()

    if (response.headersSent) {
      return
    }

    let status = HttpStatus.INTERNAL_SERVER_ERROR
    let body: unknown = { message: 'Error interno del servidor' }

    if (exception instanceof HttpException) {
      status = exception.getStatus()
      body = exception.getResponse()
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2023') {
        status = HttpStatus.BAD_REQUEST
        body = { message: 'Identificador con formato inválido.' }
      } else if (exception.code === 'P2025') {
        status = HttpStatus.NOT_FOUND
        body = { message: 'Registro no encontrado.' }
      } else if (exception.code === 'P2002') {
        status = HttpStatus.CONFLICT
        body = { message: 'El registro ya existe en la empresa.' }
      }
    }

    const message =
      typeof body === 'string'
        ? body
        : ((body as { message?: string | string[] } | null)?.message ??
          'Error procesando la solicitud')

    if (status >= 500) {
      this.logger.error(
        `${request.method} ${request.url} -> ${status}`,
        exception instanceof Error ? exception.stack : String(exception)
      )
    }

    response.status(status).json({
      ok: false,
      statusCode: status,
      message,
      path: request.url,
      timestamp: new Date().toISOString(),
      detail: body
    })
  }
}
