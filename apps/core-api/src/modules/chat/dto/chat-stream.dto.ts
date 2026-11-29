import { IsArray, IsOptional, IsString, MaxLength } from 'class-validator'

export class ChatStreamDto {
  @IsString()
  @MaxLength(2000)
  message: string

  @IsOptional()
  @IsString()
  @MaxLength(80)
  session_id?: string

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  media_keys?: string[]
}
