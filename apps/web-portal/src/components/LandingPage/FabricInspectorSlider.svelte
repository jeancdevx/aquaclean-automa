<script lang="ts">
  import ArrowsLeftRight from 'phosphor-svelte/lib/ArrowsLeftRight'
  import ShieldCheck from 'phosphor-svelte/lib/ShieldCheck'
  import Sparkle from 'phosphor-svelte/lib/Sparkle'

  let positionPct = $state(52)
  let dragging = $state(false)
  let frameEl = $state<HTMLDivElement | null>(null)
  let rafId = 0

  function updateFromClientX(clientX: number) {
    if (!frameEl) {
      return
    }

    const rect = frameEl.getBoundingClientRect()
    const raw = ((clientX - rect.left) / rect.width) * 100
    const clamped = Math.min(92, Math.max(8, Math.round(raw)))

    if (rafId) {
      window.cancelAnimationFrame(rafId)
    }

    rafId = window.requestAnimationFrame(() => {
      positionPct = clamped
      rafId = 0
    })
  }

  function handlePointerDown(event: PointerEvent) {
    dragging = true
    ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
    updateFromClientX(event.clientX)
  }

  function handlePointerMove(event: PointerEvent) {
    if (!dragging) {
      return
    }

    updateFromClientX(event.clientX)
  }

  function handlePointerUp() {
    dragging = false
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
      event.preventDefault()
      positionPct = Math.max(8, positionPct - 5)
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
      event.preventDefault()
      positionPct = Math.min(92, positionPct + 5)
    } else if (event.key === 'PageDown') {
      event.preventDefault()
      positionPct = Math.max(8, positionPct - 15)
    } else if (event.key === 'PageUp') {
      event.preventDefault()
      positionPct = Math.min(92, positionPct + 15)
    } else if (event.key === 'Home') {
      event.preventDefault()
      positionPct = 8
    } else if (event.key === 'End') {
      event.preventDefault()
      positionPct = 92
    }
  }
</script>

<div class="flex flex-col gap-3">
  <div
    bind:this={frameEl}
    role="slider"
    tabindex="0"
    aria-label="Desliza para comparar fotografía original y análisis visual de prenda"
    aria-valuemin={8}
    aria-valuemax={92}
    aria-valuenow={positionPct}
    aria-valuetext={`${positionPct}% análisis visual visible`}
    onpointerdown={handlePointerDown}
    onpointermove={handlePointerMove}
    onpointerup={handlePointerUp}
    onpointercancel={handlePointerUp}
    onkeydown={handleKeydown}
    class="hardware-frame relative aspect-4/3 w-full cursor-ew-resize overflow-hidden rounded-2xl border border-border-subtle bg-canvas select-none touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
  >
    <img
      src="/brand/editorial/triage-macro-linen.webp"
      alt="Fotografía macro de camisa de seda y lino con etiqueta de cuidado"
      width="1200"
      height="900"
      draggable="false"
      class="h-full w-full object-cover"
    />

    <div
      class="pointer-events-none absolute inset-0"
      style="clip-path: inset(0 {100 - positionPct}% 0 0);"
    >
      <img
        src="/brand/editorial/triage-macro-linen.webp"
        alt=""
        aria-hidden="true"
        draggable="false"
        class="h-full w-full object-cover brightness-90 contrast-110"
      />

      <div
        class="absolute top-[33%] left-[31%] h-[22%] w-[26%] rounded-lg border-2 border-accent bg-accent/15"
      >
        <span
          class="caption-3 absolute -top-7 left-0 inline-flex items-center gap-1 rounded-md bg-accent px-2 py-0.5 whitespace-nowrap text-white"
        >
          <Sparkle size={11} weight="fill" />
          Etiqueta · Lavado en frío
        </span>
      </div>

      <div
        class="apple-glass-dark absolute right-3 bottom-3 left-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 px-3.5 py-2.5 text-white sm:right-4 sm:bottom-4 sm:left-4"
      >
        <div class="flex min-w-0 flex-col">
          <span class="caption-3 text-white">Seda y lino marfil · Riesgo medio</span>
          <span class="caption-5 font-mono text-white/85">
            Confianza 84% · Solicitar conformidad digital
          </span>
        </div>
        <span
          class="caption-3 inline-flex items-center gap-1 rounded-full bg-emerald-500/25 px-2.5 py-0.5 text-emerald-200"
        >
          <ShieldCheck size={12} weight="fill" />
          Guía verificada
        </span>
      </div>
    </div>

    <span
      class="apple-glass-dark caption-3 pointer-events-none absolute top-3 left-3 rounded-full border border-white/15 px-2.5 py-1 text-white"
    >
      Análisis IA
    </span>
    <span
      class="apple-glass-dark caption-3 pointer-events-none absolute top-3 right-3 rounded-full border border-white/15 px-2.5 py-1 text-white"
    >
      Foto original
    </span>

    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-y-0 left-0 w-full"
      style="transform: translate3d({positionPct}%, 0, 0);"
    >
      <div class="relative h-full w-px bg-white/85">
        <div
          class="apple-glass-dark absolute top-1/2 left-1/2 flex size-9 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/30 text-white"
        >
          <ArrowsLeftRight size={15} weight="bold" />
        </div>
      </div>
    </div>
  </div>

  <div class="flex items-center justify-between px-1">
    <span class="caption-5 text-fg-muted">
      Arrastra el divisor o usa las flechas del teclado para inspeccionar
    </span>
    <span class="caption-5 font-mono text-fg-secondary">{positionPct}%</span>
  </div>
</div>
