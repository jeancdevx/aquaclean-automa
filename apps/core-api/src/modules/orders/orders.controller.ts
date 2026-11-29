import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards
} from '@nestjs/common'
import { Response } from 'express'

import { CurrentUser } from '@/common/decorators/current-user.decorator'
import { Roles } from '@/common/decorators/roles.decorator'

import { JwtAuthGuard } from '@/common/guards/jwt-auth.guard'
import { RolesGuard } from '@/common/guards/roles.guard'

import { AuthUser } from '@/common/types/auth-user.type'

import { CreateOrderDto } from '@/modules/orders/dto/create-order.dto'
import { QrScanDto } from '@/modules/orders/dto/qr-scan.dto'

import { OrdersService } from './orders.service'

@Controller('api/v1/orders')
@UseGuards(JwtAuthGuard, RolesGuard)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  @Roles('RECEPTION', 'TENANT_ADMIN')
  async create(
    @CurrentUser() user: AuthUser,
    @Body() dto: CreateOrderDto,
    @Res({ passthrough: true }) res: Response
  ) {
    const result = await this.ordersService.createViaE2(user, dto)

    res.status(result.status)

    return result.data
  }

  @Get()
  @Roles('RECEPTION', 'PLANT', 'TENANT_ADMIN')
  findAll(@CurrentUser() user: AuthUser) {
    return this.ordersService.findAll(user.tenantId)
  }

  @Get(':id')
  @Roles('CLIENT', 'RECEPTION', 'PLANT', 'TENANT_ADMIN')
  findOne(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string
  ) {
    return this.ordersService.findOne(user, id)
  }

  @Post(':id/qr-scan')
  @Roles('RECEPTION', 'PLANT', 'TENANT_ADMIN')
  qrScan(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: QrScanDto
  ) {
    return this.ordersService.registerQrScan(user, id, dto)
  }
}
