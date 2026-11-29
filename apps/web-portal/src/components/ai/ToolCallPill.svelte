<script lang="ts">
  import { Collapsible } from 'bits-ui'
  import CaretDown from 'phosphor-svelte/lib/CaretDown'
  import CheckCircle from 'phosphor-svelte/lib/CheckCircle'
  import Database from 'phosphor-svelte/lib/Database'

  export interface ToolTrace {
    name: string
    humanLabel: string
    latencyMs: number
    payload: Record<string, string | number | boolean>
  }

  interface Props {
    tool: ToolTrace
  }

  let { tool }: Props = $props()

  let open = $state(false)
</script>

<Collapsible.Root bind:open class="w-full">
  <Collapsible.Trigger
    class="flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-border-subtle bg-canvas/70 px-3 py-1.5 text-left transition-colors duration-200 hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
  >
    <span class="caption-3 flex items-center gap-2 text-fg-secondary">
      <Database size={13} weight="regular" class="text-fg-muted" />
      <span class="text-fg-primary">{tool.humanLabel}</span>
      <CheckCircle size={13} weight="fill" class="text-status-ok" />
    </span>
    <span class="caption-5 flex items-center gap-2 font-mono text-fg-muted">
      <span>{tool.latencyMs} ms</span>
      <span
        class="transition-transform duration-200"
        style="transform: rotate({open ? 180 : 0}deg);"
      >
        <CaretDown size={12} weight="regular" />
      </span>
    </span>
  </Collapsible.Trigger>

  <Collapsible.Content
    class="surface-enter mt-1.5 rounded-lg border border-border-subtle bg-canvas p-3"
  >
    <p class="caption-5 pb-2 font-mono text-fg-muted">
      Herramienta: {tool.name}
    </p>
    <dl class="grid grid-cols-2 gap-2">
      {#each Object.entries(tool.payload) as [key, val] (key)}
        <div class="flex flex-col">
          <dt class="caption-5 text-fg-muted">{key}</dt>
          <dd class="caption-3 font-mono text-fg-primary">{String(val)}</dd>
        </div>
      {/each}
    </dl>
  </Collapsible.Content>
</Collapsible.Root>
