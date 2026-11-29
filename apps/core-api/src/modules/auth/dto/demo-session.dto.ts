import { IsIn, IsString, Matches } from 'class-validator'

export class DemoSessionDto {
  @IsString()
  @Matches(/^TEN-[A-Z0-9]{4,12}$/)
  tenant_id: string

  @IsIn(['CLIENT', 'RECEPTION', 'PLANT', 'TENANT_ADMIN'])
  role: 'CLIENT' | 'RECEPTION' | 'PLANT' | 'TENANT_ADMIN'
}
