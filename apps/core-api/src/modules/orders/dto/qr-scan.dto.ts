import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator'

export type PlantStation =
  | 'INGRESO'
  | 'LAVADO'
  | 'QC_OK'
  | 'QC_REPROC'
  | 'ANAQUEL'
  | 'ENTREGA'
  | 'INCIDENCIA'

export class QrScanDto {
  @IsString()
  @MaxLength(64)
  codigo_qr: string

  @IsIn([
    'INGRESO',
    'LAVADO',
    'QC_OK',
    'QC_REPROC',
    'ANAQUEL',
    'ENTREGA',
    'INCIDENCIA'
  ])
  estacion: PlantStation

  @IsOptional()
  @IsString()
  @MaxLength(250)
  nota?: string
}
