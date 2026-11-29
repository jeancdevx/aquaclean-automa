<script lang="ts">
  import type { Snippet } from 'svelte'

  import { cn } from '@/helpers/cn'

  interface Props {
    class?: string
    children?: Snippet
  }

  let { class: className = '', children }: Props = $props()

  let sheenEl = $state<HTMLDivElement | null>(null)

  function handlePointerMove(event: PointerEvent) {
    if (event.pointerType !== 'mouse' || !sheenEl) {
      return
    }

    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect()
    const x = event.clientX - rect.left
    const y = event.clientY - rect.top

    sheenEl.style.transform = `translate3d(${x - 180}px, ${y - 180}px, 0)`
    sheenEl.style.opacity = '1'
  }

  function handlePointerLeave() {
    if (!sheenEl) {
      return
    }

    sheenEl.style.opacity = '0'
  }
</script>

<div
  onpointermove={handlePointerMove}
  onpointerleave={handlePointerLeave}
  class={cn(
    'group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface transition-colors duration-200 hover:border-border-strong',
    className
  )}
  style="box-shadow: inset 0 1px 0 0 oklch(1 0 0 / 0.07);"
>
  <div
    bind:this={sheenEl}
    aria-hidden="true"
    class="pointer-events-none absolute top-0 left-0 size-[360px] rounded-full opacity-0 transition-opacity duration-300"
    style="background: radial-gradient(circle, oklch(1 0 0 / 0.085) 0%, transparent 65%);"
  ></div>
  <div class="relative z-10 h-full">
    {@render children?.()}
  </div>
</div>
