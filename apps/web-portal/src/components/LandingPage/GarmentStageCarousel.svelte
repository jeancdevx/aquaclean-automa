<script lang="ts">
  import { Tabs } from 'bits-ui'
  import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft'
  import ArrowRight from 'phosphor-svelte/lib/ArrowRight'
  import CheckCircle from 'phosphor-svelte/lib/CheckCircle'

  interface StageItem {
    id: string
    eyebrow: string
    title: string
    subtitle: string
    thumbLine1: string
    thumbLine2: string
    image: string
    alt: string
    accent: string
    arcTilt: number
    badgeValue: string
    badgeLabel: string
    operatorName: string
    operatorRole: string
    operatorInitials: string
    operatorBg: string
    summary: string
    metrics: Array<{ label: string; value: string }>
    highlights: string[]
    href: string
    ctaLabel: string
  }

  const STAGES: StageItem[] = [
    {
      id: 'recepcion',
      eyebrow: '#1 · Recepción inteligente',
      title: 'Triaje visual',
      subtitle: 'en mostrador',
      thumbLine1: 'Triaje visual',
      thumbLine2: 'Mostrador POS',
      image: '/brand/stage/stage-recepcion.webp',
      alt: 'Inspección macro de tejido de lino delicado en mesa de recepción',
      accent: '#2362D9',
      arcTilt: -10,
      badgeValue: '< 2 s',
      badgeLabel: 'por prenda',
      operatorName: 'Sofía Roldán',
      operatorRole: 'Jefa de mostrador · El Sol',
      operatorInitials: 'SR',
      operatorBg: '#2362D9',
      summary:
        'Sube varias prendas a la vez al recibirlas, detecta automáticamente el servicio, identifica seda o manchas y solicita conformidad digital antes de emitir el ticket.',
      metrics: [
        { label: 'Tiempo en caja', value: '42 s' },
        { label: 'Errores de tarifa', value: '0%' },
        { label: 'Cobros dobles', value: '0' }
      ],
      highlights: [
        'Clasificación automática de lotes de 1 a N prendas',
        'Cálculo exacto por peso, unidad y recargo exprés',
        'Protección automática contra cobros duplicados'
      ],
      href: '/pos',
      ctaLabel: 'Probar recepción POS'
    },
    {
      id: 'planta',
      eyebrow: '#2 · Trazabilidad pieza por pieza',
      title: 'Control QR',
      subtitle: 'en planta',
      thumbLine1: 'Control QR',
      thumbLine2: 'Seis estaciones',
      image: '/brand/stage/stage-planta.webp',
      alt: 'Camisa recién planchada con etiqueta QR de control en planta',
      accent: '#047857',
      arcTilt: 14,
      badgeValue: '-83%',
      badgeLabel: 'extravíos',
      operatorName: 'Carlos Vera',
      operatorRole: 'Supervisor de planta · Express Norte',
      operatorInitials: 'CV',
      operatorBg: '#047857',
      summary:
        'Cada prenda avanza por recepción, pretratamiento, lavado, planchado, calidad y anaquel con límite estricto de piezas y alerta automática al cliente.',
      metrics: [
        { label: 'A tiempo', value: '98.4%' },
        { label: 'Faltantes', value: '0.2%' },
        { label: 'Estaciones', value: '6' }
      ],
      highlights: [
        'Bloqueo automático contra escaneos duplicados',
        'Avance en un toque entre las 6 estaciones de planta',
        'Estado sincronizado al instante con el Asistente IA'
      ],
      href: '/planta',
      ctaLabel: 'Abrir control en planta'
    },
    {
      id: 'asistente',
      eyebrow: '#3 · Atención 24/7 sin llamadas',
      title: 'Asistente',
      subtitle: 'para clientes',
      thumbLine1: 'Asistente IA',
      thumbLine2: 'Consultas y fotos',
      image: '/brand/stage/stage-chat.webp',
      alt: 'Prendas empaquetadas listas para entrega y seguimiento en línea',
      accent: '#6D28D9',
      arcTilt: -22,
      badgeValue: '24/7',
      badgeLabel: 'respuesta',
      operatorName: 'Valeria León',
      operatorRole: 'Operaciones · Atelier Lino',
      operatorInitials: 'VL',
      operatorBg: '#6D28D9',
      summary:
        'Responde el estado exacto de cada pedido, evalúa fotos de manchas antes de la visita y aplica reprogramaciones de recojo solo tras confirmación en dos pasos.',
      metrics: [
        { label: 'Resueltas', value: '74%' },
        { label: 'Respuesta', value: '1.4 s' },
        { label: 'Privacidad', value: '100%' }
      ],
      highlights: [
        'Consulta en vivo únicamente pedidos autorizados',
        'Confirmación en dos pasos antes de mover entregas',
        'Escalamiento limpio cuando el cliente pide ayuda humana'
      ],
      href: '/chat',
      ctaLabel: 'Probar asistente en vivo'
    },
    {
      id: 'gerencia',
      eyebrow: '#4 · Gobierno multisede',
      title: 'Aprobaciones',
      subtitle: 'y gerencia',
      thumbLine1: 'Aprobaciones',
      thumbLine2: 'Control gerencial',
      image: '/brand/stage/stage-multilocal.webp',
      alt: 'Toallas blancas y ropa de cama perfectamente dobladas en mostrador',
      accent: '#B45309',
      arcTilt: 26,
      badgeValue: '100%',
      badgeLabel: 'control humano',
      operatorName: 'Martín Quispe',
      operatorRole: 'Gerente general · Lavandería El Sol',
      operatorInitials: 'MQ',
      operatorBg: '#B45309',
      summary:
        'Ningún reembolso ni descuento sale sin tu visto bueno. Revisa reclamos documentados automáticamente con foto de ingreso, último escaneo QR y tope de política.',
      metrics: [
        { label: 'Respaldo', value: '100%' },
        { label: 'Ahorro/mes', value: 'S/ 2.4k' },
        { label: 'Sucursales', value: 'Sin límite' }
      ],
      highlights: [
        'Expediente automático con foto previa y rastro QR',
        'Pausa obligatoria antes de aprobar compensaciones',
        'Reintento seguro de pedidos con fallas de red'
      ],
      href: '/admin',
      ctaLabel: 'Ver panel gerencial'
    }
  ]

  let activeIndex = $state(0)
  let direction = $state<1 | -1>(1)
  let cardTab = $state('summary')
  let dragStart = $state<{ x: number; y: number } | null>(null)

  const current = $derived(STAGES[activeIndex])

  function goTo(nextIndex: number) {
    const wrapped = (nextIndex + STAGES.length) % STAGES.length

    if (wrapped === activeIndex) {
      return
    }

    direction = nextIndex > activeIndex ? 1 : -1
    activeIndex = wrapped
  }

  function step(delta: 1 | -1) {
    direction = delta
    activeIndex = (activeIndex + delta + STAGES.length) % STAGES.length
  }

  function handleKeydown(event: KeyboardEvent) {
    const target = event.target as HTMLElement | null

    if (target?.closest('[role="tablist"], [role="tab"], input, textarea')) {
      return
    }

    if (event.key === 'ArrowRight') {
      event.preventDefault()
      step(1)
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault()
      step(-1)
    }
  }

  function handlePointerDown(event: PointerEvent) {
    const target = event.target as HTMLElement | null

    if (target?.closest('a, button, input, [role="tab"]')) {
      dragStart = null

      return
    }

    dragStart = { x: event.clientX, y: event.clientY }
  }

  function handlePointerUp(event: PointerEvent) {
    if (!dragStart) {
      return
    }

    const dx = event.clientX - dragStart.x
    const dy = event.clientY - dragStart.y

    dragStart = null

    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      step(dx < 0 ? 1 : -1)
    }
  }

  function handlePointerCancel() {
    dragStart = null
  }
