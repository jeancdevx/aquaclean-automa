<script lang="ts">
  import ArrowUp from 'phosphor-svelte/lib/ArrowUp'
  import Camera from 'phosphor-svelte/lib/Camera'
  import Microphone from 'phosphor-svelte/lib/Microphone'
  import Sparkle from 'phosphor-svelte/lib/Sparkle'
  import Stop from 'phosphor-svelte/lib/Stop'
  import X from 'phosphor-svelte/lib/X'

  import { Button } from '@/components/ui/button'

  export type AssistantMode = 'fast' | 'deep'

  interface Props {
    value: string
    mode: AssistantMode
    attachments: string[]
    streaming: boolean
    listeningVoice: boolean
    onSubmit: () => void
    onStop: () => void
    onFiles: (files: File[]) => void
    onRemoveAttachment: (url: string) => void
    onToggleVoice: () => void
  }

  let {
    value = $bindable(''),
    mode = $bindable<AssistantMode>('fast'),
    attachments,
    streaming,
    listeningVoice,
    onSubmit,
    onStop,
    onFiles,
    onRemoveAttachment,
    onToggleVoice
  }: Props = $props()

  let dragging = $state(false)
  let fileInputEl = $state<HTMLInputElement | null>(null)

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      onSubmit()
    }
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    dragging = false
    const files = Array.from(event.dataTransfer?.files ?? [])

    if (files.length > 0) {
      onFiles(files)
    }
  }

  function handleInputFiles(event: Event) {
    const input = event.currentTarget as HTMLInputElement
    const files = Array.from(input.files ?? [])

    if (files.length > 0) {
      onFiles(files)
    }

    input.value = ''
  }
</script>

<div
  role="region"
  aria-label="Compositor de mensajes"
  ondragover={e => {
    e.preventDefault()
    dragging = true
  }}
  ondragleave={() => (dragging = false)}
  ondrop={handleDrop}
  class={[
    'flex flex-col gap-3 rounded-2xl border bg-elevated p-3 transition-colors duration-200',
    dragging
      ? 'border-accent bg-accent/8'
      : 'border-border-subtle focus-within:border-border-strong'
  ]}
>
  {#if attachments.length > 0}
    <div class="flex flex-wrap gap-2 px-1">
      {#each attachments as preview (preview)}
        <div class="relative">
          <img
            src={preview}
            alt="Prenda adjunta"
            class="size-16 rounded-lg border border-border-subtle object-cover"
          />
          <button
            type="button"
            onclick={() => onRemoveAttachment(preview)}
            aria-label="Quitar imagen adjunta"
            class="pressable absolute -top-2 -right-2 flex size-6 cursor-pointer items-center justify-center rounded-full border border-border-subtle bg-canvas text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X size={12} weight="regular" />
          </button>
        </div>
      {/each}
    </div>
  {/if}

  <label for="ai-prompt-textarea" class="sr-only">
    Escribe tu consulta o arrastra una fotografía de prenda
  </label>
  <textarea
    id="ai-prompt-textarea"
    bind:value
    onkeydown={handleKeydown}
    rows={2}
    placeholder="Pregunta por un pedido (ej. ORD-26-0936), describe una mancha o arrastra una foto..."
    class="body-3 w-full resize-none bg-transparent px-1 text-fg-primary placeholder:text-fg-muted focus:outline-none"
  ></textarea>

  <div class="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-2.5">
    <div class="flex flex-wrap items-center gap-1.5">
      <input
        bind:this={fileInputEl}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        onchange={handleInputFiles}
        class="hidden"
      />
      <Button
        variant="ghost"
        size="sm"
        onclick={() => fileInputEl?.click()}
        aria-label="Adjuntar foto de prenda"
      >
        <Camera size={16} weight="regular" />
        <span class="hidden sm:inline">Foto</span>
      </Button>

      <Button
        variant={listeningVoice ? 'secondary' : 'ghost'}
        size="sm"
        onclick={onToggleVoice}
        aria-label="Activar dictado por voz"
      >
        <Microphone
          size={16}
          weight={listeningVoice ? 'fill' : 'regular'}
          class={listeningVoice ? 'text-status-danger' : ''}
        />
        <span class="hidden sm:inline">
          {listeningVoice ? 'Escuchando' : 'Voz'}
        </span>
      </Button>

      <div
        role="group"
        aria-label="Modo de respuesta"
        class="ml-1 inline-flex items-center rounded-lg border border-border-subtle bg-surface p-0.5"
      >
        <button
          type="button"
          onclick={() => (mode = 'fast')}
          class={[
            'caption-3 cursor-pointer rounded-md px-2.5 py-1 transition-colors duration-150',
            mode === 'fast'
              ? 'bg-elevated text-fg-primary'
              : 'text-fg-muted hover:text-fg-secondary'
          ]}
        >
          Rápido
        </button>
        <button
          type="button"
          onclick={() => (mode = 'deep')}
          class={[
            'caption-3 inline-flex cursor-pointer items-center gap-1 rounded-md px-2.5 py-1 transition-colors duration-150',
            mode === 'deep'
              ? 'bg-elevated text-fg-primary'
              : 'text-fg-muted hover:text-fg-secondary'
          ]}
        >
          <Sparkle size={11} weight="fill" class="text-accent" />
          Profundo
        </button>
      </div>
    </div>

    <div class="flex items-center gap-2">
      <span class="caption-5 hidden font-mono text-fg-muted sm:inline">
        Enter para enviar
      </span>
      {#if streaming}
        <Button
          size="icon"
          variant="secondary"
          onclick={onStop}
          aria-label="Detener respuesta"
        >
          <Stop size={15} weight="fill" />
        </Button>
      {:else}
        <Button
          size="icon"
          variant="primary"
          disabled={!value.trim() && attachments.length === 0}
          onclick={onSubmit}
          aria-label="Enviar mensaje"
        >
          <ArrowUp size={16} weight="bold" />
        </Button>
      {/if}
    </div>
  </div>
</div>
