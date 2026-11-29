<script lang="ts">
  interface Props {
    text: string
  }

  let { text }: Props = $props()

  const words = $derived(text.trim().split(/\s+/))
  let sectionEl = $state<HTMLElement | null>(null)
  let revealedCount = $state(0)
  let reducedMotion = $state(false)

  $effect(() => {
    if (!sectionEl) {
      return
    }

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')

    reducedMotion = mq.matches

    if (mq.matches) {
      revealedCount = words.length

      return
    }

    let rafId = 0

    const updateProgress = () => {
      rafId = 0

      if (!sectionEl) {
        return
      }

      const rect = sectionEl.getBoundingClientRect()
      const vh = window.innerHeight || 800
      const start = vh * 0.85
      const end = vh * 0.28
      const ratio = Math.min(1, Math.max(0, (start - rect.top) / (start - end)))

      revealedCount = Math.round(ratio * words.length)
    }

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress)
      }
    }

    updateProgress()
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScroll)

      if (rafId) {
        window.cancelAnimationFrame(rafId)
      }
    }
  })
</script>

<section
  bind:this={sectionEl}
  aria-label="Declaración de producto"
  class="border-y border-border-subtle bg-surface py-24 sm:py-28"
>
  <div class="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
    <p class="heading-3 sm:heading-2 flex max-w-[820px] flex-wrap gap-x-[0.28em] gap-y-2">
      {#each words as word, index (index)}
        {@const active = reducedMotion || index < revealedCount}
        <span
          class="transition-opacity duration-500"
          style="transition-timing-function: var(--ease-editorial); opacity: {active
            ? 1
            : 0.24};"
        >
          {word}
        </span>
      {/each}
    </p>
  </div>
</section>
