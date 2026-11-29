<script lang="ts">
  import { navigate } from 'astro:transitions/client'
  import { DropdownMenu } from 'bits-ui'
  import CaretUpDown from 'phosphor-svelte/lib/CaretUpDown'
  import Check from 'phosphor-svelte/lib/Check'
  import House from 'phosphor-svelte/lib/House'
  import SignOut from 'phosphor-svelte/lib/SignOut'
  import { toast } from 'svelte-sonner'

  import { Badge } from '@/components/ui/badge'

  import { logoutSession } from '@/helpers/api-client'

  import {
    type DemoAccount,
    type UserRole,
    getAccountForTenantRole,
    getAccountsForTenant
  } from '@/constants/navigation'
  import { DEFAULT_TENANT, TENANTS } from '@/constants/tenants'

  interface Props {
    tenantId: string
    activeRole: UserRole
    collapsed?: boolean
    onSelectRole: (role: UserRole) => void
  }

  let {
    tenantId,
    activeRole,
    collapsed = false,
    onSelectRole
  }: Props = $props()

  const tenantAccounts = $derived(getAccountsForTenant(tenantId))
  const currentAccount = $derived(getAccountForTenantRole(tenantId, activeRole))
  const tenantColor = $derived(
    (TENANTS.find(t => t.id === tenantId) ?? DEFAULT_TENANT).accentHex
  )

  function switchAccount(account: DemoAccount) {
    if (account.role === activeRole) {
      return
    }

    onSelectRole(account.role)
    toast.success(`Sesión cambiada a ${account.name}`, {
      description: `Perfil activo: ${account.roleLabel}`
    })
  }

  function handleLogout() {
    logoutSession()
    toast('Sesión cerrada')
    void navigate('/login')
  }
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger
    aria-label="Cuenta activa y cambio de perfil"
    class={[
      'pressable flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-border-subtle bg-elevated/75 p-2 text-left transition-colors duration-200 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
      collapsed ? 'justify-center' : 'justify-between'
    ]}
  >
    <div class="flex min-w-0 items-center gap-2.5">
      <div class="relative shrink-0">
        <span
          class="caption-3 flex size-8 items-center justify-center rounded-full font-semibold text-white ring-1 ring-white/15"
          style="background-color: {tenantColor};"
        >
          {currentAccount.initials}
        </span>
        <span
          class="absolute right-0 bottom-0 size-2.5 rounded-full bg-status-ok ring-2 ring-surface"
          aria-hidden="true"
        ></span>
      </div>

      {#if !collapsed}
        <div class="flex min-w-0 flex-col">
          <span class="body-5 truncate text-fg-primary">
            {currentAccount.name}
          </span>
          <span class="caption-5 truncate text-fg-muted">
            {currentAccount.roleLabel} · {currentAccount.email}
          </span>
        </div>
      {/if}
    </div>

    {#if !collapsed}
      <CaretUpDown size={14} class="shrink-0 text-fg-muted" />
    {/if}
  </DropdownMenu.Trigger>

  <DropdownMenu.Portal>
    <DropdownMenu.Content
      side="top"
      align="start"
      sideOffset={8}
      class="surface-enter z-50 flex w-72 flex-col gap-1 rounded-2xl border border-border-subtle bg-surface p-2 text-fg-primary shadow-2xl focus:outline-none"
    >
      <div class="flex items-center justify-between px-2.5 py-1.5">
        <span class="caption-3 text-fg-muted">Cambiar cuenta operativa</span>
        <Badge variant="neutral" class="py-0.5">Perfiles</Badge>
      </div>

      <DropdownMenu.Group class="flex flex-col gap-0.5">
        {#each tenantAccounts as account (account.role)}
          {@const selected = account.role === activeRole}
          <DropdownMenu.Item
            onSelect={() => switchAccount(account)}
            class={[
              'flex cursor-pointer items-center justify-between gap-2.5 rounded-xl px-2.5 py-2 outline-none transition-colors duration-150',
              selected
                ? 'bg-elevated text-fg-primary'
                : 'text-fg-secondary data-highlighted:bg-hover data-highlighted:text-fg-primary'
            ]}
          >
            <div class="flex min-w-0 items-center gap-2.5">
              <span
                class="caption-3 flex size-7 shrink-0 items-center justify-center rounded-full font-semibold text-white"
                style="background-color: {tenantColor};"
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
            {#if selected}
              <Check size={15} weight="bold" class="shrink-0 text-accent" />
            {/if}
          </DropdownMenu.Item>
        {/each}
      </DropdownMenu.Group>

      <DropdownMenu.Separator class="my-1 h-px bg-border-subtle" />

      <DropdownMenu.Item
        onSelect={() => {
          void navigate('/')
        }}
        class="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-fg-secondary outline-none transition-colors duration-150 data-highlighted:bg-hover data-highlighted:text-fg-primary"
      >
        <House size={15} />
        <span class="body-6">Ir a la portada comercial</span>
      </DropdownMenu.Item>

      <DropdownMenu.Item
        onSelect={handleLogout}
        class="flex cursor-pointer items-center gap-2 rounded-xl px-2.5 py-2 text-status-danger outline-none transition-colors duration-150 data-highlighted:bg-hover"
      >
        <SignOut size={15} />
        <span class="body-6">Cerrar sesión</span>
      </DropdownMenu.Item>
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>
