<script lang="ts">
  import type { Snippet } from 'svelte'

  import { Dialog as DialogPrimitive } from 'bits-ui'
  import X from 'phosphor-svelte/lib/X'

  import { cn } from '@/helpers/cn'

  interface Props {
    open?: boolean
    title: string
    description?: string
    class?: string
    children?: Snippet
  }

  let {
    open = $bindable(false),
    title,
    description = '',
    class: className = '',
    children
  }: Props = $props()
</script>

<DialogPrimitive.Root bind:open>
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay
      class="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs transition-opacity duration-200"
    />
    <DialogPrimitive.Content
      class={cn(
        'surface-enter fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 flex-col gap-4 overflow-y-auto rounded-2xl border border-border-subtle bg-surface p-6 text-fg-primary shadow-2xl focus:outline-none',
        className
      )}
    >
      <div class="flex items-start justify-between gap-4">
        <div class="flex flex-col gap-1">
          <DialogPrimitive.Title class="heading-6 text-fg-primary">
            {title}
          </DialogPrimitive.Title>
          {#if description}
            <DialogPrimitive.Description class="body-6 text-fg-secondary">
              {description}
            </DialogPrimitive.Description>
          {/if}
        </div>
        <DialogPrimitive.Close
          class="pressable flex size-8 shrink-0 items-center justify-center rounded-lg text-fg-secondary hover:bg-hover hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
          aria-label="Cerrar ventana"
        >
          <X size={16} weight="regular" />
        </DialogPrimitive.Close>
      </div>
      {@render children?.()}
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
</DialogPrimitive.Root>
