<script lang="ts">
  import { Tabs } from 'bits-ui'
  import Camera from 'phosphor-svelte/lib/Camera'
  import ChatCircleDots from 'phosphor-svelte/lib/ChatCircleDots'
  import CheckCircle from 'phosphor-svelte/lib/CheckCircle'
  import Clock from 'phosphor-svelte/lib/Clock'
  import QrCode from 'phosphor-svelte/lib/QrCode'
  import ShieldCheck from 'phosphor-svelte/lib/ShieldCheck'
  import Sparkle from 'phosphor-svelte/lib/Sparkle'

  import { Badge } from '@/components/ui/badge'

  import { TENANTS } from '@/constants/tenants'

  let activeTab = $state('chat')
  let activeTenantIndex = $state(0)

  const tenant = $derived(TENANTS[activeTenantIndex] ?? TENANTS[0])

  const PLANT_PIECES = [
    { code: 'P01', name: 'Camisa de lino marfil', station: 'Anaquel', done: true },
    { code: 'P02', name: 'Saco de lana azul marino', station: 'Anaquel', done: true },
    { code: 'P03', name: 'Blusa de seda cuello V', station: 'Planchado', done: true },
    { code: 'P04', name: 'Pantalón de vestir gris', station: 'Control calidad', done: false }
  ]
</script>

<div
  class="overflow-hidden rounded-2xl border border-border-subtle bg-surface shadow-2xl"
  style="--preview-accent: {tenant.accentOklch};"
