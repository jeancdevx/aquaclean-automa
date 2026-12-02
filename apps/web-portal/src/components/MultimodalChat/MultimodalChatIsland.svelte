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
    type LiveBackendMetadata,
    buildQuickPrompts,
    buildStatefulAssistantResponse,
    mapLiveMetadataToUi
  } from './MultimodalChat.helpers'

  interface SpeechRecognitionLike {
    lang: string
    interimResults: boolean
    onresult:
      | ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void)
      | null
    onerror: (() => void) | null
    onend: (() => void) | null
    start: () => void
    stop: () => void
    abort: () => void
  }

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
  let isNearBottom = $state(true)
  let liveAnnouncement = $state('')
  let threadBottomEl = $state<HTMLDivElement | null>(null)

  let activeRecognition: SpeechRecognitionLike | null = null
  let activeStreamAbort: AbortController | null = null
  let sessionNonce = Date.now().toString(36)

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

  function revokeBlobList(urls: string[]) {
    for (const url of urls) {
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url)
      }
    }
  }

  function resetConversation() {
    stopRequested = true
    activeStreamAbort?.abort()
    activeStreamAbort = null
    isStreaming = false

    for (const msg of messages) {
      if (msg.attachments) {
        revokeBlobList(msg.attachments)
      }
    }

    revokeBlobList(attachedPreviews)
    attachedPreviews = []
    messages = []
    lastOrderCode = null
    sessionNonce = Date.now().toString(36)
  }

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
        resetConversation()
      }
    }

    const onRoleChange = (ev: Event) => {
      const nextRole = (ev as CustomEvent<UserRole>).detail

      if (nextRole) {
        activeRole = nextRole
        resetConversation()
      }
    }

    const onStoreUpdate = () => {
      storeRevision += 1
    }

    window.addEventListener('aquaclean:tenant-change', onTenantChange)
    window.addEventListener('aquaclean:role-change', onRoleChange)
    window.addEventListener('aquaclean:store-update', onStoreUpdate)

    return () => {
      stopRequested = true
      activeStreamAbort?.abort()
      activeRecognition?.abort()
      activeRecognition = null
      revokeBlobList(attachedPreviews)
      window.removeEventListener('aquaclean:tenant-change', onTenantChange)
      window.removeEventListener('aquaclean:role-change', onRoleChange)
      window.removeEventListener('aquaclean:store-update', onStoreUpdate)
    }
  })

  $effect(() => {
    if (!threadBottomEl || !('IntersectionObserver' in window)) {
      return
    }

    const observer = new IntersectionObserver(
      entries => {
        isNearBottom = Boolean(entries[0]?.isIntersecting)
      },
      { threshold: 0.1 }
    )

    observer.observe(threadBottomEl)

    return () => observer.disconnect()
  })

  function scrollToBottom() {
    const reduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches

    threadBottomEl?.scrollIntoView({
      behavior: reduced ? 'auto' : 'smooth',
      block: 'end'
    })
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
    revokeBlobList([url])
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

    if (listeningVoice && activeRecognition) {
      activeRecognition.stop()
      activeRecognition = null
      listeningVoice = false

      return
    }

    const recognition = new (SpeechRec as new () => SpeechRecognitionLike)()

    recognition.lang = 'es-PE'
    recognition.interimResults = false
    activeRecognition = recognition
    listeningVoice = true

    recognition.onresult = event => {
      const transcript = event.results[0]?.[0]?.transcript ?? ''

      if (transcript) {
        draft = draft ? `${draft} ${transcript}` : transcript
      }
    }

    recognition.onerror = () => {
      toast.error('No se pudo activar el micrófono')
      activeRecognition = null
      listeningVoice = false
    }

    recognition.onend = () => {
      activeRecognition = null
      listeningVoice = false
    }

    recognition.start()
  }

  async function tryConsumeLiveBackendStream(
    userPrompt: string,
    signal: AbortSignal,
    onToken: (accumulated: string) => void
  ): Promise<{ text: string; metadata: LiveBackendMetadata | null } | null> {
    const token = await ensureAuthSession(tenantId, activeRole)

    if (!token) {
      return null
    }

    try {
      const res = await fetch(`${getCoreApiBaseUrl()}/api/v1/chat/stream`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          message: userPrompt || 'Evaluación de fotografías adjuntas',
          session_id: `web-${tenantId.toLowerCase()}-${activeRole.toLowerCase()}-${sessionNonce}`,
          media_keys: []
        }),
        signal
      })

      if (!res.ok || !res.body) {
        return null
      }

      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let fullReply = ''
      let finalMeta: LiveBackendMetadata | null = null

      try {
        while (true) {
          if (stopRequested || signal.aborted) {
            await reader.cancel()

            break
          }

          const { done, value } = await reader.read()

          if (done) {
            break
          }

          buffer += decoder.decode(value, { stream: true })
          const lines = buffer.split('\n')

          buffer = lines.pop() ?? ''

          for (const line of lines) {
            if (!line.startsWith('data:')) {
              continue
            }

            const raw = line.slice(5).trim()

            if (!raw || raw === '[DONE]') {
              continue
            }

            try {
              const parsed = JSON.parse(raw) as {
                type?: string
                content?: string
                token?: string
                metadata?: LiveBackendMetadata
              }

              if (parsed.type === 'token' && parsed.content) {
                fullReply += parsed.content
                onToken(fullReply)
              } else if (parsed.token) {
                fullReply += parsed.token
                onToken(fullReply)
              } else if (parsed.type === 'done' && parsed.metadata) {
                finalMeta = parsed.metadata
              }
            } catch {
              // Ignore non-JSON keepalive lines
            }
          }
        }
      } finally {
        reader.releaseLock()
      }

      const trimmed = fullReply.trim()

      return trimmed ? { text: trimmed, metadata: finalMeta } : null
    } catch {
      return null
    }
  }

  async function streamAssistantReply(
    userPrompt: string,
    attachmentCount: number
  ) {
    stopRequested = false
    activeStreamAbort?.abort()
    activeStreamAbort = new AbortController()
    const currentSignal = activeStreamAbort.signal
    const startedAt = performance.now()
    const assistantId = `msg-${Date.now()}-ai`

    messages = [
      ...messages,
      {
        id: assistantId,
        role: 'assistant',
        content: '',
        timestamp: new Date().toISOString(),
        reasoning: [
          {
            id: 'r1',
            label: `Analizando consulta para ${currentTenant.nombre}`,
            done: false
          }
        ],
        streaming: true
      }
    ]
    scrollToBottom()

    const liveResult =
      attachmentCount === 0
        ? await tryConsumeLiveBackendStream(
            userPrompt,
            currentSignal,
            partial => {
              messages = messages.map(m =>
                m.id === assistantId ? { ...m, content: partial } : m
              )
            }
          )
        : null

    if (currentSignal.aborted) {
      messages = messages.map(m =>
        m.id === assistantId ? { ...m, streaming: false } : m
      )

      return
    }

    if (liveResult) {
      const elapsedSec = Number(
        Math.max(0.2, (performance.now() - startedAt) / 1000).toFixed(1)
      )
      const uiMeta = mapLiveMetadataToUi(liveResult.metadata, {
        tenantId: currentTenant.id,
        tenantName: currentTenant.nombre,
        role: activeRole,
        account: currentAccount,
        prompt: userPrompt,
        lastOrderCode
      })

      if (uiMeta.resolvedOrderCode) {
        lastOrderCode = uiMeta.resolvedOrderCode
      }

      messages = messages.map(m =>
        m.id === assistantId
          ? {
              ...m,
              content: liveResult.text,
              reasoning: uiMeta.reasoning,
              reasoningSec: elapsedSec,
              toolTrace: uiMeta.toolTrace,
              artifact: uiMeta.artifact,
              streaming: false
            }
          : m
      )
      liveAnnouncement = liveResult.text
      scrollToBottom()

      return
    }

    const response = buildStatefulAssistantResponse({
      prompt: userPrompt,
      tenantName: currentTenant.nombre,
      tenantSucursal: currentTenant.sucursal,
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

    messages = messages.map(m =>
      m.id === assistantId
        ? {
            ...m,
            reasoning: response.reasoning.map((r, i) => ({
              ...r,
              done: i === 0
            })),
            reasoningSec: response.reasoningSec
          }
        : m
    )

    const tokens = response.text.match(/\S+\s*/g) ?? [response.text]
    let built = ''

    for (let idx = 0; idx < tokens.length; idx += 1) {
      if (stopRequested || currentSignal.aborted) {
        break
      }

      built += tokens[idx]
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
      await new Promise(resolve => window.setTimeout(resolve, 14))
    }

    if (currentSignal.aborted) {
      messages = messages.map(m =>
        m.id === assistantId ? { ...m, streaming: false } : m
      )

      return
    }

    messages = messages.map(m =>
      m.id === assistantId
        ? {
            ...m,
            content: built.trimEnd(),
            reasoning: response.reasoning,
            toolTrace: response.toolTrace,
            artifact: response.artifact,
            streaming: false
          }
        : m
    )
    liveAnnouncement = built.trimEnd()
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

  function handleStop() {
    stopRequested = true
    activeStreamAbort?.abort()
    isStreaming = false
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
            resetConversation()
            toast('Conversación reiniciada')
          }}
        >
          <Trash size={15} weight="regular" />
          Limpiar
        </Button>
      {/if}
    </div>
  </header>

  <span class="sr-only" aria-live="polite" aria-atomic="true">
    {liveAnnouncement}
  </span>

  <section
    aria-label="Historial de conversación"
    aria-busy={isStreaming}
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

      {#if !isNearBottom && messages.length > 2}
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

  <footer
    class="sticky bottom-0 flex flex-col gap-2 bg-canvas/95 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm"
  >
    {#if errorMessage}
      <div role="alert">
        <Alert tone="danger" title="Revisa el mensaje">
          {errorMessage}
        </Alert>
      </div>
    {/if}

    <PromptInput
      bind:value={draft}
      bind:mode
      attachments={attachedPreviews}
      streaming={isStreaming}
      {listeningVoice}
      onSubmit={() => submitMessage()}
      onStop={handleStop}
      onFiles={handleFiles}
      onRemoveAttachment={removeAttachment}
      onToggleVoice={toggleVoiceDictation}
    />

    <p class="caption-5 text-center text-fg-muted">
      Conectado en tiempo real con {currentTenant.nombre}. Los cambios importantes siempre piden tu confirmación.
    </p>
  </footer>
</div>
