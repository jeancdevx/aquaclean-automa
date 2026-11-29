<script lang="ts">
  import { navigate } from 'astro:transitions/client'
  import { Collapsible } from 'bits-ui'
  import ArrowRight from 'phosphor-svelte/lib/ArrowRight'
  import CaretDown from 'phosphor-svelte/lib/CaretDown'
  import Eye from 'phosphor-svelte/lib/Eye'
  import EyeSlash from 'phosphor-svelte/lib/EyeSlash'
  import LockKey from 'phosphor-svelte/lib/LockKey'
  import ShieldCheck from 'phosphor-svelte/lib/ShieldCheck'
  import { toast } from 'svelte-sonner'

  import { ThemeToggle } from '@/components/AppShell'
  import { BrandMark } from '@/components/BrandMark'
  import { Alert } from '@/components/ui/alert'
  import { Badge } from '@/components/ui/badge'
  import { Button } from '@/components/ui/button'

  import {
    ensureAuthSession,
    loginWithCredentials
  } from '@/helpers/api-client'

  import {
    type DemoAccount,
    WORKSPACE_NAV,
    getAccountsForTenant
  } from '@/constants/navigation'
  import { DEFAULT_TENANT, TENANTS } from '@/constants/tenants'

  let tenantId = $state(DEFAULT_TENANT.id)
  let email = $state('martin@elsol.pe')
  let password = $state('')
  let showPassword = $state(false)
  let loading = $state(false)
  let demoDrawerOpen = $state(false)
  let errorMessage = $state('')

  const selectedTenant = $derived(
    TENANTS.find(t => t.id === tenantId) ?? DEFAULT_TENANT
  )

  const tenantAccounts = $derived(getAccountsForTenant(tenantId))

  function selectTenant(nextId: string) {
    tenantId = nextId
    const accounts = getAccountsForTenant(nextId)

    email = accounts[0]?.email ?? ''
    errorMessage = ''
    const profile = TENANTS.find(t => t.id === nextId)

    if (profile) {
      document.documentElement.style.setProperty(
        '--tenant-accent',
        profile.accentOklch
      )
    }
  }

  function redirectAfterLogin(role: DemoAccount['role']) {
    const firstAllowed =
      WORKSPACE_NAV.find(item => item.roles.includes(role))?.href ?? '/chat'

    void navigate(firstAllowed)
  }

  async function handleSubmit(event: SubmitEvent) {
    event.preventDefault()
    errorMessage = ''

    if (!email.trim() || !password) {
      errorMessage = 'Ingresa tu correo y contraseña para continuar.'

      return
    }

    loading = true

    const result = await loginWithCredentials({
      tenantId,
      email,
      password
    })

    loading = false

    if (!result.ok || !result.data) {
      errorMessage =
        result.error ?? 'No se pudo iniciar sesión. Revisa tus credenciales.'

      return
    }

    toast.success(`Bienvenido a ${selectedTenant.nombre}`, {
      description: `Sesión iniciada como ${result.data.user.email}`
    })
    redirectAfterLogin(result.data.user.role)
  }

  async function enterDemoProfile(account: DemoAccount) {
    errorMessage = ''
    loading = true
    window.localStorage.setItem('aquaclean_tenant_id', tenantId)
    window.localStorage.setItem('aquaclean_role', account.role)

    const token = await ensureAuthSession(tenantId, account.role, true)

    loading = false

    if (!token) {
      email = account.email
      errorMessage =
        'El acceso directo de demostración no está habilitado en el servidor. Ingresa tu contraseña para continuar.'

      return
    }

    toast.success(`Sesión iniciada como ${account.name}`, {
      description: `${selectedTenant.nombre} · ${account.roleLabel}`
    })
    redirectAfterLogin(account.role)
  }
</script>

