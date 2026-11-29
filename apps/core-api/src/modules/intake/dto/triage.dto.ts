import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator'

export class RunTriageDto {
  @IsString()
  @MaxLength(600)
  descripcion: string

  @IsOptional()
  @IsString()
  media_key?: string

  @IsOptional()
  @IsIn(['mostrador', 'whatsapp', 'web'])
  canal?: 'mostrador' | 'whatsapp' | 'web'

  @IsOptional()
  @IsString()
  session_id?: string
}
