<script lang="ts">
  import type { Snippet } from 'svelte'

  import { type VariantProps, tv } from 'tailwind-variants'

  import { cn } from '@/helpers/cn'

  const badgeVariants = tv({
    base: 'caption-3 inline-flex items-center gap-1.5 rounded-md border px-2 py-1 tabular-nums',
    variants: {
      variant: {
        neutral: 'border-border-subtle bg-elevated text-fg-secondary',
        ok: 'border-status-ok/30 bg-status-ok/12 text-status-ok',
        warn: 'border-status-warn/30 bg-status-warn/12 text-status-warn',
        danger: 'border-status-danger/30 bg-status-danger/12 text-status-danger',
        agent: 'border-status-agent/30 bg-status-agent/12 text-status-agent'
      }
    },
    defaultVariants: {
      variant: 'neutral'
    }
  })

  type BadgeVariant = VariantProps<typeof badgeVariants>['variant']

  interface Props {
    variant?: BadgeVariant
    class?: string
    children?: Snippet
  }

  let { variant = 'neutral', class: className = '', children }: Props = $props()
</script>

<span class={cn(badgeVariants({ variant }), className)}>
  {@render children?.()}
</span>
