import { Type } from 'class-transformer'
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested
} from 'class-validator'

export class OrderServiceItemDto {
  @IsString()
  servicio_codigo: string

  @IsNumber()
  @Min(0.1)
  cantidad: number

  @IsIn(['kg', 'und'])
  unidad: 'kg' | 'und'
}

export class CreateOrderDto {
  @IsString()
  @Matches(/^SUC-[0-9]{2,4}$/)
  sucursal_id: string

  @IsString()
  @Matches(/^(\+519\d{8}|CLI-\d{5})$/)
  cliente_ref: string

  @IsString()
  @MaxLength(100)
  cliente_nombre: string

  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fecha_recepcion: string

  @IsIn(['normal', 'expres'])
  modalidad: 'normal' | 'expres'

  @IsIn(['peso', 'unidad', 'mixto'])
  tipo_cobro: 'peso' | 'unidad' | 'mixto'

  @IsInt()
  @Min(1)
  @Max(150)
  cantidad_prendas: number

  @IsNumber()
  @Min(0)
  @Max(80)
  peso_kg: number

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => OrderServiceItemDto)
  detalle_servicios: OrderServiceItemDto[]

  @IsBoolean()
  tiene_riesgo_mancha: boolean

  @IsBoolean()
  descargo_aceptado: boolean

  @IsNumber()
  @Min(0)
  anticipo_monto: number

  @IsOptional()
  @IsIn(['mostrador', 'whatsapp', 'web'])
  canal_ingreso?: 'mostrador' | 'whatsapp' | 'web'

  @IsOptional()
  @IsString()
  @MaxLength(300)
  observaciones?: string
}
