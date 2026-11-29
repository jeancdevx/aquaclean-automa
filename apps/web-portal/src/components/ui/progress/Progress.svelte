<script lang="ts">
  import { Progress as ProgressPrimitive } from 'bits-ui'

  import { cn } from '@/helpers/cn'

  interface Props {
    value: number
    max?: number
    tone?: 'accent' | 'ok' | 'warn'
    label?: string
    class?: string
  }

  let {
    value,
    max = 100,
    tone = 'accent',
    label = 'Progreso',
    class: className = ''
  }: Props = $props()

  const pct = $derived(Math.min(100, Math.max(0, (value / Math.max(1, max)) * 100)))

  const fillClass = $derived(
    tone === 'ok'
      ? 'bg-status-ok'
      : tone === 'warn'
        ? 'bg-status-warn'
        : 'bg-accent'
  )
</script>

<ProgressPrimitive.Root
  {value}
  {max}
  aria-label={label}
  class={cn(
    'relative h-2 w-full overflow-hidden rounded-full bg-muted',
    className
  )}
>
  <div
    class={cn('h-full w-full origin-left rounded-full', fillClass)}
    style="transform: scaleX({pct / 100});"
  ></div>
</ProgressPrimitive.Root>
