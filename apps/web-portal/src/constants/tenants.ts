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
    accentOklch: 'oklch(0.51 0.19 252)',
    accentHex: '#2362D9',
    tauAuto: 0.9,
    tauRev: 0.65
  },
  {
    id: 'TEN-LAVA02',
    sigla: 'EN',
    nombre: 'Lavandería Express Norte',
    sucursal: 'Sede Norte',
    plan: 'Enterprise',
    accentOklch: 'oklch(0.46 0.13 168)',
    accentHex: '#047857',
    tauAuto: 0.92,
    tauRev: 0.7
  },
  {
    id: 'TEN-C003',
    sigla: 'AL',
    nombre: 'Atelier Lino & Seda',
    sucursal: 'Miraflores',
    plan: 'Enterprise',
    accentOklch: 'oklch(0.49 0.14 50)',
    accentHex: '#B45309',
    tauAuto: 0.91,
    tauRev: 0.66
  }
]

export const DEFAULT_TENANT = TENANTS[0]
