import {
  IsBoolean,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min
} from 'class-validator'

export class ApproveHitlDto {
  @IsBoolean()
  aprobar: boolean

  @IsNumber()
  @Min(0)
  compensacion_aprobada: number

  @IsOptional()
  @IsBoolean()
  modelo_acerto?: boolean

  @IsOptional()
  @IsString()
  @MaxLength(300)
  nota_admin?: string
}