</script>

<div
  role="region"
  aria-roledescription="carrusel"
  aria-label="Recorrido interactivo por módulos de AquaClean"
  tabindex="0"
  onkeydown={handleKeydown}
  onpointerdown={handlePointerDown}
  onpointerup={handlePointerUp}
  onpointercancel={handlePointerCancel}
  class="relative flex flex-col gap-8 overflow-hidden rounded-3xl border border-border-subtle bg-surface p-5 touch-pan-y sm:p-10 lg:p-12 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
>
  <span class="sr-only" aria-live="polite">
    Módulo {activeIndex + 1} de {STAGES.length}: {current.title} {current.subtitle}
  </span>

  <svg
    aria-hidden="true"
    viewBox="0 0 900 620"
    class="orbital-svg pointer-events-none absolute -top-24 -left-24 h-[520px] w-[520px] opacity-25 transition-transform duration-700 motion-reduce:transition-none sm:h-[680px] sm:w-[680px]"
    style="transition-timing-function: var(--ease-editorial); transform: rotate({current.arcTilt}deg);"
  >
    <circle
      cx="360"
      cy="320"
      r="250"
      fill="none"
      stroke={current.accent}
      stroke-width="1.5"
      stroke-dasharray="8 10"
    />
    <path
      d="M 140 170 A 260 260 0 0 1 580 185"
      fill="none"
      stroke={current.accent}
      stroke-width="28"
      stroke-linecap="round"
      opacity="0.22"
    />
    <circle cx="580" cy="185" r="7" fill={current.accent} />
  </svg>

  <div class="relative z-10 grid grid-cols-1 items-center gap-8 lg:grid-cols-12 lg:gap-10">
    <div class="hidden flex-col items-center gap-1 lg:col-span-1 lg:flex">
      {#each STAGES as stage, idx (stage.id)}
        {@const active = idx === activeIndex}
        <button
          type="button"
          onclick={() => goTo(idx)}
          aria-label={`Ir a ${stage.title} ${stage.subtitle}`}
          aria-current={active ? 'true' : undefined}
          class="flex size-7 cursor-pointer items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span
            class="block h-5 w-1.5 origin-center rounded-full transition-transform duration-300 motion-reduce:transition-none"
            style="
              transition-timing-function: var(--ease-editorial);
              transform: scaleY({active ? 1.4 : 0.4});
              background-color: {active ? current.accent : 'var(--border-strong)'};
            "
          ></span>
        </button>
      {/each}
    </div>

    <div class="flex flex-col items-center gap-4 lg:col-span-5">
      <div class="relative flex w-full items-center justify-center gap-2 sm:gap-4">
        <button
          type="button"
          onclick={() => step(-1)}
          aria-label="Módulo anterior"
          class="pressable flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-elevated text-fg-primary hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:size-10"
        >
          <ArrowLeft size={16} />
        </button>

        <div class="relative flex size-48 shrink-0 items-center justify-center sm:size-72">
          <div
            class="relative size-44 rounded-full border border-border-subtle bg-canvas p-2 shadow-xl sm:size-68 sm:p-2.5"
          >
            {#key current.id}
              <div
                class="orbit-medallion h-full w-full overflow-hidden rounded-full"
                style="--orbit-dir: {direction};"
              >
                <img
                  src={current.image}
                  alt={current.alt}
                  width="640"
                  height="640"
                  loading="lazy"
                  class="h-full w-full object-cover"
                />
              </div>
            {/key}
          </div>

          <div
            class="apple-glass absolute right-0 bottom-1 flex flex-col items-end rounded-xl border border-border-subtle px-3 py-1.5 sm:bottom-3 sm:px-3.5 sm:py-2"
          >
            <span
              class="title-2 font-mono font-semibold tabular-nums sm:heading-5"
              style="color: {current.accent};"
            >
              {current.badgeValue}
            </span>
            <span class="caption-5 text-fg-secondary">{current.badgeLabel}</span>
          </div>
        </div>

        <button
          type="button"
          onclick={() => step(1)}
          aria-label="Siguiente módulo"
          class="pressable flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-elevated text-fg-primary hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:size-10"
        >
          <ArrowRight size={16} />
        </button>
      </div>
    </div>

    <div class="flex min-w-0 flex-col gap-5 lg:col-span-6">
      {#key current.id}
        <div class="stage-copy flex flex-col gap-2">
          <span
            class="caption-3 font-mono tracking-wide uppercase"
            style="color: {current.accent};"
          >
            {current.eyebrow}
          </span>
          <h3 class="heading-3 sm:heading-2 text-fg-primary">
            <span class="block font-normal text-fg-secondary">
              {current.title}
            </span>
            <span class="block font-semibold text-fg-primary">
              {current.subtitle}
            </span>
          </h3>
        </div>
      {/key}

      <Tabs.Root
        bind:value={cardTab}
        class="apple-glass flex flex-col gap-4 rounded-2xl border border-border-subtle p-4 sm:p-5"
      >
        <div class="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
          <div class="flex min-w-0 items-center gap-3">
            <span
              class="caption-3 flex size-10 shrink-0 items-center justify-center rounded-full text-white"
              style="background-color: {current.operatorBg};"
              aria-hidden="true"
            >
              {current.operatorInitials}
            </span>
            <div class="flex min-w-0 flex-col">
              <span class="title-4 truncate text-fg-primary">
                {current.operatorName}
              </span>
              <span class="caption-5 truncate text-fg-muted">
                {current.operatorRole}
              </span>
            </div>
          </div>

          <Tabs.List
            class="inline-flex rounded-full border border-border-subtle bg-canvas p-0.5"
          >
            <Tabs.Trigger
              value="summary"
              class="caption-3 cursor-pointer rounded-full px-3 py-1.5 text-fg-muted transition-colors duration-150 hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
            >
              Resumen
            </Tabs.Trigger>
            <Tabs.Trigger
              value="metrics"
              class="caption-3 cursor-pointer rounded-full px-3 py-1.5 text-fg-muted transition-colors duration-150 hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
            >
              Resultados
            </Tabs.Trigger>
          </Tabs.List>
        </div>

        <Tabs.Content value="summary" class="flex flex-col gap-4 focus:outline-none">
          <p class="body-6 text-fg-secondary">{current.summary}</p>

          <ul class="flex flex-col gap-2">
            {#each current.highlights as point (point)}
              <li class="body-6 flex items-start gap-2 text-fg-primary">
                <CheckCircle
                  size={16}
                  weight="fill"
                  class="mt-0.5 shrink-0 text-status-ok"
                />
                <span>{point}</span>
              </li>
            {/each}
          </ul>
        </Tabs.Content>

        <Tabs.Content value="metrics" class="flex flex-col gap-3 focus:outline-none">
          <div class="grid grid-cols-1 gap-3 py-1 sm:grid-cols-3">
            {#each current.metrics as item (item.label)}
              <div class="min-w-0 rounded-xl border border-border-subtle bg-canvas/80 p-3">
                <span class="title-2 sm:heading-5 block truncate font-mono font-semibold tabular-nums text-fg-primary">
                  {item.value}
                </span>
                <span class="caption-5 text-fg-muted">{item.label}</span>
              </div>
            {/each}
          </div>
          <p class="caption-5 text-fg-muted">
            Métricas verificadas en operación piloto comercial con control QR por estación y registro sin duplicados.
          </p>
        </Tabs.Content>

        <div class="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
          <span class="caption-5 text-fg-muted">
            Usa las flechas o elige una estación abajo
          </span>
          <a
            href={current.href}
            class="pressable button-sm inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-white hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            style="background-color: {current.accent};"
          >
            {current.ctaLabel}
            <ArrowRight size={14} weight="bold" />
          </a>
        </div>
      </Tabs.Root>
    </div>
  </div>

  <div
    class="relative z-10 grid grid-cols-1 gap-2.5 border-t border-border-subtle pt-6 sm:grid-cols-2 lg:grid-cols-4"
  >
    {#each STAGES as stage, idx (stage.id)}
      {@const selected = idx === activeIndex}
      <button
        type="button"
        onclick={() => goTo(idx)}
        aria-pressed={selected}
        class={[
          'flex min-w-0 cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
          selected
            ? 'bg-elevated text-fg-primary shadow-sm'
            : 'border-border-subtle bg-canvas/70 text-fg-secondary hover:bg-hover hover:text-fg-primary'
        ]}
        style={selected ? `border-color: ${stage.accent};` : undefined}
      >
        <img
          src={stage.image}
          alt=""
          width="40"
          height="40"
          loading="lazy"
          class="size-10 shrink-0 rounded-full border border-border-subtle object-cover"
        />
        <div class="flex min-w-0 flex-1 flex-col">
          <span class="title-4 truncate text-fg-primary">
            {stage.thumbLine1}
          </span>
          <span class="caption-5 truncate text-fg-muted">
            {stage.thumbLine2}
          </span>
        </div>
      </button>
    {/each}
  </div>
</div>

<style>
  @keyframes orbitEnter {
    0% {
      opacity: 0;
      transform: translate3d(calc(var(--orbit-dir, 1) * 34px), -22px, 0)
        rotate(calc(var(--orbit-dir, 1) * 18deg)) scale(0.92);
    }
    100% {
      opacity: 1;
      transform: translate3d(0, 0, 0) rotate(0deg) scale(1);
    }
  }

  @keyframes copyReveal {
    0% {
      opacity: 0;
      transform: translateY(10px);
    }
    100% {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .orbit-medallion {
    animation: orbitEnter 520ms var(--ease-editorial) both;
  }

  .stage-copy {
    animation: copyReveal 380ms var(--ease-editorial) both;
  }

  @media (prefers-reduced-motion: reduce) {
    .orbit-medallion,
    .stage-copy {
      animation: none;
    }

    .orbital-svg {
      transition: none;
    }
  }
</style>
