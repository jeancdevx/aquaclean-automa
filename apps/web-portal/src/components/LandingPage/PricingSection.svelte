<script lang="ts">
  import ArrowRight from 'phosphor-svelte/lib/ArrowRight'
  import Buildings from 'phosphor-svelte/lib/Buildings'
  import Check from 'phosphor-svelte/lib/Check'
  import Sparkle from 'phosphor-svelte/lib/Sparkle'
  import { toast } from 'svelte-sonner'

  import { Badge } from '@/components/ui/badge'
  import { Button } from '@/components/ui/button'
  import { Dialog } from '@/components/ui/dialog'
  import { Switch } from '@/components/ui/switch'

  interface PlanTier {
    id: string
    name: string
    tagline: string
    monthlyPrice: number | null
    annualPrice: number | null
    highlighted?: boolean
    badge?: string
    ctaLabel: string
    ctaAction: 'workspace' | 'demo'
    features: string[]
  }

  const PLANS: PlanTier[] = [
    {
      id: 'local',
      name: 'Local',
      tagline: 'Para lavanderías de un local que quieren ordenar mostrador y entregas.',
      monthlyPrice: 149,
      annualPrice: 119,
      ctaLabel: 'Empezar prueba de 14 días',
      ctaAction: 'workspace',
      features: [
        '1 sucursal y hasta 1,000 pedidos al mes',
        'Caja con tarifas exactas y cero cobros duplicados',
        'Control QR pieza por pieza en las 6 estaciones',
        'Notificaciones automáticas por WhatsApp',
        'Soporte técnico en español por chat'
      ]
    },
    {
      id: 'profesional',
      name: 'Profesional',
      tagline: 'Para lavanderías en crecimiento que suman inspección visual IA y asistente 24/7.',
      monthlyPrice: 329,
      annualPrice: 259,
      highlighted: true,
      badge: 'Más elegido',
      ctaLabel: 'Agendar demo Profesional',
      ctaAction: 'demo',
      features: [
        'Hasta 3 sucursales y 4,500 pedidos al mes',
        'Inspección visual IA de telas delicadas y manchas',
        'Asistente IA para clientes con confirmación en dos pasos',
        'Panel de aprobaciones y gestión de reclamos con foto',
        'Marca propia, logo y color principal por empresa',
        'Aislamiento estricto de datos por empresa'
      ]
    },
    {
      id: 'enterprise',
      name: 'Cadena Enterprise',
      tagline: 'Para franquicias, plantas centrales y cadenas multisede con integración ERP.',
      monthlyPrice: null,
      annualPrice: null,
      ctaLabel: 'Hablar con ventas',
      ctaAction: 'demo',
      features: [
        'Sucursales y pedidos ilimitados',
        'Planta central conectada con tiendas satélite',
        'Políticas de compensación y umbrales por franquicia',
        'Integración con facturación electrónica y ERP',
        'Onboarding presencial y SLA dedicado 99.9%'
      ]
    }
  ]

  let annual = $state(true)
  let demoDialogOpen = $state(false)
  let selectedPlanName = $state('Profesional')
  let contactName = $state('')
  let businessName = $state('')
  let contactEmail = $state('')
  let branchCount = $state('1 a 3 locales')
  let formError = $state('')

  function openDemoFor(planName: string) {
    selectedPlanName = planName
    formError = ''
    demoDialogOpen = true
  }

  function submitDemoRequest(event: SubmitEvent) {
    event.preventDefault()
    formError = ''

    if (!contactName.trim() || !businessName.trim()) {
      formError = 'Ingresa tu nombre y el nombre de tu lavandería.'

      return
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) {
      formError = 'Ingresa un correo electrónico válido para enviarte el acceso.'

      return
    }

    demoDialogOpen = false
    toast.success(`Solicitud recibida para ${businessName.trim()}`, {
      description: `Te enviamos la agenda para el plan ${selectedPlanName} (${branchCount}) a ${contactEmail.trim()}.`
    })
    contactName = ''
    businessName = ''
    contactEmail = ''
  }
</script>

<Dialog
  bind:open={demoDialogOpen}
  title={`Agenda tu demo · Plan ${selectedPlanName}`}
  description="Te mostramos la plataforma funcionando con los precios y procesos reales de tu lavandería en 20 minutos."
