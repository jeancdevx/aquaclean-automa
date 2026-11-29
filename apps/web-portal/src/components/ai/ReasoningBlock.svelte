<script lang="ts">
  import { Collapsible } from 'bits-ui'
  import CaretRight from 'phosphor-svelte/lib/CaretRight'
  import CheckCircle from 'phosphor-svelte/lib/CheckCircle'
  import CircleNotch from 'phosphor-svelte/lib/CircleNotch'
  import Sparkle from 'phosphor-svelte/lib/Sparkle'

  export interface ReasoningStep {
    id: string
    label: string
    done: boolean
  }

  interface Props {
    steps: ReasoningStep[]
    durationSec?: number
    active?: boolean
  }

  let { steps, durationSec = 0.8, active = false }: Props = $props()

  let open = $state(false)

  const summary = $derived(
    active
      ? 'Analizando solicitud...'
      : `Razonó en ${durationSec.toFixed(1)} s · ${steps.length} pasos`
  )
</script>

<Collapsible.Root bind:open class="w-full">
  <Collapsible.Trigger
    class="group flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border-subtle bg-elevated/70 px-3 py-2 text-left transition-colors duration-200 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
  >
    <span class="caption-3 flex items-center gap-2 text-fg-secondary">
      {#if active}
        <CircleNotch size={14} class="animate-spin text-accent" />
      {:else}
        <Sparkle size={14} weight="fill" class="text-accent" />
      {/if}
      <span>{summary}</span>
    </span>
    <span
      class="text-fg-muted transition-transform duration-200"
      style="transform: rotate({open ? 90 : 0}deg);"
    >
      <CaretRight size={14} weight="regular" />
    </span>
  </Collapsible.Trigger>

  <Collapsible.Content
    class="surface-enter mt-2 flex flex-col gap-1.5 border-l border-border-subtle pl-4"
  >
    {#each steps as step (step.id)}
      <div class="caption-5 flex items-center gap-2 text-fg-secondary">
        {#if step.done}
          <CheckCircle size={13} weight="fill" class="shrink-0 text-status-ok" />
        {:else}
          <CircleNotch size={13} class="shrink-0 animate-spin text-accent" />
        {/if}
        <span>{step.label}</span>
      </div>
    {/each}
  </Collapsible.Content>
</Collapsible.Root>