>
  <div
    class="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle bg-elevated/80 px-4 py-3"
  >
    <div class="flex items-center gap-3">
      <div class="flex items-center gap-1.5" aria-hidden="true">
        <span class="size-2.5 rounded-full bg-fg-muted/40"></span>
        <span class="size-2.5 rounded-full bg-fg-muted/40"></span>
        <span class="size-2.5 rounded-full bg-fg-muted/40"></span>
      </div>
      <span class="caption-5 hidden font-mono text-fg-muted sm:inline">
        app.aquaclean.pe / {tenant.sucursal.toLowerCase().replaceAll(' ', '-')}
      </span>
    </div>

    <div
      role="group"
      aria-label="Cambiar empresa de demostración"
      class="flex items-center gap-1 rounded-lg border border-border-subtle bg-canvas p-0.5"
    >
      {#each TENANTS as item, idx (item.id)}
        <button
          type="button"
          onclick={() => (activeTenantIndex = idx)}
          class={[
            'caption-3 flex cursor-pointer items-center gap-1.5 rounded-md px-2 py-1 transition-colors duration-150',
            activeTenantIndex === idx
              ? 'bg-elevated text-fg-primary'
              : 'text-fg-muted hover:text-fg-secondary'
          ]}
        >
          <span
            class="size-2 rounded-full"
            style="background-color: {item.accentOklch};"
          ></span>
          <span class="hidden sm:inline">{item.nombre}</span>
          <span class="sm:hidden">{item.sigla}</span>
        </button>
      {/each}
    </div>
  </div>

  <Tabs.Root bind:value={activeTab} class="flex flex-col">
    <div class="flex items-center justify-between border-b border-border-subtle px-4 py-2.5">
      <Tabs.List class="flex flex-wrap items-center gap-1">
        <Tabs.Trigger
          value="chat"
          class="caption-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-fg-secondary transition-colors duration-150 hover:text-fg-primary data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
        >
          <ChatCircleDots size={14} weight="regular" />
          Asistente IA
        </Tabs.Trigger>
        <Tabs.Trigger
          value="triage"
          class="caption-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-fg-secondary transition-colors duration-150 hover:text-fg-primary data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
        >
          <Camera size={14} weight="regular" />
          Inspección visual
        </Tabs.Trigger>
        <Tabs.Trigger
          value="plant"
          class="caption-3 inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-3 py-1.5 text-fg-secondary transition-colors duration-150 hover:text-fg-primary data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
        >
          <QrCode size={14} weight="regular" />
          Planta QR
        </Tabs.Trigger>
      </Tabs.List>

      <Badge variant="ok" class="hidden sm:inline-flex">
        <ShieldCheck size={12} weight="fill" />
        Datos aislados
      </Badge>
    </div>

    <div class="grid grid-cols-1 lg:grid-cols-12">
      <div
        class="hidden flex-col justify-between border-r border-border-subtle bg-canvas/50 p-4 lg:col-span-3 lg:flex"
      >
        <div class="flex flex-col gap-4">
          <div class="flex items-center gap-2.5 rounded-xl border border-border-subtle bg-elevated p-2.5">
            <span
              class="caption-3 flex size-7 shrink-0 items-center justify-center rounded-md font-mono text-white"
              style="background-color: var(--preview-accent);"
            >
              {tenant.sigla}
            </span>
            <div class="flex min-w-0 flex-col">
              <span class="caption-3 truncate text-fg-primary">{tenant.nombre}</span>
              <span class="caption-5 truncate text-fg-muted">{tenant.sucursal}</span>
            </div>
          </div>

          <div class="flex flex-col gap-1">
            <span class="caption-5 px-2 pb-1 text-fg-muted">Operación</span>
            <div class="caption-3 rounded-lg bg-elevated px-2.5 py-2 text-fg-primary">
              Asistente IA
            </div>
            <div class="caption-5 px-2.5 py-1.5 text-fg-secondary">
              Recepción y caja
            </div>
            <div class="caption-5 px-2.5 py-1.5 text-fg-secondary">
              Control en planta
            </div>
            <div class="caption-5 flex items-center justify-between px-2.5 py-1.5 text-fg-secondary">
              <span>Aprobaciones</span>
              <span class="caption-5 rounded bg-status-warn/20 px-1.5 font-mono text-status-warn">
                2
              </span>
            </div>
          </div>
        </div>

        <div class="rounded-xl border border-border-subtle bg-surface p-2.5">
          <span class="caption-5 block text-fg-muted">Entregas hoy</span>
          <span class="title-2 font-mono tabular-nums text-fg-primary">
            28 / 31
          </span>
        </div>
      </div>

      <div class="p-4 sm:p-6 lg:col-span-9">
        <Tabs.Content value="chat" class="surface-enter flex flex-col gap-4">
          <div class="flex justify-end">
            <div class="max-w-md rounded-2xl border border-border-subtle bg-elevated px-4 py-2.5">
              <p class="body-6 text-fg-primary">
                Hola, ¿ya está listo mi pedido ORD-26-0936? Quisiera cambiar el recojo para mañana a las 11:00.
              </p>
            </div>
          </div>

          <div class="flex flex-col gap-3 rounded-2xl border border-border-subtle bg-canvas/60 p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="caption-3 flex items-center gap-1.5 text-fg-secondary">
                <Sparkle size={13} weight="fill" style="color: var(--preview-accent);" />
                Asistente de {tenant.nombre} · 0.6 s
              </span>
              <span class="caption-5 font-mono text-fg-muted">
                Consulta verificada en vivo
              </span>
            </div>

            <p class="body-6 text-fg-primary">
              Tu pedido <span class="font-mono">ORD-26-0936</span> ya pasó control de calidad y está listo en anaquel (saldo pendiente: <span class="font-mono">S/ 24.50</span>). Preparé la reprogramación para mañana 11:00; confirma para aplicarla.
            </p>

            <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-status-warn/30 bg-elevated p-3">
              <div class="flex flex-col">
                <span class="caption-3 text-fg-primary">
                  Reprogramar entrega · Mañana 11:00
                </span>
                <span class="caption-5 text-fg-muted">
                  Requiere tu confirmación antes de modificar la agenda
                </span>
              </div>
              <div class="flex items-center gap-2">
                <span class="caption-3 rounded-lg border border-border-subtle bg-surface px-2.5 py-1.5 text-fg-secondary">
                  Cancelar
                </span>
                <span
                  class="caption-3 rounded-lg px-2.5 py-1.5 text-white"
                  style="background-color: var(--preview-accent);"
                >
                  Confirmar cambio
                </span>
              </div>
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="triage" class="surface-enter grid grid-cols-1 gap-4 sm:grid-cols-12">
          <div class="relative overflow-hidden rounded-xl border border-border-subtle sm:col-span-6">
            <img
              src="/brand/editorial/triage-macro-linen.webp"
              alt="Cuello de camisa de seda y lino con etiqueta textil analizada"
              width="1200"
              height="900"
              class="h-full min-h-48 w-full object-cover"
            />
            <span
              class="caption-3 absolute bottom-2.5 left-2.5 rounded-lg border border-white/20 bg-black/75 px-2.5 py-1 text-white backdrop-blur-sm"
            >
              Etiqueta detectada · Lavado en frío
            </span>
          </div>

          <div class="flex flex-col justify-between gap-3 rounded-xl border border-border-subtle bg-canvas/70 p-4 sm:col-span-6">
            <div class="flex flex-col gap-2">
              <div class="flex items-center justify-between gap-2">
                <span class="title-4 text-fg-primary">Blusa de seda y lino</span>
                <Badge variant="warn">Riesgo medio</Badge>
              </div>
              <p class="caption-5 text-fg-secondary">
                Tejido delicado con mancha orgánica leve en cuello. Aplicar pretratamiento neutro en frío y solicitar conformidad digital antes de ingresar a planta.
              </p>
            </div>

            <div class="flex flex-col gap-2 border-t border-border-subtle pt-3">
              <div class="flex items-center justify-between">
                <span class="caption-5 text-fg-muted">Confianza del análisis</span>
                <span class="caption-3 font-mono text-fg-primary">84%</span>
              </div>
              <div class="flex items-center justify-between">
                <span class="caption-5 text-fg-muted">Descargo digital</span>
                <Badge variant="warn">Obligatorio</Badge>
              </div>
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="plant" class="surface-enter flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div class="flex flex-col">
              <span class="title-4 font-mono text-fg-primary">ORD-26-0936</span>
              <span class="caption-5 text-fg-muted">
                Verificación pieza por pieza antes de liberar entrega
              </span>
            </div>
            <Badge variant="agent" class="font-mono">3 / 4 prendas listas</Badge>
          </div>

          <div class="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {#each PLANT_PIECES as piece (piece.code)}
              <div
                class="flex items-center justify-between rounded-xl border border-border-subtle bg-canvas/70 px-3 py-2.5"
              >
                <div class="flex items-center gap-2">
                  {#if piece.done}
                    <CheckCircle size={15} weight="fill" class="text-status-ok" />
                  {:else}
                    <Clock size={15} weight="regular" class="text-status-warn" />
                  {/if}
                  <div class="flex flex-col">
                    <span class="caption-3 text-fg-primary">{piece.name}</span>
                    <span class="caption-5 font-mono text-fg-muted">{piece.code}</span>
                  </div>
                </div>
                <Badge variant={piece.done ? 'ok' : 'warn'}>{piece.station}</Badge>
              </div>
            {/each}
          </div>
        </Tabs.Content>
      </div>
    </div>
  </Tabs.Root>
</div>