>
  <form onsubmit={submitDemoRequest} class="flex flex-col gap-3.5" novalidate>
    <div class="flex flex-col gap-1.5">
      <label for="demo-name" class="title-4 text-fg-primary">Tu nombre</label>
      <input
        id="demo-name"
        type="text"
        placeholder="Ej. Andrea Morales"
        aria-invalid={Boolean(formError && !contactName.trim())}
        bind:value={contactName}
        class="h-11 rounded-xl border border-border-subtle bg-elevated px-3.5 text-base text-fg-primary sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      />
    </div>

    <div class="flex flex-col gap-1.5">
      <label for="demo-business" class="title-4 text-fg-primary">
        Nombre de tu lavandería
      </label>
      <input
        id="demo-business"
        type="text"
        placeholder="Ej. Lavandería El Sol"
        aria-invalid={Boolean(formError && !businessName.trim())}
        bind:value={businessName}
        class="h-11 rounded-xl border border-border-subtle bg-elevated px-3.5 text-base text-fg-primary sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      />
    </div>

    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div class="flex flex-col gap-1.5">
        <label for="demo-email" class="title-4 text-fg-primary">Correo</label>
        <input
          id="demo-email"
          type="email"
          placeholder="hola@tulavanderia.pe"
          aria-invalid={Boolean(formError)}
          bind:value={contactEmail}
          class="h-11 rounded-xl border border-border-subtle bg-elevated px-3.5 text-base text-fg-primary sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        />
      </div>

      <div class="flex flex-col gap-1.5">
        <span id="demo-branch-label" class="title-4 text-fg-primary">
          Cantidad de locales
        </span>
        <div
          role="group"
          aria-labelledby="demo-branch-label"
          class="grid grid-cols-2 gap-2"
        >
          {#each ['1 a 3 locales', '4 o más'] as option (option)}
            <button
              type="button"
              aria-pressed={branchCount === option}
              onclick={() => (branchCount = option)}
              class={[
                'body-6 flex h-11 cursor-pointer items-center justify-center rounded-xl border px-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                branchCount === option
                  ? 'border-accent bg-accent/15 font-medium text-fg-primary'
                  : 'border-border-subtle bg-elevated text-fg-secondary hover:bg-hover'
              ]}
            >
              {option}
            </button>
          {/each}
        </div>
      </div>
    </div>

    {#if formError}
      <p role="alert" class="caption-3 text-status-danger">{formError}</p>
    {/if}

    <div class="flex items-center justify-end gap-2 pt-2">
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onclick={() => (demoDialogOpen = false)}
      >
        Cancelar
      </Button>
      <Button type="submit" variant="primary" size="sm">
        Solicitar acceso demo
        <ArrowRight size={14} weight="bold" />
      </Button>
    </div>
  </form>
</Dialog>

<div class="flex flex-col gap-10">
  <div class="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
    <div class="flex max-w-xl flex-col gap-3">
      <span class="caption-3 font-mono text-accent uppercase">
        Planes transparentes en soles
      </span>
      <h2 class="heading-3 sm:heading-2 text-fg-primary">
        Crece sin cambiar de software.
      </h2>
      <p class="body-3 text-fg-secondary">
        Incluye 14 días de prueba sin tarjeta, migración asistida de tarifas y cancelación libre cuando quieras.
      </p>
    </div>

    <div class="flex items-center gap-3 rounded-full border border-border-subtle bg-surface px-4 py-2.5">
      <span
        class={[
          'title-4 transition-colors',
          !annual ? 'text-fg-primary' : 'text-fg-muted'
        ]}
      >
        Mensual
      </span>
      <Switch
        id="billing-cycle-switch"
        bind:checked={annual}
        ariaLabel="Alternar facturación anual con 20% de descuento"
      />
      <span
        class={[
          'title-4 flex items-center gap-2 transition-colors',
          annual ? 'text-fg-primary' : 'text-fg-muted'
        ]}
      >
        Anual
        <Badge variant="ok">Ahorra 20%</Badge>
      </span>
    </div>
  </div>

  <div class="grid grid-cols-1 gap-6 lg:grid-cols-3">
    {#each PLANS as plan (plan.id)}
      {@const displayPrice = annual ? plan.annualPrice : plan.monthlyPrice}
      <article
        class={[
          'relative flex flex-col justify-between gap-6 rounded-3xl border bg-surface p-6 sm:p-8',
          plan.highlighted
            ? 'border-accent shadow-2xl ring-1 ring-accent/25'
            : 'border-border-subtle'
        ]}
      >
        <div class="flex flex-col gap-5">
          <div class="flex items-center justify-between gap-2">
            <h3 class="heading-6 text-fg-primary">{plan.name}</h3>
            {#if plan.badge}
              <Badge variant="agent">
                <Sparkle size={12} weight="fill" />
                {plan.badge}
              </Badge>
            {:else if plan.monthlyPrice === null}
              <Buildings size={18} class="text-fg-muted" />
            {/if}
          </div>

          <p class="body-6 text-fg-secondary">{plan.tagline}</p>

          <div class="flex items-baseline gap-1.5 border-y border-border-subtle py-5">
            {#if displayPrice !== null}
              <span class="title-3 font-mono text-fg-muted">S/</span>
              <span class="heading-2 font-mono tabular-nums text-fg-primary">
                {displayPrice}
              </span>
              <span class="caption-5 text-fg-muted">
                / mes {annual ? 'facturado anual' : ''}
              </span>
            {:else}
              <span class="heading-4 text-fg-primary">A medida</span>
              <span class="caption-5 text-fg-muted">según sucursales</span>
            {/if}
          </div>

          <ul class="flex flex-col gap-3">
            {#each plan.features as feat (feat)}
              <li class="body-6 flex items-start gap-2.5 text-fg-secondary">
                <Check
                  size={16}
                  weight="bold"
                  class="mt-0.5 shrink-0 text-accent"
                />
                <span>{feat}</span>
              </li>
            {/each}
          </ul>
        </div>

        <div class="flex flex-col gap-2.5 pt-2">
          {#if plan.ctaAction === 'workspace'}
            <a
              href="/login"
              class="pressable button-md inline-flex w-full items-center justify-center gap-2 rounded-full border border-border-subtle bg-elevated px-4 py-2.5 text-fg-primary hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              {plan.ctaLabel}
              <ArrowRight size={15} weight="bold" />
            </a>
          {:else}
            <Button
              variant={plan.highlighted ? 'primary' : 'secondary'}
              size="md"
              class="w-full rounded-full"
              onclick={() => openDemoFor(plan.name)}
            >
              {plan.ctaLabel}
              <ArrowRight size={15} weight="bold" />
            </Button>
          {/if}
          <a
            href="/login"
            class="caption-5 rounded-md py-0.5 text-center text-fg-muted transition-colors hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            o inicia sesión en la demo interactiva
          </a>
        </div>
      </article>
    {/each}
  </div>
</div>
