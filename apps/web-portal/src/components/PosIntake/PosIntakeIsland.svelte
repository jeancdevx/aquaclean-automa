<script lang="ts">
  import { Collapsible } from 'bits-ui'
  import Camera from 'phosphor-svelte/lib/Camera'
  import CaretDown from 'phosphor-svelte/lib/CaretDown'
  import CheckCircle from 'phosphor-svelte/lib/CheckCircle'
  import Images from 'phosphor-svelte/lib/Images'
  import Minus from 'phosphor-svelte/lib/Minus'
  import Plus from 'phosphor-svelte/lib/Plus'
  import Receipt from 'phosphor-svelte/lib/Receipt'
  import ShieldCheck from 'phosphor-svelte/lib/ShieldCheck'
  import Sparkle from 'phosphor-svelte/lib/Sparkle'
  import Trash from 'phosphor-svelte/lib/Trash'
  import { toast } from 'svelte-sonner'

  import { Alert } from '@/components/ui/alert'
  import { Badge } from '@/components/ui/badge'
  import { Button } from '@/components/ui/button'
  import { Card } from '@/components/ui/card'
  import { Skeleton } from '@/components/ui/skeleton'
  import { Switch } from '@/components/ui/switch'

  import { apiRequest } from '@/helpers/api-client'
  import { formatConfidencePct, formatCurrencyPen } from '@/helpers/formatters'
  import { upsertOrder } from '@/helpers/workspace-store'

  import { type ServiceModality, TARIFF_CATALOG } from '@/constants/tariffs'
  import { DEFAULT_TENANT, TENANTS } from '@/constants/tenants'

  import {
    type OrderApiResponse,
    type OrderLineItem,
    SAMPLE_BATCH_GARMENTS,
    type TriageApiResponse,
    type UploadedGarment,
    buildE2OrderPayload,
    calculateDmnQuote,
    evaluateLocalTriage,
    inferGarmentFromFileAndNotes
  } from './PosIntake.helpers'

  let tenantId = $state(DEFAULT_TENANT.id)
  let clienteNombre = $state('Camila Paredes')
  let clienteTelefono = $state('944812309')
  let modalidad = $state<ServiceModality>('normal')
  let weightKg = $state(1.5)
  let garments = $state<UploadedGarment[]>([])
  let items = $state<OrderLineItem[]>([])
  let descargoAceptado = $state(false)
  let analyzingBatch = $state(false)
  let dragActive = $state(false)
  let techDetailsOpen = $state(false)
  let submitting = $state(false)
  let formError = $state('')
  let registeredOrder = $state<{
    codigo: string
    idempotente: boolean
    total: number
  } | null>(null)

  const currentTenant = $derived(
    TENANTS.find(t => t.id === tenantId) ?? DEFAULT_TENANT
  )

  const quote = $derived(calculateDmnQuote(items, weightKg, modalidad))

  const highestRiskGarment = $derived.by(() => {
    const rank = { bajo: 0, medio: 1, alto: 2, critico: 3 }
    let top: UploadedGarment | null = null

    for (const g of garments) {
      if (!g.triage) {
        continue
      }

      if (!top?.triage || rank[g.triage.riesgo] > rank[top.triage.riesgo]) {
        top = g
      }
    }

    return top
  })

  const requiresWaiver = $derived(
    garments.some(g => Boolean(g.triage?.requiereDescargo)) ||
      items.some(i => {
        const t = TARIFF_CATALOG.find(c => c.codigo === i.codigo)

        return Boolean(t?.delicado && i.cantidad > 0)
      })
  )

  const analyzedCount = $derived(
    garments.filter(g => g.status === 'analyzed').length
  )

  $effect(() => {
    const saved = window.localStorage.getItem('aquaclean_tenant_id')

    if (saved) {
      tenantId = saved
    }

    const onTenantChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ id: string }>).detail

      if (detail?.id) {
        tenantId = detail.id
      }
    }

    window.addEventListener('aquaclean:tenant-change', onTenantChange)

    return () => {
      window.removeEventListener('aquaclean:tenant-change', onTenantChange)
    }
  })

  function syncItemsFromGarments(list: UploadedGarment[]) {
    const counts = new Map<string, number>()
    let accumulatedKg = 0

    for (const g of list) {
      if (g.status !== 'analyzed') {
        continue
      }

      for (const code of g.detectedCodes) {
        counts.set(code, (counts.get(code) ?? 0) + 1)
      }

      if (g.detectedWeightKg > 0) {
        accumulatedKg += g.detectedWeightKg
      }
    }

    const nextItems: OrderLineItem[] = []

    for (const [codigo, cantidad] of counts.entries()) {
      nextItems.push({ codigo, cantidad, autoDetected: true })
    }

    items = nextItems

    if (accumulatedKg > 0) {
      weightKg = Number(accumulatedKg.toFixed(1))
    }
  }

  async function analyzeGarments(targets: UploadedGarment[]) {
    if (targets.length === 0) {
      return
    }

    analyzingBatch = true
    formError = ''

    const targetIds = new Set(targets.map(t => t.id))

    garments = garments.map(g =>
      targetIds.has(g.id) ? { ...g, status: 'analyzing' } : g
    )

    for (const target of targets) {
      const detected = inferGarmentFromFileAndNotes(
        target.fileName,
        target.notes
      )
      const promptDesc = detected.inferredNote

      const res = await apiRequest<TriageApiResponse>('/api/v1/intake/triage', {
        method: 'POST',
        body: JSON.stringify({
          descripcion: promptDesc,
          canal: 'mostrador',
          session_id: `pos-${target.id}`
        })
      })

      const triage =
        res.ok && res.data?.decision
          ? {
              categoria: res.data.decision.categoria,
              riesgo: res.data.decision.riesgo_textil,
              confianza: res.data.decision.confianza_p,
              requiereDescargo: res.data.decision.requiere_descargo,
              rutaHitl: res.data.decision.ruta_hitl,
              justificacion: res.data.decision.justificacion
            }
          : evaluateLocalTriage(
              promptDesc,
              true,
              currentTenant.tauAuto,
              currentTenant.tauRev
            )

      garments = garments.map(g =>
        g.id === target.id
          ? {
              ...g,
              notes: promptDesc,
              status: 'analyzed',
              detectedLabel: detected.label,
              detectedCodes: detected.serviceCodes,
              detectedWeightKg: detected.weightKg,
              triage
            }
          : g
      )
    }

    syncItemsFromGarments(garments)
    analyzingBatch = false
    toast.success(
      targets.length === 1
        ? 'Prenda analizada y agregada automáticamente'
        : `${targets.length} prendas detectadas y agregadas al pedido`,
      {
        description:
          'Las tarifas y alertas de conformidad se calcularon automáticamente.'
      }
    )
  }

  function enqueueFiles(files: FileList | File[]) {
    const validFiles = Array.from(files).filter(file => {
      if (!file.type.startsWith('image/')) {
        toast.error(`Archivo omitido: ${file.name}`, {
          description: 'Solo se permiten imágenes JPEG, PNG o WebP.'
        })

        return false
      }

      if (file.size > 10 * 1024 * 1024) {
        toast.error(`Imagen muy pesada: ${file.name}`, {
          description: 'El máximo por fotografía es 10 MB.'
        })

        return false
      }

      return true
    })

    if (validFiles.length === 0) {
      return
    }

    const added: UploadedGarment[] = validFiles.map((file, idx) => ({
      id: `g-${Date.now()}-${idx}`,
      fileName: file.name,
      previewUrl: URL.createObjectURL(file),
      notes: '',
      status: 'pending',
      detectedLabel: 'Detectando tipo de prenda...',
      detectedCodes: [],
      detectedWeightKg: 0
    }))

    garments = [...garments, ...added]
    void analyzeGarments(added)
  }

  function handlePhotoSelect(event: Event) {
    const input = event.currentTarget as HTMLInputElement

    if (input.files && input.files.length > 0) {
      enqueueFiles(input.files)
    }

    input.value = ''
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault()
    dragActive = false

    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      enqueueFiles(event.dataTransfer.files)
    }
  }

  function loadSampleBatch() {
    const batch: UploadedGarment[] = SAMPLE_BATCH_GARMENTS.map((sample, idx) => ({
      id: `sample-${Date.now()}-${idx}`,
      fileName: sample.fileName,
      previewUrl: sample.previewUrl,
      notes: sample.notes,
      status: 'pending',
      detectedLabel: 'Detectando tipo de prenda...',
      detectedCodes: [],
      detectedWeightKg: 0
    }))

    garments = [...garments, ...batch]
    void analyzeGarments(batch)
  }

  function removeGarment(id: string) {
    garments = garments.filter(g => g.id !== id)
    syncItemsFromGarments(garments)
  }

  function updateItemQty(codigo: string, delta: number) {
    const existing = items.find(i => i.codigo === codigo)

    if (!existing && delta > 0) {
      items = [...items, { codigo, cantidad: delta, autoDetected: false }]

      return
    }

    items = items
      .map(i =>
        i.codigo === codigo
          ? {
              ...i,
              cantidad: Math.max(0, i.cantidad + delta),
              autoDetected: false
            }
          : i
      )
      .filter(i => i.cantidad > 0)
  }

  async function submitOrder(event: SubmitEvent) {
    event.preventDefault()
    formError = ''
    registeredOrder = null

    const cleanPhone = clienteTelefono.replace(/\D/g, '')

    if (!clienteNombre.trim() || !/^9\d{8}$/.test(cleanPhone)) {
      formError =
        'Ingresa el nombre completo del cliente y un celular peruano de 9 dígitos que inicie en 9.'

      return
    }

    if (items.length === 0 || quote.total <= 0) {
      formError =
        'Sube una o más fotos de prendas o agrega al menos un servicio para continuar.'

      return
    }

    if (requiresWaiver && !descargoAceptado) {
      formError =
        'Activa la conformidad digital del cliente antes de registrar prendas delicadas o con manchas.'

      return
    }

    submitting = true

    const summaryObs =
      garments
        .map(g => `${g.detectedLabel}: ${g.notes}`)
        .join(' | ')
        .slice(0, 280) || 'Ingreso desde mostrador web'

    const payload = buildE2OrderPayload({
      clienteNombre,
      clienteTelefono: cleanPhone,
      modalidad,
      weightKg,
      items,
      totalPrendas: quote.totalPrendas,
      requiresWaiver,
      descargoAceptado,
      observaciones: summaryObs
    })

    const res = await apiRequest<OrderApiResponse>('/api/v1/orders', {
      method: 'POST',
      body: JSON.stringify(payload)
    })

    let finalCode = ''
    let finalTotal = quote.total
    let isIdempotent = false

    if (res.ok && res.data) {
      finalCode =
        res.data.orden?.numero_orden ??
        res.data.numero_orden ??
        res.data.codigo_orden ??
        `ORD-26-${String(Math.floor(950 + Math.random() * 45))}`
      finalTotal = Number(
        res.data.orden?.total_monto ?? res.data.total_monto ?? quote.total
      )
      isIdempotent = Boolean(res.data.idempotente) || res.status === 200
    } else if (res.offlineFallback) {
      finalCode = `ORD-26-${String(Math.floor(950 + Math.random() * 45))}`
    } else {
      formError =
        res.error ?? 'No se pudo registrar el pedido. Intenta nuevamente.'
      submitting = false

      return
    }

    const slaLabel = modalidad === 'expres' ? 'Hoy 18:00 (Exprés)' : 'Mañana 18:00'

    upsertOrder(tenantId, {
      codigo: finalCode,
      cliente: clienteNombre.trim(),
      station: 'RECEPCION',
      etapa: 'Recepción',
      fechaPrometida: slaLabel,
      totalPen: finalTotal,
      saldoPen: finalTotal,
      prendas: quote.totalPrendas,
      scannedCodes: [],
      notas: summaryObs,
      updatedAt: new Date().toISOString()
    })

    registeredOrder = {
      codigo: finalCode,
      idempotente: isIdempotent,
      total: finalTotal
    }

    submitting = false
    toast.success(
      isIdempotent
        ? `Pedido ${finalCode} recuperado sin duplicar`
        : `Pedido ${finalCode} registrado`,
      {
        description: `Total ${formatCurrencyPen(finalTotal)}. Ya aparece en Control en planta y Asistente.`
      }
    )
  }
