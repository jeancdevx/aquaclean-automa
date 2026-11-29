export type UserRole = 'CLIENT' | 'RECEPTION' | 'PLANT' | 'TENANT_ADMIN'

export interface DemoAccount {
  role: UserRole
  roleLabel: string
  name: string
  initials: string
  email: string
  avatarGradient: string
}

export interface NavItem {
  id: 'chat' | 'pos' | 'planta' | 'admin'
  group: 'Operación' | 'Gestión'
  label: string
  shortLabel: string
  href: string
  description: string
  shortcut: string
  badgeCount?: number
  roles: UserRole[]
}

export const DEMO_ACCOUNTS_BY_TENANT: Record<string, DemoAccount[]> = {
  'TEN-LAVA01': [
    {
      role: 'TENANT_ADMIN',
      roleLabel: 'Administrador',
      name: 'Martín Quispe',
      initials: 'MQ',
      email: 'martin@elsol.pe',
      avatarGradient: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)'
    },
    {
      role: 'RECEPTION',
      roleLabel: 'Recepción',
      name: 'Sofía Roldán',
      initials: 'SR',
      email: 'sofia@elsol.pe',
      avatarGradient: 'linear-gradient(135deg, #0D9488 0%, #0F766E 100%)'
    },
    {
      role: 'PLANT',
      roleLabel: 'Planta QR',
      name: 'Carlos Vera',
      initials: 'CV',
      email: 'carlos@elsol.pe',
      avatarGradient: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)'
    },
    {
      role: 'CLIENT',
      roleLabel: 'Cliente',
      name: 'Camila Paredes',
      initials: 'CP',
      email: 'camila@elsol.pe',
      avatarGradient: 'linear-gradient(135deg, #4F46E5 0%, #4338CA 100%)'
    }
  ],
  'TEN-LAVA02': [
    {
      role: 'TENANT_ADMIN',
      roleLabel: 'Administrador',
      name: 'Elena Vargas',
      initials: 'EV',
      email: 'elena@norte.pe',
      avatarGradient: 'linear-gradient(135deg, #059669 0%, #047857 100%)'
    },
    {
      role: 'RECEPTION',
      roleLabel: 'Recepción',
      name: 'Diego Flores',
      initials: 'DF',
      email: 'diego@norte.pe',
      avatarGradient: 'linear-gradient(135deg, #0D9488 0%, #0F766E 100%)'
    },
    {
      role: 'PLANT',
      roleLabel: 'Planta QR',
      name: 'Jorge Ríos',
      initials: 'JR',
      email: 'jorge@norte.pe',
      avatarGradient: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)'
    },
    {
      role: 'CLIENT',
      roleLabel: 'Cliente',
      name: 'Lucía Méndez',
      initials: 'LM',
      email: 'lucia@norte.pe',
      avatarGradient: 'linear-gradient(135deg, #4F46E5 0%, #4338CA 100%)'
    }
  ],
  'TEN-C003': [
    {
      role: 'TENANT_ADMIN',
      roleLabel: 'Administrador',
      name: 'Valeria León',
      initials: 'VL',
      email: 'valeria@atelier.pe',
      avatarGradient: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)'
    },
    {
      role: 'RECEPTION',
      roleLabel: 'Recepción',
      name: 'Andrea Morales',
      initials: 'AM',
      email: 'andrea@atelier.pe',
      avatarGradient: 'linear-gradient(135deg, #0D9488 0%, #0F766E 100%)'
    },
    {
      role: 'PLANT',
      roleLabel: 'Planta QR',
      name: 'Mateo Silva',
      initials: 'MS',
      email: 'mateo@atelier.pe',
      avatarGradient: 'linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%)'
    },
    {
      role: 'CLIENT',
      roleLabel: 'Cliente',
      name: 'Gabriel Núñez',
      initials: 'GN',
      email: 'gabriel@atelier.pe',
      avatarGradient: 'linear-gradient(135deg, #4F46E5 0%, #4338CA 100%)'
    }
  ]
}

export const DEMO_ACCOUNTS: DemoAccount[] =
  DEMO_ACCOUNTS_BY_TENANT['TEN-LAVA01']

export function getAccountsForTenant(tenantId: string): DemoAccount[] {
  return DEMO_ACCOUNTS_BY_TENANT[tenantId] ?? DEMO_ACCOUNTS
}

export function getAccountForTenantRole(
  tenantId: string,
  role: UserRole
): DemoAccount {
  const list = getAccountsForTenant(tenantId)

  return list.find(a => a.role === role) ?? list[0]
}

export const ROLE_LABELS: Record<UserRole, string> = {
  TENANT_ADMIN: 'Administrador',
  RECEPTION: 'Recepción',
  PLANT: 'Operario de planta',
  CLIENT: 'Cliente'
}

export const WORKSPACE_NAV: NavItem[] = [
  {
    id: 'chat',
    group: 'Operación',
    label: 'Asistente IA',
    shortLabel: 'Chat',
    href: '/chat',
    description: 'Consultas de pedidos, análisis de manchas y reprogramaciones',
    shortcut: 'G C',
    roles: ['CLIENT', 'RECEPTION', 'PLANT', 'TENANT_ADMIN']
  },
  {
    id: 'pos',
    group: 'Operación',
    label: 'Recepción y caja',
    shortLabel: 'Caja',
    href: '/pos',
    description: 'Ingreso de prendas, evaluación de riesgo y emisión de ticket',
    shortcut: 'G P',
    roles: ['RECEPTION', 'TENANT_ADMIN']
  },
  {
    id: 'planta',
    group: 'Operación',
    label: 'Control en planta',
    shortLabel: 'Planta',
    href: '/planta',
    description: 'Escaneo QR por estación y verificación de lote completo',
    shortcut: 'G Q',
    roles: ['PLANT', 'RECEPTION', 'TENANT_ADMIN']
  },
  {
    id: 'admin',
    group: 'Gestión',
    label: 'Aprobaciones y calidad',
    shortLabel: 'Calidad',
    href: '/admin',
    description: 'Revisión de reclamos, pedidos con incidencias y métricas',
    shortcut: 'G A',
    badgeCount: 2,
    roles: ['TENANT_ADMIN']
  }
]

export function isRouteAllowedForRole(
  activePath: string,
  role: UserRole
): boolean {
  const nav = WORKSPACE_NAV.find(
    item => activePath === item.href || activePath.startsWith(`${item.href}/`)
  )

  if (!nav) {
    return true
  }

  return nav.roles.includes(role)
}
