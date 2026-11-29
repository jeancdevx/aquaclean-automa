<script lang="ts">
  import ArrowDown from 'phosphor-svelte/lib/ArrowDown'
  import Sparkle from 'phosphor-svelte/lib/Sparkle'
  import Trash from 'phosphor-svelte/lib/Trash'
  import { toast } from 'svelte-sonner'

  import { PromptInput } from '@/components/ai'
  import type { AssistantMode } from '@/components/ai/PromptInput.svelte'
  import { Alert } from '@/components/ui/alert'
  import { Badge } from '@/components/ui/badge'
  import { Button } from '@/components/ui/button'

  import {
    ensureAuthSession,
    getCoreApiBaseUrl
  } from '@/helpers/api-client'
  import {
    cancelOrder,
    rescheduleOrder
  } from '@/helpers/workspace-store'

  import {
    type UserRole,
    getAccountForTenantRole
  } from '@/constants/navigation'
  import { DEFAULT_TENANT, TENANTS } from '@/constants/tenants'

  import MessageBubble from './MessageBubble.svelte'
  import {
    type ChatMessage,
    buildQuickPrompts,
    buildStatefulAssistantResponse
  } from './MultimodalChat.helpers'

  let tenantId = $state(DEFAULT_TENANT.id)
  let activeRole = $state<UserRole>('TENANT_ADMIN')
  let storeRevision = $state(0)
  let messages = $state<ChatMessage[]>([])
  let lastOrderCode = $state<string | null>(null)
  let draft = $state('')
  let mode = $state<AssistantMode>('fast')
  let attachedPreviews = $state<string[]>([])
  let isStreaming = $state(false)
  let stopRequested = $state(false)
  let errorMessage = $state('')
  let listeningVoice = $state(false)
  let threadBottomEl = $state<HTMLDivElement | null>(null)

  const currentTenant = $derived(
    TENANTS.find(t => t.id === tenantId) ?? DEFAULT_TENANT
  )

  const currentAccount = $derived(
    getAccountForTenantRole(tenantId, activeRole)
  )

  const quickPrompts = $derived.by(() => {
    void storeRevision

    return buildQuickPrompts(tenantId, activeRole, currentAccount)
  })

  const showTechnicalDetails = $derived(activeRole !== 'CLIENT')

  $effect(() => {
    const savedTenant = window.localStorage.getItem('aquaclean_tenant_id')
    const savedRole = window.localStorage.getItem('aquaclean_role') as
      | UserRole
      | null

    if (savedTenant) {
      tenantId = savedTenant
    }

    if (savedRole) {
      activeRole = savedRole
    }

    const onTenantChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ id: string }>).detail

      if (detail?.id) {
        tenantId = detail.id
        messages = []
        lastOrderCode = null
      }
    }

    const onRoleChange = (ev: Event) => {
      const nextRole = (ev as CustomEvent<UserRole>).detail

      if (nextRole) {
        activeRole = nextRole
        messages = []
        lastOrderCode = null
      }
    }

    const onStoreUpdate = () => {
      storeRevision += 1
    }

    window.addEventListener('aquaclean:tenant-change', onTenantChange)
    window.addEventListener('aquaclean:role-change', onRoleChange)
    window.addEventListener('aquaclean:store-update', onStoreUpdate)

    return () => {
      window.removeEventListener('aquaclean:tenant-change', onTenantChange)
      window.removeEventListener('aquaclean:role-change', onRoleChange)
      window.removeEventListener('aquaclean:store-update', onStoreUpdate)
    }
  })

  function scrollToBottom() {
    threadBottomEl?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }

  function handleFiles(files: File[]) {
    errorMessage = ''

    for (const file of files) {
      if (!file.type.startsWith('image/')) {
        errorMessage = 'Solo se permiten imágenes JPEG, PNG o WebP.'

        continue
      }

      if (file.size > 10 * 1024 * 1024) {
        errorMessage = 'Cada fotografía debe pesar menos de 10 MB.'

        continue
      }

      attachedPreviews = [...attachedPreviews, URL.createObjectURL(file)]
    }
  }

  function removeAttachment(url: string) {
    attachedPreviews = attachedPreviews.filter(item => item !== url)
  }

  function toggleVoiceDictation() {
    errorMessage = ''
    const SpeechRec =
      (window as unknown as Record<string, unknown>).SpeechRecognition ??
      (window as unknown as Record<string, unknown>).webkitSpeechRecognition

    if (typeof SpeechRec !== 'function') {
      toast.info('Dictado no disponible en este navegador', {
        description: 'Puedes escribir tu consulta o adjuntar una foto.'
      })

      return
    }

    if (listeningVoice) {
      listeningVoice = false

      return
    }

    const recognition = new (SpeechRec as new () => {
      lang: string
      interimResults: boolean
      onresult:
        | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
        | null
      onerror: (() => void) | null
      onend: (() => void) | null
      start: () => void
    })()

    recognition.lang = 'es-PE'
    recognition.interimResults = false
    listeningVoice = true

    recognition.onresult = event => {
      const transcript = event.results[0]?.[0]?.transcript ?? ''

      if (transcript) {
        draft = draft ? `${draft} ${transcript}` : transcript
      }
    }

    recognition.onerror = () => {
      toast.error('No se pudo activar el micrófono')
      listeningVoice = false
    }

    recognition.onend = () => {
      listeningVoice = false
    }

    recognition.start()
  }

  async function notifyBackendChatTelemetry(
    userPrompt: string,
    attachmentCount: number
  ) {
    const token = await ensureAuthSession(tenantId, activeRole)

    if (!token) {
      return
    }

    try {
      await fetch(`${getCoreApiBaseUrl()}/api/v1/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: userPrompt || 'Evaluación de fotografías adjuntas',
          session_id: `web-${tenantId.toLowerCase()}-${activeRole.toLowerCase()}`,
          media_keys: Array.from(
            { length: attachmentCount },
            (_, idx) => `tenants/${tenantId}/chat/upload-${Date.now()}-${idx}.webp`
          )
        })
      })
    } catch {
      // Non-blocking telemetry sync when Core API is unreachable
    }
  }

  async function streamAssistantReply(
    userPrompt: string,
    attachmentCount: number
  ) {
    stopRequested = false
    const assistantId = `msg-${Date.now()}-ai`
    const response = buildStatefulAssistantResponse({
      prompt: userPrompt,
      tenantName: currentTenant.nombre,
      tenantId: currentTenant.id,
      role: activeRole,
      account: currentAccount,
      attachmentCount,
      deepMode: mode === 'deep',
      lastOrderCode
    })

    if (response.resolvedOrderCode) {
      lastOrderCode = response.resolvedOrderCode
    }

    messages = [
      ...messages,
      {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
        reasoning: response.reasoning.map((r, i) => ({ ...r, done: i === 0 })),
        reasoningSec: response.reasoningSec,
        streaming: true
      }
    ]
    scrollToBottom()

    void notifyBackendChatTelemetry(userPrompt, attachmentCount)

    const tokens = response.text.split(' ')
    let built = ''

    for (let idx = 0; idx < tokens.length; idx += 1) {
      if (stopRequested) {
        break
      }

      built = built ? `${built} ${tokens[idx]}` : tokens[idx]
      const progressRatio = (idx + 1) / tokens.length

      messages = messages.map(m =>
        m.id === assistantId
          ? {
              ...m,
              content: built,
              reasoning: response.reasoning.map((step, sIdx) => ({
                ...step,
                done: sIdx / response.reasoning.length <= progressRatio
              }))
            }
          : m
      )
      await new Promise(resolve => window.setTimeout(resolve, 16))
    }

    messages = messages.map(m =>
      m.id === assistantId
        ? {
            ...m,
            content: built,
            reasoning: response.reasoning,
            toolTrace: response.toolTrace,
            artifact: response.artifact,
            streaming: false
          }
        : m
    )
    scrollToBottom()
  }

  async function submitMessage(customPrompt?: string) {
    const text = (customPrompt ?? draft).trim()

    if (!text && attachedPreviews.length === 0) {
      errorMessage = 'Escribe tu consulta o adjunta una o más fotografías de prendas.'

      return
    }

    if (isStreaming) {
      return
    }

    errorMessage = ''
    const currentAttachments = [...attachedPreviews]

    messages = [
      ...messages,
      {
        id: `msg-${Date.now()}-user`,
        role: 'user',
        content:
          text ||
          `Adjunté ${currentAttachments.length} ${currentAttachments.length === 1 ? 'fotografía' : 'fotografías'} para evaluación textil.`,
        timestamp: new Date().toISOString(),
        attachments: currentAttachments
      }
    ]
    draft = ''
    attachedPreviews = []
    isStreaming = true

    try {
      await streamAssistantReply(text, currentAttachments.length)
    } finally {
      isStreaming = false
    }
  }

  function handleConfirmDecision(
    messageId: string,
    decision: 'approved' | 'rejected'
  ) {
    const targetMsg = messages.find(m => m.id === messageId)

    if (decision === 'approved' && targetMsg?.artifact?.kind === 'confirm') {
      const action = targetMsg.artifact.action

      if (action.type === 'reschedule' && action.newSchedule) {
        const updated = rescheduleOrder(
          tenantId,
          action.orderCode,
          action.newSchedule
        )

        if (updated) {
          toast.success(`Entrega de ${action.orderCode} actualizada`, {
            description: `Nuevo horario guardado: ${updated.fechaPrometida}.`
          })
        }
      } else if (action.type === 'cancel') {
        const updated = cancelOrder(tenantId, action.orderCode)

        if (updated) {
          toast.success(`Pedido ${action.orderCode} anulado`, {
            description: 'El cambio quedó guardado correctamente.'
          })
        }
      }
    } else if (decision === 'rejected') {
      toast('Acción cancelada', {
        description: 'No se realizaron modificaciones al pedido.'
      })
    }

    messages = messages.map(m => {
      if (m.id !== messageId || m.artifact?.kind !== 'confirm') {
        return m
      }

      return {
        ...m,
        artifact: {
          ...m.artifact,
          confirmation: {
            ...m.artifact.confirmation,
            status: decision
          }
        }
      }
    })
  }
</script>

<div class="mx-auto flex min-h-[calc(100dvh-7.5rem)] max-w-3xl flex-col justify-between gap-6">
  <header class="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
    <div class="flex flex-col gap-0.5">
      <h1 class="heading-5 text-fg-primary">Asistente de {currentTenant.nombre}</h1>
      <p class="body-6 text-fg-secondary">
        {#if activeRole === 'CLIENT'}
          Hola {currentAccount.name.split(' ')[0]}, consulta tus pedidos, evalúa prendas delicadas con foto o cambia tu horario de recojo.
        {:else}
          Consulta pedidos de la sucursal, analiza fotos de prendas, reprograma entregas o abre expedientes de revisión.
        {/if}
      </p>
    </div>

    <div class="flex items-center gap-2">
      <Badge variant="ok">En línea</Badge>
      {#if messages.length > 0}
        <Button
          variant="ghost"
          size="sm"
          onclick={() => {
            messages = []
            lastOrderCode = null
            toast('Conversación reiniciada')
          }}
        >
          <Trash size={15} weight="regular" />
          Limpiar
        </Button>
      {/if}
    </div>
  </header>

  <section
    aria-label="Historial de conversación"
    aria-live="polite"
    class="flex flex-1 flex-col gap-4"
  >
    {#if messages.length === 0}
      <div
        class="flex flex-1 flex-col items-center justify-center gap-6 rounded-2xl border border-border-subtle bg-surface p-6 text-center sm:p-10"
      >
        <div
          class="flex size-12 items-center justify-center rounded-xl border border-accent/35 bg-accent/12 text-accent"
        >
          <Sparkle size={22} weight="fill" />
        </div>

        <div class="flex max-w-md flex-col gap-2">
          <h2 class="heading-6 text-fg-primary">¿En qué te puedo ayudar hoy?</h2>
          <p class="body-6 text-fg-secondary">
            {#if activeRole === 'CLIENT'}
              Escribe el número de tu comprobante, adjunta una foto de tu prenda o elige una opción rápida.
            {:else}
              Consulta cualquier pedido de {currentTenant.nombre}, adjunta fotos de prendas o elige un acceso rápido.
            {/if}
          </p>
        </div>

        <div class="grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
          {#each quickPrompts as item (item.id)}
            <button
              type="button"
              onclick={() => submitMessage(item.prompt)}
              class="pressable card-interactive flex cursor-pointer flex-col gap-1 rounded-xl border border-border-subtle bg-elevated p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <span class="title-4 text-fg-primary">{item.label}</span>
              <span class="caption-5 line-clamp-2 text-fg-muted">
                {item.prompt}
              </span>
            </button>
          {/each}
        </div>
      </div>
    {:else}
      <div class="flex flex-col gap-4 pb-2">
        {#each messages as msg (msg.id)}
          <MessageBubble
            message={msg}
            {showTechnicalDetails}
            onConfirmDecision={handleConfirmDecision}
          />
        {/each}
        <div bind:this={threadBottomEl}></div>
      </div>

      {#if messages.length > 3}
        <div class="flex justify-center">
          <Button
            variant="secondary"
            size="sm"
            onclick={scrollToBottom}
            aria-label="Ir al último mensaje"
          >
            <ArrowDown size={14} />
            Ir al final
          </Button>
        </div>
      {/if}
    {/if}
  </section>

  <footer class="sticky bottom-3 flex flex-col gap-2">
    {#if errorMessage}
      <Alert tone="danger" title="Revisa el mensaje">
        {errorMessage}
      </Alert>
    {/if}

    <PromptInput
      bind:value={draft}
      bind:mode
      attachments={attachedPreviews}
      streaming={isStreaming}
      {listeningVoice}
      onSubmit={() => submitMessage()}
      onStop={() => (stopRequested = true)}
      onFiles={handleFiles}
      onRemoveAttachment={removeAttachment}
      onToggleVoice={toggleVoiceDictation}
    />

    <p class="caption-5 text-center text-fg-muted">
      Conectado en tiempo real con {currentTenant.nombre}. Los cambios importantes siempre piden tu confirmación.
    </p>
  </footer>
</div>
