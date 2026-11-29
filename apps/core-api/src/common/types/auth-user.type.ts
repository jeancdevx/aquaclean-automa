export type UserRole =
  | 'CLIENT'
  | 'RECEPTION'
  | 'PLANT'
  | 'TENANT_ADMIN'
  | 'PLATFORM_ADMIN'

export interface AuthUser {
  sub: string
  tenantId: string
  sucursalId: string
  email: string
  role: UserRole
}
