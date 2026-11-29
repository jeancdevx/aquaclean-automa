import type { UserRole } from '@/constants/navigation'
import { DEFAULT_TENANT } from '@/constants/tenants'

const API_BASE =
  typeof import.meta !== 'undefined' && import.meta.env?.PUBLIC_CORE_API_URL
    ? String(import.meta.env.PUBLIC_CORE_API_URL)
    : 'http://localhost:3000'

export interface AuthSessionUser {
  sub: string
  tenantId: string
  sucursalId: string
  email: string
  role: UserRole
}

export interface ApiResult<T> {
  ok: boolean
  status: number
  data?: T
  error?: string
  offlineFallback?: boolean
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') {
    return null
  }

  return window.localStorage.getItem('aquaclean_jwt')
}

export function getStoredUser(): AuthSessionUser | null {
  if (typeof window === 'undefined') {
    return null
  }

  try {
    const raw = window.localStorage.getItem('aquaclean_user')

    return raw ? (JSON.parse(raw) as AuthSessionUser) : null
  } catch {
    return null
  }
}

export function getActiveSessionContext(): {
  tenantId: string
  role: UserRole
} {
  if (typeof window === 'undefined') {
    return { tenantId: DEFAULT_TENANT.id, role: 'TENANT_ADMIN' }
  }

  const tenantId =
    window.localStorage.getItem('aquaclean_tenant_id') ?? DEFAULT_TENANT.id
  const role =
    (window.localStorage.getItem('aquaclean_role') as UserRole | null) ??
    'TENANT_ADMIN'

  return { tenantId, role }
}

export function persistAuthSession(
  accessToken: string,
  user: AuthSessionUser
): void {
  if (typeof window === 'undefined') {
    return
  }

  const scopeKey = `${user.tenantId}:${user.role}`

  window.localStorage.setItem('aquaclean_jwt', accessToken)
  window.localStorage.setItem('aquaclean_jwt_scope', scopeKey)
  window.localStorage.setItem('aquaclean_user', JSON.stringify(user))
  window.localStorage.setItem('aquaclean_tenant_id', user.tenantId)
  window.localStorage.setItem('aquaclean_role', user.role)
}

export function logoutSession(): void {
  if (typeof window === 'undefined') {
    return
  }

  window.localStorage.removeItem('aquaclean_jwt')
  window.localStorage.removeItem('aquaclean_jwt_scope')
  window.localStorage.removeItem('aquaclean_user')
}

function extractApiError(parsed: unknown, fallback: string): string {
  if (!parsed || typeof parsed !== 'object') {
    return fallback
  }

  const record = parsed as {
    message?: string | string[]
    detail?: string | { message?: string | string[] }
  }

  const candidate =
    record.message ??
    (typeof record.detail === 'string' ? record.detail : record.detail?.message)

  if (Array.isArray(candidate)) {
    return candidate.join('. ')
  }

  return typeof candidate === 'string' && candidate.trim()
    ? candidate
    : fallback
}

export async function loginWithCredentials(params: {
  tenantId: string
  email: string
  password: string
}): Promise<ApiResult<{ accessToken: string; user: AuthSessionUser }>> {
  try {
    const response = await fetch(`${API_BASE}/api/v1/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        tenant_id: params.tenantId,
        email: params.email.trim().toLowerCase(),
        password: params.password
      })
    })
    const text = await response.text()
    const parsed = text
      ? (JSON.parse(text) as { accessToken?: string; user?: AuthSessionUser })
      : undefined

    if (!response.ok || !parsed?.accessToken || !parsed.user) {
      return {
        ok: false,
        status: response.status,
        error: extractApiError(
          parsed,
          'Credenciales inválidas. Verifica tu lavandería, correo y contraseña.'
        )
      }
    }

    persistAuthSession(parsed.accessToken, parsed.user)

    return {
      ok: true,
      status: response.status,
      data: { accessToken: parsed.accessToken, user: parsed.user }
    }
  } catch {
    return {
      ok: false,
      status: 0,
      offlineFallback: true,
      error: 'No se pudo conectar con el servidor de autenticación.'
    }
  }
}

const inFlightByScope = new Map<string, Promise<string | null>>()

export async function ensureAuthSession(
  tenantId?: string,
  role?: UserRole,
  forceRefresh = false
): Promise<string | null> {
  if (typeof window === 'undefined') {
    return null
  }

  const ctx = getActiveSessionContext()
  const targetTenant = tenantId ?? ctx.tenantId
  const targetRole = role ?? ctx.role
  const scopeKey = `${targetTenant}:${targetRole}`
  const existingToken = window.localStorage.getItem('aquaclean_jwt')
  const existingScope = window.localStorage.getItem('aquaclean_jwt_scope')

  if (!forceRefresh && existingToken && existingScope === scopeKey) {
    return existingToken
  }

  const pending = inFlightByScope.get(scopeKey)

  if (pending && !forceRefresh) {
    return pending
  }

  const request = (async () => {
    try {
      const response = await fetch(`${API_BASE}/api/v1/auth/demo-session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: targetTenant,
          role: targetRole
        })
      })

      if (!response.ok) {
        return null
      }

      const data = (await response.json()) as {
        accessToken?: string
        user?: AuthSessionUser
      }

      const latest = getActiveSessionContext()

      if (
        data.accessToken &&
        data.user &&
        `${latest.tenantId}:${latest.role}` === scopeKey
      ) {
        persistAuthSession(data.accessToken, data.user)

        return data.accessToken
      }

      return data.accessToken ?? null
    } catch {
      return null
    } finally {
      inFlightByScope.delete(scopeKey)
    }
  })()

  inFlightByScope.set(scopeKey, request)

  return request
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<ApiResult<T>> {
  let token = getStoredToken() ?? (await ensureAuthSession())

  const runFetch = async (authToken: string | null) => {
    const headers = new Headers(init.headers)

    if (
      !headers.has('Content-Type') &&
      init.body &&
      !(init.body instanceof FormData)
    ) {
      headers.set('Content-Type', 'application/json')
    }

    if (authToken) {
      headers.set('Authorization', `Bearer ${authToken}`)
    }

    return fetch(`${API_BASE}${path}`, {
      ...init,
      headers
    })
  }

  try {
    let response = await runFetch(token)

    if (response.status === 401) {
      token = await ensureAuthSession(undefined, undefined, true)

      if (token) {
        response = await runFetch(token)
      }
    }

    const text = await response.text()
    let parsed: T | undefined

    if (text) {
      try {
        parsed = JSON.parse(text) as T
      } catch {
        parsed = undefined
      }
    }

    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        error: extractApiError(
          parsed,
          `Error HTTP ${response.status} al consultar ${path}`
        )
      }
    }

    return {
      ok: true,
      status: response.status,
      data: parsed
    }
  } catch {
    return {
      ok: false,
      status: 0,
      offlineFallback: true,
      error: 'Servidor no alcanzable en local. Operando en modo sin conexión.'
    }
  }
}

export function getCoreApiBaseUrl(): string {
  return API_BASE
}
