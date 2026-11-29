<script lang="ts">
  import CheckCircle from 'phosphor-svelte/lib/CheckCircle'
  import Clock from 'phosphor-svelte/lib/Clock'
  import ShieldWarning from 'phosphor-svelte/lib/ShieldWarning'
  import XCircle from 'phosphor-svelte/lib/XCircle'

  import { Badge } from '@/components/ui/badge'
  import { Button } from '@/components/ui/button'

  export interface ActionConfirmation {
    tokenCode: string
    title: string
    orderCode: string
    summary: string
    status: 'pending' | 'approved' | 'rejected'
  }

  interface Props {
    confirmation: ActionConfirmation
    onDecision: (decision: 'approved' | 'rejected') => void
  }

  let { confirmation, onDecision }: Props = $props()

  let secondsLeft = $state(598)

  const expired = $derived(secondsLeft <= 0 && confirmation.status === 'pending')

  $effect(() => {
    if (confirmation.status !== 'pending' || secondsLeft <= 0) {
      return
    }

    const timer = window.setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1)
    }, 1000)

    return () => window.clearInterval(timer)
  })

  const formattedTimer = $derived.by(() => {
    const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0')
    const secs = String(secondsLeft % 60).padStart(2, '0')

    return `${mins}:${secs}`
  })

  function handleApprove() {
    if (expired) {
      return
    }

    onDecision('approved')
  }

  function handleReject() {
    onDecision('rejected')
  }
</script>

<div
  class="surface-enter flex flex-col gap-3 rounded-xl border border-status-warn/35 bg-elevated p-4"
>
  <div class="flex flex-wrap items-center justify-between gap-2">
    <span class="title-4 flex items-center gap-2 text-fg-primary">
      <ShieldWarning size={18} weight="regular" class="text-status-warn" />
      {confirmation.title}
    </span>
    {#if confirmation.status === 'pending'}
      <Badge variant={expired ? 'danger' : 'warn'} class="font-mono">
        <Clock size={12} weight="regular" />
        {expired ? 'Expirado' : `Expira en ${formattedTimer}`}
      </Badge>
    {/if}
  </div>

  <div class="flex flex-col gap-1">
    <p class="body-5 font-mono text-fg-primary">{confirmation.orderCode}</p>
    <p class="body-6 text-fg-secondary">{confirmation.summary}</p>
  </div>

  {#if confirmation.status === 'pending'}
    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle pt-3">
      <span class="caption-5 font-mono text-fg-muted">
        Código: {confirmation.tokenCode}
      </span>
      <div class="flex items-center gap-2">
        <Button size="sm" variant="secondary" onclick={handleReject}>
          <XCircle size={15} weight="regular" />
          Cancelar
        </Button>
        <Button
          size="sm"
          variant="primary"
          disabled={expired}
          onclick={handleApprove}
        >
          <CheckCircle size={15} weight="regular" />
          {expired ? 'Código expirado' : 'Confirmar cambio'}
        </Button>
      </div>
    </div>
  {:else if confirmation.status === 'approved'}
    <div class="flex items-center gap-2 border-t border-border-subtle pt-2.5">
      <Badge variant="ok">
        <CheckCircle size={13} weight="fill" />
        Confirmado y aplicado
      </Badge>
      <span class="caption-5 font-mono text-fg-muted">
        {confirmation.tokenCode}
      </span>
    </div>
  {:else}
    <div class="flex items-center gap-2 border-t border-border-subtle pt-2.5">
      <Badge variant="neutral">
        <XCircle size={13} weight="regular" />
        Cancelado sin cambios
      </Badge>
    </div>
  {/if}
</div>
