<script lang="ts">
  import { cn } from '@/helpers/cn'

  interface Props {
    class?: string
  }

  let { class: className = '' }: Props = $props()
</script>

<div
  aria-hidden="true"
  class={cn('rounded-lg bg-muted/70 animate-pulse', className)}
></div>
