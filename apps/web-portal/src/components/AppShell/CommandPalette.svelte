<script lang="ts">
  import { navigate } from 'astro:transitions/client'
  import ArrowRight from 'phosphor-svelte/lib/ArrowRight'
  import MagnifyingGlass from 'phosphor-svelte/lib/MagnifyingGlass'
  import Moon from 'phosphor-svelte/lib/Moon'
  import Sun from 'phosphor-svelte/lib/Sun'

  import { Dialog } from '@/components/ui/dialog'

  import {
    ROLE_LABELS,
    type UserRole,
    WORKSPACE_NAV
  } from '@/constants/navigation'
  import { TENANTS, type TenantProfile } from '@/constants/tenants'

  interface Props {
    open?: boolean
    theme: 'dark' | 'light'
    activeRole: UserRole
    onSelectTenant: (tenant: TenantProfile) => void
    onToggleTheme: () => void
  }

  let {
    open = $bindable(false),
    theme,
    activeRole,
    onSelectTenant,
    onToggleTheme
  }: Props = $props()

  let query = $state('')
  let highlightedIndex = $state(0)
  let inputEl = $state<HTMLInputElement | null>(null)

  const allowedNav = $derived(
    WORKSPACE_NAV.filter(item => item.roles.includes(activeRole))
  )

  const filteredNav = $derived(
    allowedNav.filter(item =>
      `${item.label} ${item.description}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
  )

  const filteredTenants = $derived(
    TENANTS.filter(t =>
      `${t.nombre} ${t.sucursal} ${t.id}`
        .toLowerCase()
        .includes(query.trim().toLowerCase())
    )
  )

  const flatActions = $derived([
    ...filteredNav.map(item => ({
      key: `nav:${item.id}`,
      run: () => {
        open = false
        void navigate(item.href)
      }
    })),
    ...filteredTenants.map(tenant => ({
      key: `tenant:${tenant.id}`,
      run: () => {
        onSelectTenant(tenant)
        open = false
      }
    })),
    {
      key: 'action:theme',
      run: () => {
        onToggleTheme()
        open = false
      }
    }
  ])

  $effect(() => {
    if (open) {
      highlightedIndex = 0
      window.setTimeout(() => inputEl?.focus(), 20)
    } else {
      query = ''
    }
  })

  function handleSearchKeydown(event: KeyboardEvent) {
    if (flatActions.length === 0) {
      return
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      highlightedIndex = (highlightedIndex + 1) % flatActions.length
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      highlightedIndex =
        (highlightedIndex - 1 + flatActions.length) % flatActions.length
    } else if (event.key === 'Enter') {
      event.preventDefault()
      flatActions[highlightedIndex]?.run()
    }
  }
</script>

<Dialog
  bind:open
  title="Acceso rápido"
  description={`Módulos habilitados para el rol ${ROLE_LABELS[activeRole]}.`}
  class="max-w-xl p-4"
>
  <div class="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-elevated px-3 py-2.5">
    <MagnifyingGlass size={16} class="shrink-0 text-fg-muted" />
    <label for="cmd-palette-search" class="sr-only">Buscar acción o módulo</label>
    <input
      bind:this={inputEl}
      id="cmd-palette-search"
      type="text"
      bind:value={query}
      onkeydown={handleSearchKeydown}
      placeholder="Buscar módulo permitido, lavandería o acción..."
      class="w-full bg-transparent text-base text-fg-primary placeholder:text-fg-muted focus:outline-none sm:text-sm"
    />
  </div>

  <div class="flex max-h-80 flex-col gap-4 overflow-y-auto py-1">
    {#if filteredNav.length > 0}
      <div class="flex flex-col gap-1">
        <span class="caption-3 px-2 text-fg-muted">
          Módulos habilitados ({ROLE_LABELS[activeRole]})
        </span>
        {#each filteredNav as item, idx (item.id)}
          <button
            type="button"
            onclick={() => {
              open = false
              void navigate(item.href)
            }}
            class={[
              'flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              highlightedIndex === idx ? 'bg-hover' : 'hover:bg-hover'
            ]}
          >
            <div class="flex min-w-0 flex-col">
              <span class="body-5 truncate text-fg-primary">{item.label}</span>
              <span class="caption-5 truncate text-fg-muted">{item.description}</span>
            </div>
            <ArrowRight size={14} class="shrink-0 text-fg-muted" />
          </button>
        {/each}
      </div>
    {:else}
      <p class="caption-5 px-2 text-fg-muted">
        Sin módulos coincidentes para el rol {ROLE_LABELS[activeRole]}.
      </p>
    {/if}

    {#if filteredTenants.length > 0}
      <div class="flex flex-col gap-1">
        <span class="caption-3 px-2 text-fg-muted">Cambiar lavandería</span>
        {#each filteredTenants as tenant, idx (tenant.id)}
          {@const flatIdx = filteredNav.length + idx}
          <button
            type="button"
            onclick={() => {
              onSelectTenant(tenant)
              open = false
            }}
            class={[
              'flex cursor-pointer items-center justify-between gap-3 rounded-xl px-3 py-2 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              highlightedIndex === flatIdx ? 'bg-hover' : 'hover:bg-hover'
            ]}
          >
            <span class="flex min-w-0 items-center gap-2.5">
              <span
                class="caption-3 flex size-6 shrink-0 items-center justify-center rounded-md font-mono text-white"
                style="background-color: {tenant.accentOklch};"
              >
                {tenant.sigla}
              </span>
              <span class="body-5 truncate text-fg-primary">{tenant.nombre}</span>
            </span>
            <span class="caption-5 shrink-0 text-fg-muted">{tenant.sucursal}</span>
          </button>
        {/each}
      </div>
    {/if}

    <div class="flex flex-col gap-1 border-t border-border-subtle pt-2">
      <button
        type="button"
        onclick={() => {
          onToggleTheme()
          open = false
        }}
        class={[
          'flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-left text-fg-secondary transition-colors duration-150 hover:bg-hover hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
          highlightedIndex === flatActions.length - 1 ? 'bg-hover text-fg-primary' : ''
        ]}
      >
        {#if theme === 'dark'}
          <Sun size={15} />
          <span class="body-5">Activar modo claro lino</span>
        {:else}
          <Moon size={15} />
          <span class="body-5">Activar modo oscuro</span>
        {/if}
      </button>
    </div>
  </div>
</Dialog>
