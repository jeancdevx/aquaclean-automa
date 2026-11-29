<script lang="ts">
  import Copy from 'phosphor-svelte/lib/Copy'
  import Package from 'phosphor-svelte/lib/Package'
  import Sparkle from 'phosphor-svelte/lib/Sparkle'
  import ThumbsUp from 'phosphor-svelte/lib/ThumbsUp'
  import User from 'phosphor-svelte/lib/User'
  import { toast } from 'svelte-sonner'

  import {
    ConfirmationCard,
    ReasoningBlock,
    ToolCallPill
  } from '@/components/ai'
  import { Badge } from '@/components/ui/badge'

  import {
    formatConfidencePct,
    formatCurrencyPen,
    formatShortTime
  } from '@/helpers/formatters'

  import type { ChatMessage } from './MultimodalChat.helpers'

  interface Props {
    message: ChatMessage
    showTechnicalDetails?: boolean
    onConfirmDecision: (
      messageId: string,
      decision: 'approved' | 'rejected'
    ) => void
  }

  let {
    message,
    showTechnicalDetails = false,
    onConfirmDecision
  }: Props = $props()

  const isUser = $derived(message.role === 'user')

  async function copyContent() {
    try {
      await navigator.clipboard.writeText(message.content)
      toast.success('Respuesta copiada')
    } catch {
      toast.error('No se pudo copiar el texto')
    }
  }
</script>

<article
  class={['surface-enter flex gap-3', isUser ? 'flex-row-reverse' : 'flex-row']}
>
  <div
    class={[
      'flex size-8 shrink-0 items-center justify-center rounded-lg border',
      isUser
        ? 'border-border-subtle bg-elevated text-fg-primary'
        : 'border-accent/35 bg-accent/12 text-accent'
    ]}
    aria-hidden="true"
  >
    {#if isUser}
      <User size={16} weight="regular" />
    {:else}
      <Sparkle size={16} weight="fill" />
    {/if}
  </div>

  <div
    class={[
      'group flex max-w-[88%] flex-col gap-3 rounded-2xl border p-4 sm:max-w-[82%]',
      isUser
        ? 'border-border-subtle bg-elevated text-fg-primary'
        : 'border-border-subtle bg-surface text-fg-primary'
    ]}
  >
    {#if !isUser && showTechnicalDetails && message.reasoning && message.reasoning.length > 0}
      <ReasoningBlock
        steps={message.reasoning}
        durationSec={message.reasoningSec}
        active={Boolean(message.streaming)}
      />
    {/if}

    {#if !isUser && showTechnicalDetails && message.toolTrace && !message.streaming}
      <ToolCallPill tool={message.toolTrace} />
    {/if}

    {#if message.attachments && message.attachments.length > 0}
      <div class="flex flex-wrap gap-2">
        {#each message.attachments as src (src)}
          <img
            {src}
            alt="Prenda adjunta"
            class="size-28 rounded-lg border border-border-subtle object-cover"
          />
        {/each}
      </div>
    {/if}

    <p class="body-3 break-words whitespace-pre-wrap text-fg-primary">
      {message.content}{#if message.streaming}<span
          class="ml-0.5 inline-block h-4 w-1.5 bg-accent align-middle motion-safe:animate-pulse"
        ></span>{/if}
    </p>

    {#if !message.streaming && message.artifact?.kind === 'order'}
      <div
        class="flex flex-col gap-3 rounded-xl border border-border-subtle bg-elevated p-3.5"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="title-4 flex items-center gap-1.5 font-mono text-fg-primary">
            <Package size={16} weight="regular" />
            {message.artifact.codigo}
          </span>
          <Badge variant="ok">{message.artifact.etapa}</Badge>
        </div>
        <div class="grid grid-cols-1 gap-2 border-t border-border-subtle pt-2.5 sm:grid-cols-3">
          <div class="flex flex-col">
            <span class="caption-5 text-fg-muted">Entrega</span>
            <span class="body-5 font-mono text-fg-primary">
              {message.artifact.fechaPrometida}
            </span>
          </div>
          <div class="flex flex-col">
            <span class="caption-5 text-fg-muted">Prendas</span>
            <span class="body-5 font-mono tabular-nums text-fg-primary">
              {message.artifact.prendas}
            </span>
          </div>
          <div class="flex flex-col">
            <span class="caption-5 text-fg-muted">Saldo</span>
            <span class="body-5 font-mono tabular-nums text-fg-primary">
              {formatCurrencyPen(message.artifact.saldoPen)}
            </span>
          </div>
        </div>
      </div>
    {:else if !message.streaming && message.artifact?.kind === 'triage'}
      <div
        class="flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-elevated p-3.5"
      >
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="title-4 text-fg-primary">Resultado del análisis textil</span>
          <div class="flex items-center gap-1.5">
            <Badge
              variant={message.artifact.riesgo === 'critico'
                ? 'danger'
                : message.artifact.riesgo === 'alto'
                  ? 'warn'
                  : 'ok'}
            >
              Riesgo {message.artifact.riesgo}
            </Badge>
            <Badge variant="agent" class="font-mono">
              {formatConfidencePct(message.artifact.confianza)} confianza
            </Badge>
          </div>
        </div>
        <p class="body-6 text-fg-secondary">{message.artifact.justificacion}</p>
        <div class="flex flex-wrap items-center gap-2 pt-0.5">
          <Badge variant="neutral">{message.artifact.accionRecomendada}</Badge>
          {#if message.artifact.requiereDescargo}
            <Badge variant="warn">Requiere conformidad firmada</Badge>
          {/if}
        </div>
      </div>
    {:else if !message.streaming && message.artifact?.kind === 'confirm'}
      <ConfirmationCard
        confirmation={message.artifact.confirmation}
        onDecision={d => onConfirmDecision(message.id, d)}
      />
    {/if}

    <div class="flex items-center justify-between gap-3 pt-0.5">
      <span class="caption-5 font-mono text-fg-muted">
        {formatShortTime(message.timestamp)}
      </span>

      {#if !isUser && !message.streaming}
        <div class="flex items-center gap-1 opacity-75 transition-opacity duration-150 group-hover:opacity-100">
          <button
            type="button"
            onclick={copyContent}
            aria-label="Copiar respuesta"
            class="flex size-7 cursor-pointer items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg-primary"
          >
            <Copy size={14} />
          </button>
          <button
            type="button"
            onclick={() => toast.success('Gracias por tu valoración')}
            aria-label="Marcar respuesta útil"
            class="flex size-7 cursor-pointer items-center justify-center rounded-md text-fg-muted hover:bg-hover hover:text-fg-primary"
          >
            <ThumbsUp size={14} />
          </button>
        </div>
      {/if}
    </div>
  </div>
</article>