<div class="flex min-h-dvh flex-col bg-canvas text-fg-primary">
  <header class="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
    <a
      href="/"
      class="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      aria-label="Volver a la portada de AquaClean"
    >
      <BrandMark size={26} showWordmark />
    </a>

    <div class="flex items-center gap-2">
      <ThemeToggle />
      <a
        href="/"
        class="title-4 rounded-full border border-border-subtle bg-surface px-4 py-1.5 text-fg-secondary transition-colors hover:bg-hover hover:text-fg-primary"
      >
        Volver al inicio
      </a>
    </div>
  </header>

  <main
    id="main-content"
    class="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-8 sm:px-6"
  >
    <div class="flex flex-col gap-6 rounded-3xl border border-border-subtle bg-surface p-6 shadow-2xl sm:p-8">
      <div class="flex flex-col gap-2">
        <Badge variant="ok" class="w-fit">
          <ShieldCheck size={12} weight="fill" />
          Acceso aislado por empresa
        </Badge>
        <h1 class="heading-4 text-fg-primary">Inicia sesión</h1>
        <p class="body-6 text-fg-secondary">
          Elige tu lavandería e ingresa con tu cuenta operativa o de cliente.
        </p>
      </div>

      <div class="flex flex-col gap-2">
        <span id="login-tenant-label" class="title-4 text-fg-primary">
          Lavandería
        </span>
        <div
          role="group"
          aria-labelledby="login-tenant-label"
          class="grid grid-cols-1 gap-2 sm:grid-cols-3"
        >
          {#each TENANTS as tenant (tenant.id)}
            {@const active = tenant.id === tenantId}
            <button
              type="button"
              aria-pressed={active}
              onclick={() => selectTenant(tenant.id)}
              class={[
                'flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:flex-col sm:items-start',
                active
                  ? 'border-accent bg-accent/12 text-fg-primary'
                  : 'border-border-subtle bg-elevated text-fg-secondary hover:bg-hover'
              ]}
            >
              <span
                class="caption-3 flex size-6 shrink-0 items-center justify-center rounded-md font-mono text-white"
                style="background-color: {tenant.accentOklch};"
              >
                {tenant.sigla}
              </span>
              <span class="caption-3 truncate text-fg-primary">
                {tenant.nombre.replace('Lavandería ', '')}
              </span>
            </button>
          {/each}
        </div>
      </div>

      <form onsubmit={handleSubmit} class="flex flex-col gap-4" novalidate>
        <div class="flex flex-col gap-1.5">
          <label for="login-email" class="title-4 text-fg-primary">
            Correo electrónico
          </label>
          <input
            id="login-email"
            type="email"
            autocomplete="email"
            required
            bind:value={email}
            placeholder="nombre@tulavanderia.pe"
            aria-invalid={Boolean(errorMessage)}
            class="h-11 rounded-xl border border-border-subtle bg-elevated px-3.5 text-base text-fg-primary sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
        </div>

        <div class="flex flex-col gap-1.5">
          <label for="login-password" class="title-4 text-fg-primary">
            Contraseña
          </label>
          <div class="relative flex items-center">
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autocomplete="current-password"
              required
              bind:value={password}
              placeholder="Ingresa tu contraseña"
              aria-invalid={Boolean(errorMessage)}
              class="h-11 w-full rounded-xl border border-border-subtle bg-elevated pr-11 pl-3.5 text-base text-fg-primary sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
            <button
              type="button"
              onclick={() => (showPassword = !showPassword)}
              aria-label={showPassword
                ? 'Ocultar contraseña'
                : 'Mostrar contraseña'}
              class="absolute right-1.5 flex size-8 cursor-pointer items-center justify-center rounded-lg text-fg-muted hover:bg-hover hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {#if showPassword}
                <EyeSlash size={17} />
              {:else}
                <Eye size={17} />
              {/if}
            </button>
          </div>
        </div>

        {#if errorMessage}
          <div role="alert">
            <Alert tone="danger" title="No se pudo iniciar sesión">
              {errorMessage}
            </Alert>
          </div>
        {/if}

        <Button
          type="submit"
          variant="primary"
          size="md"
          disabled={loading}
          class="h-11 w-full rounded-full"
        >
          <LockKey size={16} weight="bold" />
          {loading ? 'Verificando acceso...' : 'Entrar al espacio de trabajo'}
          <ArrowRight size={15} weight="bold" />
        </Button>
      </form>

      <Collapsible.Root
        bind:open={demoDrawerOpen}
        class="border-t border-border-subtle pt-4"
      >
        <Collapsible.Trigger
          class="caption-3 flex w-full cursor-pointer items-center justify-between rounded-lg py-1 text-fg-secondary hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span>Perfiles de evaluación de {selectedTenant.nombre}</span>
          <CaretDown
            size={14}
            class="transition-transform duration-200"
            style="transform: rotate({demoDrawerOpen ? 180 : 0}deg);"
          />
        </Collapsible.Trigger>
        <Collapsible.Content class="mt-3 flex flex-col gap-2">
          <p class="caption-5 text-fg-muted">
            Selecciona una cuenta para entrar directamente en modo evaluación o rellenar su correo.
          </p>
          {#each tenantAccounts as account (account.role)}
            <button
              type="button"
              disabled={loading}
              onclick={() => enterDemoProfile(account)}
              class="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border-subtle bg-elevated px-3 py-2.5 text-left transition-colors hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <div class="flex min-w-0 items-center gap-2.5">
                <span
                  class="caption-3 flex size-8 shrink-0 items-center justify-center rounded-full text-white"
                  style="background-color: {selectedTenant.accentHex};"
                >
                  {account.initials}
                </span>
                <div class="flex min-w-0 flex-col">
                  <span class="body-5 truncate text-fg-primary">
                    {account.name}
                  </span>
                  <span class="caption-5 truncate text-fg-muted">
                    {account.roleLabel} · {account.email}
                  </span>
                </div>
              </div>
              <ArrowRight size={14} class="shrink-0 text-fg-muted" />
            </button>
          {/each}
        </Collapsible.Content>
      </Collapsible.Root>
    </div>
  </main>
</div>
