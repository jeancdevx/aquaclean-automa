export interface TenantProfile {
  id: string
  sigla: string
  nombre: string
  sucursal: string
  plan: 'Pro' | 'Enterprise'
  accentOklch: string
  accentHex: string
  tauAuto: number
  tauRev: number
}

export const TENANTS: TenantProfile[] = [
  {
    id: 'TEN-LAVA01',
    sigla: 'ES',
    nombre: 'Lavandería El Sol',
    sucursal: 'Trujillo Centro',
    plan: 'Pro',
    accentOklch: 'oklch(0.62 0.17 245)',
    accentHex: '#2E7CF6',
    tauAuto: 0.9,
    tauRev: 0.65
  },
  {
    id: 'TEN-LAVA02',
    sigla: 'EN',
    nombre: 'Lavandería Express Norte',
    sucursal: 'Sede Norte',
    plan: 'Enterprise',
    accentOklch: 'oklch(0.64 0.15 175)',
    accentHex: '#10B981',
    tauAuto: 0.92,
    tauRev: 0.7
  },
  {
    id: 'TEN-C003',
    sigla: 'AL',
    nombre: 'Atelier Lino & Seda',
    sucursal: 'Miraflores',
    plan: 'Enterprise',
    accentOklch: 'oklch(0.66 0.15 45)',
    accentHex: '#D97706',
    tauAuto: 0.91,
    tauRev: 0.66
  }
]

export const DEFAULT_TENANT = TENANTS[0]