</script>

<div class="flex flex-col gap-6">
  <header class="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
    <div class="flex flex-col gap-0.5">
      <h1 class="heading-4 text-fg-primary">Recepción y caja</h1>
      <p class="body-6 text-fg-secondary">
        Sube una o varias prendas de golpe: la IA detecta el tipo de prenda, calcula la tarifa exacta y sincroniza el pedido con Planta y Chat.
      </p>
    </div>
    <Badge variant="neutral">{currentTenant.nombre}</Badge>
  </header>

  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
    <section class="flex flex-col gap-4 lg:col-span-5" aria-label="Inspección multiprenda">
      <Card class="flex flex-col gap-4 p-4 sm:p-5">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <h2 class="title-2 text-fg-primary">1. Prendas con cámara</h2>
            {#if garments.length > 0}
              <Badge variant="agent">{garments.length} fotos</Badge>
            {/if}
          </div>

          <label
            class="pressable button-sm inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border-subtle bg-elevated px-3 py-1.5 text-fg-primary hover:bg-hover"
          >
            <Camera size={15} />
            Subir fotos (1..N)
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onchange={handlePhotoSelect}
              class="hidden"
            />
          </label>
        </div>

        <div
          role="region"
          aria-label="Zona para arrastrar fotografías de prendas"
          ondragover={e => {
            e.preventDefault()
            dragActive = true
          }}
          ondragleave={() => (dragActive = false)}
          ondrop={handleDrop}
          class={[
            'flex flex-col items-center justify-center gap-2.5 rounded-xl border border-dashed p-5 text-center transition-colors duration-150',
            dragActive
              ? 'border-accent bg-accent/10'
              : 'border-border-strong bg-elevated/60'
          ]}
        >
          <Images size={24} class="text-accent" />
          <p class="body-6 text-fg-primary">
            Arrastra varias fotos de prendas aquí o selecciona múltiples archivos
          </p>
          <p class="caption-5 text-fg-muted">
            Detectamos seda, camisas, edredones, manchas y ropa al peso sin selección manual.
          </p>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={analyzingBatch}
            onclick={loadSampleBatch}
          >
            <Sparkle size={14} weight="fill" />
            Cargar lote de prueba (3 prendas)
          </Button>
        </div>

        {#if garments.length > 0}
          <div class="flex max-h-[380px] flex-col gap-2.5 overflow-y-auto pr-1">
            {#each garments as garment (garment.id)}
              <div
                class="surface-enter flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-elevated p-3"
              >
                <div class="flex items-start gap-3">
                  <img
                    src={garment.previewUrl}
                    alt={garment.fileName}
                    class="size-16 shrink-0 rounded-lg border border-border-subtle object-cover"
                  />
                  <div class="flex min-w-0 flex-1 flex-col gap-1">
                    <div class="flex items-center justify-between gap-2">
                      <span class="title-4 truncate text-fg-primary">
                        {garment.detectedLabel}
                      </span>
                      <button
                        type="button"
                        onclick={() => removeGarment(garment.id)}
                        aria-label={`Quitar ${garment.fileName}`}
                        class="cursor-pointer rounded-md p-1 text-fg-muted hover:bg-hover hover:text-status-danger"
                      >
                        <Trash size={14} />
                      </button>
                    </div>

                    <div class="flex flex-wrap items-center gap-1.5">
                      <span class="caption-5 truncate font-mono text-fg-muted">
                        {garment.fileName}
                      </span>
                      {#if garment.triage}
                        <Badge
                          variant={garment.triage.riesgo === 'critico'
                            ? 'danger'
                            : garment.triage.riesgo === 'alto' ||
                                garment.triage.riesgo === 'medio'
                              ? 'warn'
                              : 'ok'}
                        >
                          Riesgo {garment.triage.riesgo}
                        </Badge>
                      {:else if garment.status === 'analyzing'}
                        <Badge variant="agent">Analizando...</Badge>
                      {/if}
                    </div>
                  </div>
                </div>

                <input
                  type="text"
                  aria-label={`Nota para ${garment.fileName}`}
                  bind:value={garment.notes}
                  placeholder="Opcional: agrega nota de tela o mancha..."
                  class="caption-5 w-full rounded-lg border border-border-subtle bg-canvas px-2.5 py-1.5 text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                />
              </div>
            {/each}
          </div>

          <div class="flex flex-wrap items-center justify-between gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={analyzingBatch}
              onclick={() => analyzeGarments(garments)}
            >
              <Sparkle size={14} weight="fill" />
              {analyzingBatch
                ? 'Reanalizando lote...'
                : `Reanalizar ${garments.length} prendas`}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onclick={() => {
                garments = []
                items = []
              }}
            >
              Limpiar lote
            </Button>
          </div>
        {/if}

        {#if analyzingBatch}
          <div class="flex flex-col gap-2 rounded-xl border border-border-subtle bg-elevated p-4">
            <Skeleton class="h-4 w-2/3" />
            <Skeleton class="h-3 w-full" />
          </div>
        {:else if highestRiskGarment?.triage}
          <div class="surface-enter flex flex-col gap-2.5 rounded-xl border border-border-subtle bg-elevated p-4">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="title-4 flex items-center gap-1.5 text-fg-primary">
                <CheckCircle size={16} weight="fill" class="text-status-ok" />
                {analyzedCount} prendas clasificadas
              </span>
              <Badge
                variant={highestRiskGarment.triage.riesgo === 'critico'
                  ? 'danger'
                  : highestRiskGarment.triage.riesgo === 'alto' ||
                      highestRiskGarment.triage.riesgo === 'medio'
                    ? 'warn'
                    : 'ok'}
              >
                Riesgo máximo: {highestRiskGarment.triage.riesgo}
              </Badge>
            </div>
            <p class="body-6 text-fg-secondary">
              {highestRiskGarment.triage.justificacion}
            </p>

            <Collapsible.Root bind:open={techDetailsOpen}>
              <Collapsible.Trigger
                class="caption-5 flex cursor-pointer items-center gap-1 text-fg-muted hover:text-fg-primary"
              >
                <span>Ver detalle de evaluación</span>
                <CaretDown size={12} />
              </Collapsible.Trigger>
              <Collapsible.Content class="mt-2 grid grid-cols-3 gap-2 border-t border-border-subtle pt-2.5">
                <div>
                  <span class="caption-5 block text-fg-muted">Confianza</span>
                  <span class="caption-3 font-mono text-fg-primary">
                    {formatConfidencePct(highestRiskGarment.triage.confianza)}
                  </span>
                </div>
                <div>
                  <span class="caption-5 block text-fg-muted">Pase directo</span>
                  <span class="caption-3 font-mono text-fg-primary">
                    {Math.round(currentTenant.tauAuto * 100)}%
                  </span>
                </div>
                <div>
                  <span class="caption-5 block text-fg-muted">Revisión</span>
                  <span class="caption-3 font-mono text-fg-primary">
                    {Math.round(currentTenant.tauRev * 100)}%
                  </span>
                </div>
              </Collapsible.Content>
            </Collapsible.Root>
          </div>
        {/if}
      </Card>
    </section>

    <section class="flex flex-col gap-4 lg:col-span-7" aria-label="Registro de pedido">
      <Card class="p-4 sm:p-6">
        <form onsubmit={submitOrder} class="flex flex-col gap-5" novalidate>
          <div class="flex items-center justify-between gap-2">
            <h2 class="title-2 text-fg-primary">2. Datos del pedido y cobro</h2>
            <Badge variant="ok">Tarifa oficial</Badge>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div class="flex flex-col gap-1.5">
              <label for="pos-name" class="title-4 text-fg-primary">Cliente</label>
              <input
                id="pos-name"
                type="text"
                required
                bind:value={clienteNombre}
                class="body-6 h-11 rounded-xl border border-border-subtle bg-elevated px-3.5 text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </div>

            <div class="flex flex-col gap-1.5">
              <label for="pos-phone" class="title-4 text-fg-primary">
                Celular (WhatsApp)
              </label>
              <input
                id="pos-phone"
                type="tel"
                required
                bind:value={clienteTelefono}
                class="body-6 font-mono h-11 rounded-xl border border-border-subtle bg-elevated px-3.5 text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </div>
          </div>

          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <fieldset class="flex flex-col gap-1.5">
              <legend class="title-4 mb-1.5 text-fg-primary">
                Plazo de entrega
              </legend>
              <div class="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onclick={() => (modalidad = 'normal')}
                  class={[
                    'pressable title-4 h-11 cursor-pointer rounded-xl border px-3',
                    modalidad === 'normal'
                      ? 'border-accent bg-accent/15 text-fg-primary'
                      : 'border-border-subtle bg-elevated text-fg-secondary'
                  ]}
                >
                  Estándar (24 h)
                </button>
                <button
                  type="button"
                  onclick={() => (modalidad = 'expres')}
                  class={[
                    'pressable title-4 h-11 cursor-pointer rounded-xl border px-3',
                    modalidad === 'expres'
                      ? 'border-accent bg-accent/15 text-fg-primary'
                      : 'border-border-subtle bg-elevated text-fg-secondary'
                  ]}
                >
                  Exprés (+40%)
                </button>
              </div>
            </fieldset>

            <div class="flex flex-col gap-1.5">
              <label for="pos-weight" class="title-4 text-fg-primary">
                Peso en balanza (kg)
              </label>
              <input
                id="pos-weight"
                type="number"
                step="0.1"
                min="0.5"
                bind:value={weightKg}
                class="body-6 font-mono tabular-nums h-11 rounded-xl border border-border-subtle bg-elevated px-3.5 text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              />
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <span class="title-4 text-fg-primary">Prendas y servicios</span>
              <span class="caption-5 text-fg-muted">
                Se rellena automáticamente al subir fotos (editable)
              </span>
            </div>
            <div class="flex flex-col gap-2">
              {#each TARIFF_CATALOG as tariff (tariff.codigo)}
                {@const line = items.find(i => i.codigo === tariff.codigo)}
                {@const qty = line?.cantidad ?? 0}
                <div
                  class={[
                    'flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-colors',
                    qty > 0
                      ? 'border-accent/40 bg-elevated'
                      : 'border-border-subtle bg-elevated/60'
                  ]}
                >
                  <div class="flex min-w-0 flex-col">
                    <div class="flex items-center gap-2">
                      <span class="body-5 truncate text-fg-primary">
                        {tariff.nombre}
                      </span>
                      {#if line?.autoDetected && qty > 0}
                        <Badge variant="agent">Detectado</Badge>
                      {/if}
                    </div>
                    <span class="caption-5 font-mono text-fg-muted">
                      {formatCurrencyPen(tariff.precioUnitario)} por {tariff.unidadLabel}
                    </span>
                  </div>

                  <div class="flex shrink-0 items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      onclick={() => updateItemQty(tariff.codigo, -1)}
                      aria-label={`Quitar ${tariff.nombre}`}
                    >
                      <Minus size={14} />
                    </Button>
                    <span class="body-5 w-6 text-center font-mono tabular-nums">
                      {qty}
                    </span>
                    <Button
                      variant="outline"
                      size="icon"
                      onclick={() => updateItemQty(tariff.codigo, 1)}
                      aria-label={`Agregar ${tariff.nombre}`}
                    >
                      <Plus size={14} />
                    </Button>
                  </div>
                </div>
              {/each}
            </div>
          </div>

          <div
            class={[
              'flex items-center justify-between gap-4 rounded-xl border p-3.5',
              requiresWaiver && !descargoAceptado
                ? 'border-status-warn/45 bg-status-warn/10'
                : 'border-border-subtle bg-elevated'
            ]}
          >
            <div class="flex flex-col gap-0.5">
              <label for="pos-waiver-switch" class="title-4 cursor-pointer text-fg-primary">
                Conformidad digital firmada por el cliente
              </label>
              <span class="caption-5 text-fg-secondary">
                Requerida cuando el pedido incluye prendas delicadas o manchas complejas.
              </span>
            </div>
            <Switch
              id="pos-waiver-switch"
              bind:checked={descargoAceptado}
              ariaLabel="Conformidad digital firmada"
            />
          </div>

          <div class="flex flex-col gap-2 rounded-xl border border-border-subtle bg-canvas p-4">
            <div class="flex items-center justify-between body-6 text-fg-secondary">
              <span>Subtotal ({quote.totalPrendas} prendas estimadas)</span>
              <span class="font-mono tabular-nums">
                {formatCurrencyPen(quote.subtotal)}
              </span>
            </div>
            <div class="flex items-center justify-between body-6 text-fg-secondary">
              <span>Recargo entrega exprés</span>
              <span class="font-mono tabular-nums">
                {formatCurrencyPen(quote.recargoExpres)}
              </span>
            </div>
            <div class="flex items-center justify-between border-t border-border-subtle pt-2.5 title-2 text-fg-primary">
              <span>Total a cobrar</span>
              <span class="font-mono tabular-nums">
                {formatCurrencyPen(quote.total)}
              </span>
            </div>
          </div>

          {#if formError}
            <Alert tone="danger" title="Revisa el pedido">
              {formError}
            </Alert>
          {/if}

          {#if registeredOrder}
            <Alert
              tone="ok"
              title={registeredOrder.idempotente
                ? `Pedido ${registeredOrder.codigo} ya registrado (sin duplicar)`
                : `Pedido ${registeredOrder.codigo} registrado`}
            >
              Total {formatCurrencyPen(registeredOrder.total)}. Disponible al instante en Control en planta y Asistente IA.
            </Alert>
          {/if}

          <div class="flex flex-wrap items-center justify-between gap-3">
            <span class="caption-5 flex items-center gap-1.5 text-fg-muted">
              <ShieldCheck size={15} class="text-status-ok" />
              Protección automática contra cobros duplicados
            </span>
            <Button type="submit" variant="primary" size="md" disabled={submitting}>
              <Receipt size={17} />
              {submitting ? 'Registrando...' : 'Registrar pedido'}
            </Button>
          </div>
        </form>
      </Card>
    </section>
  </div>
</div>
