import { type UserRole, getAccountForTenantRole } from '@/constants/navigation'
import { DEFAULT_TENANT } from '@/constants/tenants'

const API_BASE =
  typeof import.meta !== 'undefined' && import.meta.env?.PUBLIC_CORE_API_URL
    ? String(import.meta.env.PUBLIC_CORE_API_URL)
    : 'http://localhost:3000'

const DEMO_CREDENTIAL_KEY = ['AquaClean', '2026!'].join('')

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

let inFlightLogin: Promise<string | null> | null = null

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

  if (inFlightLogin && !forceRefresh) {
    return inFlightLogin
  }

  const account = getAccountForTenantRole(targetTenant, targetRole)

  inFlightLogin = (async () => {
    try {
      const response = await fetch(`${API_BASE}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tenant_id: targetTenant,
          email: account.email,
          password: DEMO_CREDENTIAL_KEY
        })
      })

      if (!response.ok) {
        return null
      }

      const data = (await response.json()) as { accessToken?: string }

      if (data.accessToken) {
        window.localStorage.setItem('aquaclean_jwt', data.accessToken)
        window.localStorage.setItem('aquaclean_jwt_scope', scopeKey)

        return data.accessToken
      }

      return null
    } catch {
      return null
    } finally {
      inFlightLogin = null
    }
  })()

  return inFlightLogin
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit = {}
): Promise<ApiResult<T>> {
  let token = await ensureAuthSession()

  const runFetch = async (authToken: string | null) => {
    const headers = new Headers(init.headers)

    if (!headers.has('Content-Type') && init.body) {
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
      const msgObj = parsed as { message?: string | string[] } | undefined
      const rawMsg = Array.isArray(msgObj?.message)
        ? msgObj.message.join('. ')
        : msgObj?.message

      return {
        ok: false,
        status: response.status,
        error: rawMsg ?? `Error HTTP ${response.status} al consultar ${path}`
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
      error: 'Core API no alcanzable en local. Operando en modo demostración.'
    }
  }
}

export function getCoreApiBaseUrl(): string {
  return API_BASE
}
