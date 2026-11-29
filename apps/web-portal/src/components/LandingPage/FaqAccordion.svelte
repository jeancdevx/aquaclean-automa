<script lang="ts">
  import CaretDown from 'phosphor-svelte/lib/CaretDown'

  interface FaqItem {
    id: string
    question: string
    answer: string
  }

  interface Props {
    items: FaqItem[]
  }

  let { items }: Props = $props()

  let openId = $state<string | null>(items[0]?.id ?? null)

  function toggle(id: string) {
    openId = openId === id ? null : id
  }
</script>

<div class="flex flex-col gap-3">
  {#each items as item (item.id)}
    {@const isOpen = openId === item.id}
    <div class="rounded-2xl border border-border-subtle bg-surface">
      <button
        id={`faq-trigger-${item.id}`}
        type="button"
        aria-expanded={isOpen}
        aria-controls={`faq-panel-${item.id}`}
        onclick={() => toggle(item.id)}
        class="flex w-full cursor-pointer items-center justify-between gap-4 rounded-2xl px-5 py-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span class="title-3 text-fg-primary">{item.question}</span>
        <span
          class="shrink-0 text-fg-secondary transition-transform duration-300 motion-reduce:transition-none"
          style="transition-timing-function: var(--ease-editorial); transform: rotate({isOpen
            ? 180
            : 0}deg);"
        >
          <CaretDown size={18} weight="regular" />
        </span>
      </button>

      {#if isOpen}
        <div
          id={`faq-panel-${item.id}`}
          role="region"
          aria-labelledby={`faq-trigger-${item.id}`}
          class="surface-enter px-5 pb-5"
        >
          <p class="body-6 text-fg-secondary">{item.answer}</p>
        </div>
      {/if}
    </div>
  {/each}
</div>
