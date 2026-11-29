<script lang="ts">
  import type { Snippet } from 'svelte'

  import { navigate } from 'astro:transitions/client'
  import { Dialog as DialogPrimitive } from 'bits-ui'
  import ChatCircleDots from 'phosphor-svelte/lib/ChatCircleDots'
  import House from 'phosphor-svelte/lib/House'
  import List from 'phosphor-svelte/lib/List'
  import LockKey from 'phosphor-svelte/lib/LockKey'
  import MagnifyingGlass from 'phosphor-svelte/lib/MagnifyingGlass'
  import QrCode from 'phosphor-svelte/lib/QrCode'
  import ShieldCheck from 'phosphor-svelte/lib/ShieldCheck'
  import SidebarSimple from 'phosphor-svelte/lib/SidebarSimple'
  import Storefront from 'phosphor-svelte/lib/Storefront'
  import X from 'phosphor-svelte/lib/X'
  import { toast } from 'svelte-sonner'

  import { BrandMark } from '@/components/BrandMark'
  import { Badge } from '@/components/ui/badge'
  import { Button } from '@/components/ui/button'
  import { Separator } from '@/components/ui/separator'

  import { ensureAuthSession } from '@/helpers/api-client'
  import { countPendingIncidents } from '@/helpers/workspace-store'

  import {
    ROLE_LABELS,
    type UserRole,
    WORKSPACE_NAV,
    isRouteAllowedForRole
  } from '@/constants/navigation'
  import { DEFAULT_TENANT, TENANTS, type TenantProfile } from '@/constants/tenants'

  import AccountSwitcher from './AccountSwitcher.svelte'
  import CommandPalette from './CommandPalette.svelte'
  import ThemeToggle from './ThemeToggle.svelte'
  import WorkspaceSwitcher from './WorkspaceSwitcher.svelte'

  interface Props {
    activePath: string
    pageTitle: string
    children?: Snippet
  }

  let { activePath, pageTitle, children }: Props = $props()

  const VALID_ROLES: UserRole[] = [
    'TENANT_ADMIN',
    'RECEPTION',
    'PLANT',
    'CLIENT'
  ]

  let mobileOpen = $state(false)
  let collapsed = $state(false)
  let commandOpen = $state(false)
  let theme = $state<'dark' | 'light'>('dark')
  let selectedTenantId = $state(DEFAULT_TENANT.id)
  let activeRole = $state<UserRole>('TENANT_ADMIN')
  let authSynced = $state(false)
  let preferencesLoaded = $state(false)
  let pendingApprovals = $state(0)

  const currentTenant = $derived(
    TENANTS.find(t => t.id === selectedTenantId) ?? DEFAULT_TENANT
  )

  const visibleNav = $derived(
    WORKSPACE_NAV.filter(item => item.roles.includes(activeRole))
  )

  const operNav = $derived(visibleNav.filter(i => i.group === 'Operación'))
  const gestNav = $derived(visibleNav.filter(i => i.group === 'Gestión'))

  const routeAllowed = $derived(isRouteAllowedForRole(activePath, activeRole))
  const fallbackRoute = $derived(visibleNav[0]?.href ?? '/chat')

  function applyTenant(next: TenantProfile) {
    selectedTenantId = next.id
    pendingApprovals = countPendingIncidents(next.id)
    document.documentElement.style.setProperty(
      '--tenant-accent',
      next.accentOklch
    )
    window.localStorage.setItem('aquaclean_tenant_id', next.id)
    window.dispatchEvent(
      new CustomEvent('aquaclean:tenant-change', { detail: next })
    )
    void ensureAuthSession(next.id, activeRole, true).then(tok => {
      authSynced = Boolean(tok)
    })
  }

  function applyRole(nextRole: UserRole) {
    activeRole = nextRole
    window.localStorage.setItem('aquaclean_role', nextRole)
    window.dispatchEvent(
      new CustomEvent('aquaclean:role-change', { detail: nextRole })
    )
    void ensureAuthSession(selectedTenantId, nextRole, true).then(tok => {
      authSynced = Boolean(tok)
    })

    if (!isRouteAllowedForRole(activePath, nextRole)) {
      const nextTarget =
        WORKSPACE_NAV.find(i => i.roles.includes(nextRole))?.href ?? '/chat'

      toast.info(`Redirigiendo por permisos de ${ROLE_LABELS[nextRole]}`, {
        description: `Este perfil no tiene acceso a ${pageTitle}.`
      })
      void navigate(nextTarget)
    }
  }

  function toggleCollapsed() {
    collapsed = !collapsed
    window.localStorage.setItem(
      'aquaclean_sidebar_collapsed',
      collapsed ? '1' : '0'
    )
  }

  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'

    theme = next
    document.documentElement.setAttribute('data-theme', next)
    window.localStorage.setItem('aquaclean_theme', next)
    const metaTheme = document.querySelector('meta[name="theme-color"]')

    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        next === 'light' ? '#faf9f6' : '#000000'
      )
    }

    window.dispatchEvent(
      new CustomEvent('aquaclean:theme-change', { detail: next })
    )
  }

  $effect(() => {
    const syncStoredPreferences = () => {
      theme =
        document.documentElement.getAttribute('data-theme') === 'light'
          ? 'light'
          : 'dark'

      const savedTenant = window.localStorage.getItem('aquaclean_tenant_id')
      const foundTenant = TENANTS.find(t => t.id === savedTenant)
      const resolvedTenantId = foundTenant?.id ?? DEFAULT_TENANT.id

      if (foundTenant) {
        selectedTenantId = foundTenant.id
        document.documentElement.style.setProperty(
          '--tenant-accent',
          foundTenant.accentOklch
        )
      }

      const savedRole = window.localStorage.getItem('aquaclean_role') as
        | UserRole
        | null
      const resolvedRole =
        savedRole && VALID_ROLES.includes(savedRole)
          ? savedRole
          : 'TENANT_ADMIN'

      activeRole = resolvedRole
      collapsed =
        window.localStorage.getItem('aquaclean_sidebar_collapsed') === '1'
      pendingApprovals = countPendingIncidents(resolvedTenantId)
      preferencesLoaded = true

      void ensureAuthSession(resolvedTenantId, resolvedRole).then(tok => {
        authSynced = Boolean(tok)
      })
    }

    const onThemeChange = (ev: Event) => {
      const next = (ev as CustomEvent<'dark' | 'light'>).detail

      if (next === 'dark' || next === 'light') {
        theme = next
      }
    }

    const onStoreUpdate = () => {
      pendingApprovals = countPendingIncidents(selectedTenantId)
    }

    syncStoredPreferences()
    document.addEventListener('astro:after-swap', syncStoredPreferences)
    window.addEventListener('aquaclean:theme-change', onThemeChange)
    window.addEventListener('aquaclean:store-update', onStoreUpdate)

    return () => {
      document.removeEventListener('astro:after-swap', syncStoredPreferences)
      window.removeEventListener('aquaclean:theme-change', onThemeChange)
      window.removeEventListener('aquaclean:store-update', onStoreUpdate)
    }
  })

  function handleWindowKeydown(event: KeyboardEvent) {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault()
      commandOpen = !commandOpen
    }
  }

  function isActive(href: string): boolean {
    return activePath === href || activePath.startsWith(`${href}/`)
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<CommandPalette
  bind:open={commandOpen}
  {theme}
  {activeRole}
  onSelectTenant={applyTenant}
  onToggleTheme={toggleTheme}
/>

<div class="flex h-dvh w-full overflow-hidden bg-canvas text-fg-primary">
  <aside
    aria-label="Barra lateral de navegación"
    class={[
      'hidden h-dvh shrink-0 flex-col justify-between overflow-y-auto border-r border-border-subtle bg-surface p-3 lg:flex',
      collapsed ? 'w-[74px]' : 'w-68'
    ]}
  >
    <div class="flex flex-col gap-3">
      <div
        class={[
          'flex items-center px-1 py-1',
          collapsed ? 'justify-center' : 'justify-between'
        ]}
      >
        <a
          href="/"
          class="rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          aria-label="Inicio de AquaClean"
        >
          <BrandMark size={24} showWordmark={!collapsed} />
        </a>
        {#if !collapsed}
          <Button
            variant="ghost"
            size="icon"
            onclick={toggleCollapsed}
            aria-label="Contraer barra lateral"
            title="Contraer barra lateral"
          >
            <SidebarSimple size={17} weight="regular" />
          </Button>
        {/if}
      </div>

      <WorkspaceSwitcher
        {currentTenant}
        {collapsed}
        {theme}
        onSelectTenant={applyTenant}
        onToggleTheme={toggleTheme}
      />

      <button
        type="button"
        onclick={() => (commandOpen = true)}
        aria-label="Abrir búsqueda rápida"
        class={[
          'pressable flex cursor-pointer items-center rounded-xl border border-border-subtle bg-canvas/70 px-2.5 py-2 text-fg-muted transition-colors duration-150 hover:bg-hover hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
          collapsed ? 'justify-center' : 'justify-between'
        ]}
      >
        <span class="caption-5 flex items-center gap-2">
          <MagnifyingGlass size={15} />
          {#if !collapsed}
            <span>Ir a...</span>
          {/if}
        </span>
        {#if !collapsed}
          <kbd
            class="caption-5 rounded-md border border-border-subtle bg-elevated px-1.5 py-0.5 font-mono text-fg-muted"
          >
            ⌘K
          </kbd>
        {/if}
      </button>

      <Separator />

      <nav aria-label="Operación diaria" class="flex flex-col gap-1">
        {#if !collapsed}
          <span class="caption-3 px-2.5 pb-1 text-fg-muted">Operación</span>
        {/if}
        {#each operNav as item (item.id)}
          {@const active = isActive(item.href)}
          <a
            href={item.href}
            aria-current={active ? 'page' : undefined}
            aria-label={collapsed ? item.label : undefined}
            title={collapsed ? item.label : undefined}
            class={[
              'flex items-center rounded-xl px-2.5 py-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              collapsed ? 'justify-center' : 'justify-between gap-2.5',
              active
                ? 'border border-border-subtle bg-elevated text-fg-primary'
                : 'border border-transparent text-fg-secondary hover:bg-hover hover:text-fg-primary'
            ]}
          >
            <span class="flex items-center gap-2.5">
              {#if item.id === 'chat'}
                <ChatCircleDots
                  size={18}
                  weight={active ? 'fill' : 'regular'}
                  aria-hidden="true"
                />
              {:else if item.id === 'pos'}
                <Storefront
                  size={18}
                  weight={active ? 'fill' : 'regular'}
                  aria-hidden="true"
                />
              {:else}
                <QrCode
                  size={18}
                  weight={active ? 'fill' : 'regular'}
                  aria-hidden="true"
                />
              {/if}
              {#if !collapsed}
                <span class="title-4">{item.label}</span>
              {/if}
            </span>
          </a>
        {/each}
      </nav>

      {#if gestNav.length > 0}
        <nav aria-label="Gestión y calidad" class="flex flex-col gap-1 pt-2">
          {#if !collapsed}
            <span class="caption-3 px-2.5 pb-1 text-fg-muted">Gestión</span>
          {/if}
          {#each gestNav as item (item.id)}
            {@const active = isActive(item.href)}
            <a
              href={item.href}
              aria-current={active ? 'page' : undefined}
              aria-label={collapsed ? item.label : undefined}
              title={collapsed ? item.label : undefined}
              class={[
                'flex items-center rounded-xl px-2.5 py-2 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                collapsed ? 'justify-center' : 'justify-between gap-2.5',
                active
                  ? 'border border-border-subtle bg-elevated text-fg-primary'
                  : 'border border-transparent text-fg-secondary hover:bg-hover hover:text-fg-primary'
              ]}
            >
              <span class="flex items-center gap-2.5">
                <ShieldCheck
                  size={18}
                  weight={active ? 'fill' : 'regular'}
                  aria-hidden="true"
                />
                {#if !collapsed}
                  <span class="title-4">{item.label}</span>
                {/if}
              </span>
              {#if !collapsed && pendingApprovals > 0}
                <Badge variant="warn" class="px-1.5 py-0">
                  {pendingApprovals}
                </Badge>
              {/if}
            </a>
          {/each}
        </nav>
      {/if}
    </div>

    <div class="flex flex-col gap-2 border-t border-border-subtle pt-3">
      {#if collapsed}
        <Button
          variant="ghost"
          size="icon"
          class="mx-auto"
          onclick={toggleCollapsed}
          aria-label="Expandir barra lateral"
          title="Expandir barra lateral"
        >
          <SidebarSimple size={17} weight="regular" />
        </Button>
      {/if}

      <AccountSwitcher
        tenantId={currentTenant.id}
        {activeRole}
        {collapsed}
        onSelectRole={applyRole}
      />
    </div>
  </aside>

  <div class="flex min-w-0 flex-1 flex-col overflow-hidden">
    <header
      class="apple-glass z-30 flex shrink-0 items-center justify-between gap-2 border-b border-border-subtle px-4 py-3 lg:hidden"
    >
      <div class="flex min-w-0 items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          onclick={() => (mobileOpen = !mobileOpen)}
          aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={mobileOpen}
          aria-controls="workspace-mobile-menu"
        >
          {#if mobileOpen}
            <X size={20} weight="regular" />
          {:else}
            <List size={20} weight="regular" />
          {/if}
        </Button>
        <BrandMark size={22} />
        <div class="flex min-w-0 flex-col">
          <span class="title-4 truncate text-fg-primary">{pageTitle}</span>
          <span class="caption-5 truncate text-fg-muted">
            {currentTenant.sigla} · {ROLE_LABELS[activeRole]}
          </span>
        </div>
      </div>

      <div class="flex shrink-0 items-center gap-1.5">
        <Button
          variant="ghost"
          size="icon"
          onclick={() => (commandOpen = true)}
          aria-label="Abrir búsqueda rápida"
        >
          <MagnifyingGlass size={18} />
        </Button>
        <ThemeToggle />
      </div>
    </header>

    <header
      class="apple-glass z-20 hidden shrink-0 items-center justify-between border-b border-border-subtle px-8 py-3 lg:flex"
    >
      <div class="flex items-center gap-2">
        <span class="caption-5 text-fg-muted">{currentTenant.nombre}</span>
        <span class="caption-5 text-fg-muted">/</span>
        <span class="caption-3 text-fg-primary">{pageTitle}</span>
      </div>

      <div class="flex items-center gap-2.5">
        <button
          type="button"
          onclick={() => (commandOpen = true)}
          class="pressable caption-5 inline-flex cursor-pointer items-center gap-2 rounded-full border border-border-subtle bg-elevated/80 px-3 py-1 text-fg-secondary hover:bg-hover hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <MagnifyingGlass size={13} />
          <span>Buscar</span>
          <kbd class="font-mono text-fg-muted">⌘K</kbd>
        </button>
        <ThemeToggle />
        <Badge variant="ok" class="rounded-full">
          <span class="size-1.5 rounded-full bg-status-ok"></span>
          {authSynced ? 'En línea' : 'Operativo'}
        </Badge>
      </div>
    </header>

    <DialogPrimitive.Root bind:open={mobileOpen}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          class="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm lg:hidden"
        />
        <DialogPrimitive.Content
          id="workspace-mobile-menu"
          class="fixed inset-0 z-50 flex flex-col justify-between gap-5 overflow-y-auto bg-canvas/98 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl focus:outline-none lg:hidden"
        >
          <div class="flex flex-col gap-5">
            <div class="flex items-center justify-between">
              <DialogPrimitive.Title class="sr-only">
                Menú del espacio de trabajo
              </DialogPrimitive.Title>
              <BrandMark size={26} showWordmark />
              <DialogPrimitive.Close
                class="flex size-9 cursor-pointer items-center justify-center rounded-full text-fg-primary hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                aria-label="Cerrar menú móvil"
              >
                <X size={22} weight="regular" />
              </DialogPrimitive.Close>
            </div>

            <WorkspaceSwitcher
              {currentTenant}
              {theme}
              onSelectTenant={applyTenant}
              onToggleTheme={toggleTheme}
            />

            <nav class="flex flex-col gap-2" aria-label="Navegación móvil">
              {#each visibleNav as item (item.id)}
                {@const active = isActive(item.href)}
                <a
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  onclick={() => (mobileOpen = false)}
                  class={[
                    'flex flex-col gap-0.5 rounded-xl border px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    active
                      ? 'border-accent bg-elevated text-fg-primary'
                      : 'border-border-subtle bg-surface text-fg-secondary'
                  ]}
                >
                  <span class="title-3 text-fg-primary">{item.label}</span>
                  <span class="caption-5 text-fg-muted">{item.description}</span>
                </a>
              {/each}
            </nav>
          </div>

          <div class="flex flex-col gap-3">
            <AccountSwitcher
              tenantId={currentTenant.id}
              {activeRole}
              onSelectRole={applyRole}
            />
            <a
              href="/"
              onclick={() => (mobileOpen = false)}
              class="button-sm flex items-center justify-center gap-2 rounded-xl border border-border-subtle bg-surface py-2.5 text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <House size={16} />
              Volver a la portada
            </a>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>

    <main id="main-content" class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        {#if !preferencesLoaded || routeAllowed}
          {@render children?.()}
        {:else}
          <div
            class="mx-auto flex max-w-lg flex-col items-center gap-4 rounded-3xl border border-border-subtle bg-surface p-8 text-center"
          >
            <span
              class="flex size-12 items-center justify-center rounded-2xl border border-status-warn/40 bg-status-warn/10 text-status-warn"
            >
              <LockKey size={24} weight="fill" />
            </span>
            <h1 class="heading-5 text-fg-primary">
              Acceso restringido por rol
            </h1>
            <p class="body-6 text-fg-secondary">
              Tu perfil actual ({ROLE_LABELS[activeRole]}) no tiene permisos para acceder a {pageTitle}. Cambia de cuenta en el selector inferior o vuelve a tu módulo autorizado.
            </p>
            <a
              href={fallbackRoute}
              class="pressable button-sm inline-flex items-center justify-center rounded-full bg-accent px-5 py-2.5 text-white hover:brightness-110"
            >
              Ir a mi módulo autorizado
            </a>
          </div>
        {/if}
      </div>
    </main>
  </div>
</div>
