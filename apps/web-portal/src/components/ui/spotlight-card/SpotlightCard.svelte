<script lang="ts">
  import type { Snippet } from 'svelte'

  import { cn } from '@/helpers/cn'

  interface Props {
    class?: string
    children?: Snippet
  }

  let { class: className = '', children }: Props = $props()
</script>

<div
  class={cn(
    'group relative overflow-hidden rounded-2xl border border-border-subtle bg-surface transition-colors duration-200 hover:border-border-strong',
    className
  )}
>
  <div class="relative z-10 h-full">
    {@render children?.()}
  </div>
</div>
