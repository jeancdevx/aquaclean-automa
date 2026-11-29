import { IsIn, IsString } from 'class-validator'

export class PresignMediaDto {
  @IsIn(['intake', 'qc', 'incidencia', 'chat'])
  stage: 'intake' | 'qc' | 'incidencia' | 'chat'

  @IsString()
  mime_type: string

  @IsString()
  extension: string
}
