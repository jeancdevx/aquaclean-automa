import { IsEmail, IsString, Matches, MinLength } from 'class-validator'

export class LoginDto {
  @IsString()
  @Matches(/^TEN-[A-Z0-9]{4,12}$/)
  tenant_id: string

  @IsEmail()
  email: string

  @IsString()
  @MinLength(6)
  password: string
}
