<script lang="ts">
  import { Switch as SwitchPrimitive } from 'bits-ui'

  import { cn } from '@/helpers/cn'

  interface Props {
    checked?: boolean
    id?: string
    disabled?: boolean
    ariaLabel?: string
    class?: string
  }

  let {
    checked = $bindable(false),
    id,
    disabled = false,
    ariaLabel,
    class: className = ''
  }: Props = $props()
</script>

<SwitchPrimitive.Root
  {id}
  {disabled}
  bind:checked
  aria-label={ariaLabel}
  class={cn(
    'peer inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border border-border-subtle p-0.5 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:cursor-not-allowed disabled:opacity-50',
    checked ? 'bg-accent border-accent' : 'bg-muted',
    className
  )}
>
  <SwitchPrimitive.Thumb
    class={cn(
      'pointer-events-none block size-4.5 rounded-full bg-white shadow-xs transition-transform duration-200',
      checked ? 'translate-x-5' : 'translate-x-0'
    )}
    style="transition-timing-function: var(--ease-out);"
  />
</SwitchPrimitive.Root>
