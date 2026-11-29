<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { HTMLButtonAttributes } from 'svelte/elements'

  import { type VariantProps, tv } from 'tailwind-variants'

  import { cn } from '@/helpers/cn'

  const buttonVariants = tv({
    base: 'pressable inline-flex items-center justify-center gap-2 rounded-lg border border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas disabled:pointer-events-none disabled:opacity-45 cursor-pointer select-none',
    variants: {
      variant: {
        primary: 'bg-accent text-white hover:brightness-110',
        secondary:
          'border-border-subtle bg-elevated text-fg-primary hover:bg-hover',
        ghost: 'bg-transparent text-fg-secondary hover:bg-hover hover:text-fg-primary',
        danger: 'bg-status-danger text-white hover:brightness-110',
        outline:
          'border-border-subtle bg-transparent text-fg-primary hover:bg-hover'
      },
      size: {
        md: 'button-md px-3 py-2',
        sm: 'button-sm px-3 py-2',
        icon: 'size-9 p-0'
      }
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md'
    }
  })

  type ButtonVariant = VariantProps<typeof buttonVariants>['variant']

  type ButtonSize = VariantProps<typeof buttonVariants>['size']

  interface Props extends HTMLButtonAttributes {
    variant?: ButtonVariant
    size?: ButtonSize
    class?: string
    children?: Snippet
  }

  let {
    variant = 'primary',
    size = 'md',
    class: className = '',
    type = 'button',
    children,
    ...rest
  }: Props = $props()
</script>

<button
  {type}
  class={cn(buttonVariants({ variant, size }), className)}
  {...rest}
>
  {@render children?.()}
</button>
