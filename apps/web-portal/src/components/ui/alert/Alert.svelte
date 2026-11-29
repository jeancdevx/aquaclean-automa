<script lang="ts">
  import type { Snippet } from 'svelte'

  import { cn } from '@/helpers/cn'

  interface Props {
    tone?: 'info' | 'warn' | 'danger' | 'ok'
    title?: string
    class?: string
    children?: Snippet
  }

  let {
    tone = 'info',
    title = '',
    class: className = '',
    children
  }: Props = $props()

  const toneClasses = $derived(
    tone === 'danger'
      ? 'border-status-danger/35 bg-status-danger/10 text-fg-primary'
      : tone === 'warn'
        ? 'border-status-warn/35 bg-status-warn/10 text-fg-primary'
        : tone === 'ok'
          ? 'border-status-ok/35 bg-status-ok/10 text-fg-primary'
          : 'border-border-subtle bg-elevated text-fg-primary'
  )
</script>

<div
  role={tone === 'danger' ? 'alert' : 'status'}
  class={cn('flex flex-col gap-1 rounded-xl border p-3', toneClasses, className)}
>
  {#if title}
    <p class="title-4 text-fg-primary">{title}</p>
  {/if}
  <div class="body-6 text-fg-secondary">
    {@render children?.()}
  </div>
</div>
