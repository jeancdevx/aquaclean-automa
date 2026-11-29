<script lang="ts">
  import { DropdownMenu } from 'bits-ui'
  import CaretUpDown from 'phosphor-svelte/lib/CaretUpDown'
  import Check from 'phosphor-svelte/lib/Check'
  import Moon from 'phosphor-svelte/lib/Moon'
  import ShieldCheck from 'phosphor-svelte/lib/ShieldCheck'
  import Sun from 'phosphor-svelte/lib/Sun'
  import { toast } from 'svelte-sonner'

  import { Badge } from '@/components/ui/badge'

  import { TENANTS, type TenantProfile } from '@/constants/tenants'

  interface Props {
    currentTenant: TenantProfile
    collapsed?: boolean
    theme: 'dark' | 'light'
    onSelectTenant: (tenant: TenantProfile) => void
    onToggleTheme: () => void
  }

  let {
    currentTenant,
    collapsed = false,
    theme,
    onSelectTenant,
    onToggleTheme
  }: Props = $props()

  function choose(tenant: TenantProfile) {
    if (tenant.id === currentTenant.id) {
      return
    }

    onSelectTenant(tenant)
    toast.success(`Espacio cambiado a ${tenant.nombre}`, {
      description: `${tenant.sucursal} · Datos aislados activamente`
    })
  }
</script>

<DropdownMenu.Root>
  <DropdownMenu.Trigger
    aria-label="Cambiar de lavandería activa"
    class={[
      'pressable flex w-full cursor-pointer items-center gap-2.5 rounded-xl border border-border-subtle bg-elevated/80 p-2 text-left transition-colors duration-200 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
      collapsed ? 'justify-center' : 'justify-between'
    ]}
  >
    <div class="flex min-w-0 items-center gap-2.5">
      <span
        class="caption-3 flex size-8 shrink-0 items-center justify-center rounded-lg font-mono text-white"
        style="background-color: {currentTenant.accentOklch};"
      >
        {currentTenant.sigla}
      </span>
      {#if !collapsed}
        <div class="flex min-w-0 flex-col">
          <span class="title-4 truncate text-fg-primary">
            {currentTenant.nombre}
          </span>
          <span class="caption-5 truncate text-fg-muted">
            {currentTenant.sucursal}
          </span>
        </div>
      {/if}
    </div>
    {#if !collapsed}
      <CaretUpDown size={15} class="shrink-0 text-fg-muted" />
    {/if}
  </DropdownMenu.Trigger>

  <DropdownMenu.Portal>
    <DropdownMenu.Content
      sideOffset={8}
      align="start"
      class="surface-enter z-50 flex w-68 flex-col gap-1 rounded-2xl border border-border-subtle bg-surface p-2 text-fg-primary shadow-2xl focus:outline-none"
    >
      <div class="flex items-center justify-between px-2.5 py-1.5">
        <span class="caption-3 text-fg-muted">Lavanderías conectadas</span>
        <Badge variant="ok" class="py-0.5">
          <ShieldCheck size={11} weight="fill" />
          Aislado
        </Badge>
      </div>

      <DropdownMenu.Group class="flex flex-col gap-0.5">
        {#each TENANTS as tenant (tenant.id)}
          {@const active = tenant.id === currentTenant.id}
          <DropdownMenu.Item
            onSelect={() => choose(tenant)}
            class={[
              'flex cursor-pointer items-center justify-between gap-2 rounded-xl px-2.5 py-2 outline-none transition-colors duration-150',
              active
                ? 'bg-elevated text-fg-primary'
                : 'text-fg-secondary data-highlighted:bg-hover data-highlighted:text-fg-primary'
            ]}
          >
            <div class="flex min-w-0 items-center gap-2.5">
              <span
                class="caption-3 flex size-7 shrink-0 items-center justify-center rounded-md font-mono text-white"
                style="background-color: {tenant.accentOklch};"
              >
                {tenant.sigla}
              </span>
              <div class="flex min-w-0 flex-col">
                <span class="body-5 truncate text-fg-primary">
                  {tenant.nombre}
                </span>
                <span class="caption-5 truncate text-fg-muted">
                  {tenant.sucursal} · {tenant.plan}
                </span>
              </div>
            </div>
            {#if active}
              <Check size={15} weight="bold" class="shrink-0 text-accent" />
            {/if}
          </DropdownMenu.Item>
        {/each}
      </DropdownMenu.Group>

      <DropdownMenu.Separator class="my-1 h-px bg-border-subtle" />

      <DropdownMenu.Item
        onSelect={onToggleTheme}
        class="flex cursor-pointer items-center justify-between rounded-xl px-2.5 py-2 text-fg-secondary outline-none transition-colors duration-150 data-highlighted:bg-hover data-highlighted:text-fg-primary"
      >
        <span class="body-6 flex items-center gap-2">
          {#if theme === 'dark'}
            <Sun size={15} weight="regular" />
            Cambiar a modo claro lino
          {:else}
            <Moon size={15} weight="regular" />
            Cambiar a modo oscuro
          {/if}
        </span>
      </DropdownMenu.Item>
    </DropdownMenu.Content>
  </DropdownMenu.Portal>
</DropdownMenu.Root>
