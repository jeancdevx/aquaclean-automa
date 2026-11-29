<script lang="ts">
  import type { Snippet } from 'svelte'

  import { cn } from '@/helpers/cn'

  interface Props {
    class?: string
    interactive?: boolean
    children?: Snippet
  }

  let {
    class: className = '',
    interactive = false,
    children
  }: Props = $props()
</script>

<div
  class={cn(
    'rounded-2xl border border-border-subtle bg-surface',
    interactive && 'card-interactive transition-colors duration-200',
    className
  )}
>
  {@render children?.()}
</div>
