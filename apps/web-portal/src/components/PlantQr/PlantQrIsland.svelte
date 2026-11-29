<script lang="ts">
  import ArrowRight from 'phosphor-svelte/lib/ArrowRight'
  import CheckCircle from 'phosphor-svelte/lib/CheckCircle'
  import Clock from 'phosphor-svelte/lib/Clock'
  import Package from 'phosphor-svelte/lib/Package'
  import QrCode from 'phosphor-svelte/lib/QrCode'
  import { toast } from 'svelte-sonner'

  import { Alert } from '@/components/ui/alert'
  import { Badge } from '@/components/ui/badge'
  import { Button } from '@/components/ui/button'
  import { Card } from '@/components/ui/card'
  import { Progress } from '@/components/ui/progress'

  import { apiRequest } from '@/helpers/api-client'
  import { formatCurrencyPen } from '@/helpers/formatters'
  import {
    type PlantStationId,
    type WorkspaceOrder,
    loadTenantState,
    markOrderDelivered,
    mergeOrdersFromApi,
    updateOrderStationAndScans
  } from '@/helpers/workspace-store'

  import { DEFAULT_TENANT, TENANTS } from '@/constants/tenants'

  interface StationDef {
    id: PlantStationId
    label: string
    hint: string
    apiCode: string
  }

  interface ApiOrderRow {
    id: string
    numeroOrden: string
    clienteNombre: string
    estado: string
    cantidadPrendas: number
    totalMonto: number | string
    saldoMonto: number | string
    observaciones?: string
    fechaPrometidaSla?: string
    updatedAt?: string
  }

  const STATIONS: StationDef[] = [
    {
      id: 'RECEPCION',
      label: 'Recepción',
      hint: 'Etiquetado inicial e ingreso a planta',
      apiCode: 'INGRESO'
    },
    {
      id: 'PRETRATAMIENTO',
      label: 'Pretratamiento',
      hint: 'Desmanchado en frío y revisión textil',
      apiCode: 'INGRESO'
    },
    {
      id: 'LAVADO',
      label: 'Lavado',
      hint: 'Ciclo de lavado y secado controlado',
      apiCode: 'LAVADO'
    },
    {
      id: 'PLANCHADO',
      label: 'Planchado',
      hint: 'Vaporizado, prensa y acabado fino',
      apiCode: 'QC_OK'
    },
    {
      id: 'CONTROL_CALIDAD',
      label: 'Control de calidad',
      hint: 'Verificación de lote completo sin faltantes',
      apiCode: 'QC_OK'
    },
    {
      id: 'LISTO_ANAQUEL',
      label: 'Listo en anaquel',
      hint: 'Empacado y notificado para recojo',
      apiCode: 'ANAQUEL'
    }
  ]

  let tenantId = $state(DEFAULT_TENANT.id)
  let orders = $state<WorkspaceOrder[]>([])
  let selectedStation = $state<PlantStationId>('LAVADO')
  let selectedOrderCode = $state('')
  let qrInput = $state('')
  let scanFeedback = $state<{
    tone: 'ok' | 'warn' | 'danger'
    text: string
  } | null>(null)
  let submitting = $state(false)

  const currentTenant = $derived(
    TENANTS.find(t => t.id === tenantId) ?? DEFAULT_TENANT
  )

  const activeOrders = $derived(
    orders.filter(o => o.etapa !== 'Anulado' && o.etapa !== 'Entregado')
  )

  const currentStationDef = $derived(
    STATIONS.find(s => s.id === selectedStation) ?? STATIONS[0]
  )

  const ordersInStation = $derived(
    activeOrders.filter(o => o.station === selectedStation)
  )

  const activeOrder = $derived(
    ordersInStation.find(o => o.codigo === selectedOrderCode) ??
      ordersInStation[0] ??
      null
  )

  const nextStationDef = $derived.by(() => {
    const idx = STATIONS.findIndex(s => s.id === selectedStation)

    return idx >= 0 && idx < STATIONS.length - 1 ? STATIONS[idx + 1] : null
  })

  const scannedCount = $derived(activeOrder?.scannedCodes.length ?? 0)
  const totalGarments = $derived(activeOrder?.prendas ?? 0)
  const isComplete = $derived(
    activeOrder !== null && scannedCount >= totalGarments
  )

  function mapBackendStatusToStation(estado: string): {
    station: PlantStationId
    etapa: WorkspaceOrder['etapa']
  } {
    if (estado === 'LISTA_ANAQUEL') {
      return { station: 'LISTO_ANAQUEL', etapa: 'Listo en anaquel' }
    }

    if (estado === 'ENTREGADA') {
      return { station: 'LISTO_ANAQUEL', etapa: 'Entregado' }
    }

    if (estado === 'ANULADA') {
      return { station: 'RECEPCION', etapa: 'Anulado' }
    }

    if (estado === 'EN_PLANTA') {
      return { station: 'LAVADO', etapa: 'Lavado' }
    }

    if (estado === 'QC_REPROCESO') {
      return { station: 'CONTROL_CALIDAD', etapa: 'Control de calidad' }
    }

    return { station: 'RECEPCION', etapa: 'Recepción' }
  }

  function refreshFromStore(tid: string, autoPickStation = false) {
    const loaded = loadTenantState(tid).orders

    orders = loaded

    const inCurrent = loaded.filter(
      o =>
        o.station === selectedStation &&
        o.etapa !== 'Anulado' &&
        o.etapa !== 'Entregado'
    )

    if (inCurrent.length > 0) {
      if (!inCurrent.some(o => o.codigo === selectedOrderCode)) {
        selectedOrderCode = inCurrent[0].codigo
      }
    } else if (autoPickStation) {
      const firstPopulated = STATIONS.find(st =>
        loaded.some(
          o =>
            o.station === st.id &&
            o.etapa !== 'Anulado' &&
            o.etapa !== 'Entregado'
        )
      )

      if (firstPopulated) {
        selectedStation = firstPopulated.id
        selectedOrderCode =
          loaded.find(
            o =>
              o.station === firstPopulated.id &&
              o.etapa !== 'Anulado' &&
              o.etapa !== 'Entregado'
          )?.codigo ?? ''
      }
    }
  }

  async function hydrateFromApi(tid: string) {
    const res = await apiRequest<ApiOrderRow[]>('/api/v1/orders')

    if (!res.ok || !Array.isArray(res.data) || res.data.length === 0) {
      return
    }

    const mapped: WorkspaceOrder[] = res.data.map(row => {
      const stateInfo = mapBackendStatusToStation(row.estado)

      return {
        id: row.id,
        codigo: row.numeroOrden,
        cliente: row.clienteNombre,
        station: stateInfo.station,
        etapa: stateInfo.etapa,
        fechaPrometida: row.fechaPrometidaSla
          ? new Date(row.fechaPrometidaSla).toLocaleString('es-PE', {
              day: '2-digit',
              month: 'short',
              hour: '2-digit',
              minute: '2-digit'
            })
          : 'Mañana 18:00',
        totalPen: Number(row.totalMonto ?? 0),
        saldoPen: Number(row.saldoMonto ?? 0),
        prendas: Number(row.cantidadPrendas ?? 1),
        scannedCodes: [],
        notas: row.observaciones || 'Pedido sincronizado',
        updatedAt: row.updatedAt ?? new Date().toISOString()
      }
    })

    mergeOrdersFromApi(tid, mapped)
    refreshFromStore(tid, false)
  }

  $effect(() => {
    const saved = window.localStorage.getItem('aquaclean_tenant_id')
    const initialTid = saved ?? DEFAULT_TENANT.id

    tenantId = initialTid
    refreshFromStore(initialTid, true)
    void hydrateFromApi(initialTid)

    const onTenantChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ id: string }>).detail

      if (detail?.id) {
        tenantId = detail.id
        refreshFromStore(detail.id, true)
        void hydrateFromApi(detail.id)
      }
    }

    const onStoreUpdate = () => {
      refreshFromStore(tenantId, false)
    }

    window.addEventListener('aquaclean:tenant-change', onTenantChange)
    window.addEventListener('aquaclean:store-update', onStoreUpdate)

    return () => {
      window.removeEventListener('aquaclean:tenant-change', onTenantChange)
      window.removeEventListener('aquaclean:store-update', onStoreUpdate)
    }
  })

  function countForStation(stationId: PlantStationId): number {
    return activeOrders.filter(o => o.station === stationId).length
  }

  function selectStation(stationId: PlantStationId) {
    selectedStation = stationId
    scanFeedback = null
    qrInput = ''
    const first = activeOrders.find(o => o.station === stationId)

    selectedOrderCode = first?.codigo ?? ''
  }

  function selectOrder(code: string) {
    selectedOrderCode = code
    scanFeedback = null
    qrInput = ''
  }

  function nextSuggestedCode(): string {
    if (!activeOrder) {
      return ''
    }

    const num = activeOrder.codigo.slice(-4)
    const nextIdx = String(activeOrder.scannedCodes.length + 1).padStart(2, '0')

    return `QR-${num}-${nextIdx}`
  }

  async function registerScan(event?: SubmitEvent) {
    event?.preventDefault()

    if (!activeOrder) {
      return
    }

    if (isComplete) {
      scanFeedback = {
        tone: 'warn',
        text: `El pedido ${activeOrder.codigo} ya completó sus ${totalGarments} prendas en ${currentStationDef.label}.`
      }

      return
    }

    const code = (qrInput.trim() || nextSuggestedCode()).toUpperCase()

    if (activeOrder.scannedCodes.includes(code)) {
      scanFeedback = {
        tone: 'danger',
        text: `La prenda ${code} ya fue escaneada en esta estación. Ingresa el siguiente código.`
      }
      toast.error(`Código duplicado: ${code}`)

      return
    }

    submitting = true

    if (activeOrder.id) {
      const apiRes = await apiRequest(`/api/v1/orders/${activeOrder.id}/qr-scan`, {
        method: 'POST',
        body: JSON.stringify({
          codigo_qr: code,
          estacion: currentStationDef.apiCode
        })
      })

      if (!apiRes.ok && !apiRes.offlineFallback && apiRes.status === 403) {
        submitting = false
        scanFeedback = {
          tone: 'danger',
          text: apiRes.error ?? 'Tu perfil no tiene permisos para registrar este escaneo.'
        }

        return
      }
    }

    const updatedCodes = [...activeOrder.scannedCodes, code]

    updateOrderStationAndScans(
      tenantId,
      activeOrder.codigo,
      activeOrder.station,
      updatedCodes
    )

    qrInput = ''
    submitting = false

    const completedNow = updatedCodes.length >= activeOrder.prendas

    scanFeedback = {
      tone: 'ok',
      text: completedNow
        ? `Lote completo (${updatedCodes.length}/${activeOrder.prendas}) en ${currentStationDef.label}. Listo para avanzar de estación.`
        : `Prenda ${code} registrada (${updatedCodes.length}/${activeOrder.prendas}).`
    }

    toast.success(`Escaneo ${code} registrado`, {
      description: `${activeOrder.codigo} · ${currentStationDef.label}`
    })
  }

  function advanceOrderToNextStation() {
    if (!activeOrder || !nextStationDef) {
      return
    }

    const movedCode = activeOrder.codigo
    const targetStation = nextStationDef

    selectedStation = targetStation.id
    selectedOrderCode = movedCode
    updateOrderStationAndScans(
      tenantId,
      movedCode,
      targetStation.id,
      targetStation.id === 'LISTO_ANAQUEL' ? activeOrder.scannedCodes : []
    )

    scanFeedback = {
      tone: 'ok',
      text: `${movedCode} avanzó a ${targetStation.label}. El cambio ya se refleja en el Asistente.`
    }
    toast.success(`${movedCode} enviado a ${targetStation.label}`, {
      description:
        targetStation.id === 'LISTO_ANAQUEL'
          ? 'Notificación de pedido listo emitida al cliente.'
          : 'Escaneo reiniciado para la nueva estación.'
    })
  }

  function completeDelivery() {
    if (!activeOrder) {
      return
    }

    const code = activeOrder.codigo
    const saldo = activeOrder.saldoPen

    markOrderDelivered(tenantId, code)
    scanFeedback = {
      tone: 'ok',
      text: `${code} entregado conforme al cliente${saldo > 0 ? ` con cobro de ${formatCurrencyPen(saldo)}` : ''}.`
    }
    toast.success(`Pedido ${code} entregado y cerrado`)
  }
</script>

<div class="flex flex-col gap-6">
  <header class="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
    <div class="flex flex-col gap-0.5">
      <h1 class="heading-4 text-fg-primary">Control en planta</h1>
      <p class="body-6 text-fg-secondary">
        Selecciona una estación para ver sus pedidos activos, escanear cada prenda y avanzar el lote sincronizado con Chat y POS.
      </p>
    </div>
    <Badge variant="neutral">{currentTenant.nombre}</Badge>
  </header>

  <section aria-label="Estaciones de planta" class="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
    {#each STATIONS as station (station.id)}
      {@const count = countForStation(station.id)}
      {@const active = selectedStation === station.id}
      <button
        type="button"
        onclick={() => selectStation(station.id)}
        aria-pressed={active}
        class={[
          'flex min-w-0 cursor-pointer flex-col gap-1.5 rounded-2xl border p-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
          active
            ? 'border-accent bg-accent/14 text-fg-primary'
            : 'border-border-subtle bg-surface text-fg-secondary hover:bg-hover hover:text-fg-primary'
        ]}
      >
        <div class="flex min-w-0 items-center justify-between gap-2">
          <span class="title-4 truncate">{station.label}</span>
          <Badge variant={count > 0 ? (active ? 'agent' : 'neutral') : 'neutral'} class="shrink-0 px-1.5 py-0">
            {count}
          </Badge>
        </div>
        <span class="caption-5 line-clamp-1 text-fg-muted">{station.hint}</span>
      </button>
    {/each}
  </section>

  <div class="grid grid-cols-1 gap-6 lg:grid-cols-12">
    <section class="flex flex-col gap-3 lg:col-span-4" aria-label="Cola de pedidos en estación">
      <div class="flex items-center justify-between">
        <h2 class="title-3 text-fg-primary">
          En {currentStationDef.label}
        </h2>
        <span class="caption-5 font-mono text-fg-muted">
          {ordersInStation.length} {ordersInStation.length === 1 ? 'pedido' : 'pedidos'}
        </span>
      </div>

      {#if ordersInStation.length === 0}
        <Card class="flex flex-col items-center gap-3 p-6 text-center">
          <Package size={24} class="text-fg-muted" />
          <p class="body-5 text-fg-primary">Sin pedidos en esta estación</p>
          <p class="caption-5 text-fg-muted">
            Registra un pedido en Recepción y caja o avanza un lote completado.
          </p>
          <a
            href="/pos"
            class="button-sm inline-flex items-center gap-1.5 rounded-full border border-border-subtle bg-elevated px-4 py-2 text-fg-primary hover:bg-hover"
          >
            Ir a Recepción y caja
            <ArrowRight size={14} />
          </a>
        </Card>
      {:else}
        <div class="flex flex-col gap-2.5">
          {#each ordersInStation as item (item.codigo)}
            {@const selected = activeOrder?.codigo === item.codigo}
            {@const done = item.scannedCodes.length >= item.prendas}
            <button
              type="button"
              aria-pressed={selected}
              onclick={() => selectOrder(item.codigo)}
              class={[
                'flex min-w-0 cursor-pointer flex-col gap-2 rounded-2xl border p-4 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                selected
                  ? 'border-accent bg-elevated text-fg-primary'
                  : 'border-border-subtle bg-surface text-fg-secondary hover:bg-hover'
              ]}
            >
              <div class="flex items-center justify-between gap-2">
                <span class="title-4 truncate font-mono text-fg-primary">
                  {item.codigo}
                </span>
                <Badge variant={done ? 'ok' : 'neutral'} class="shrink-0">
                  {item.scannedCodes.length}/{item.prendas}
                </Badge>
              </div>
              <span class="body-6 truncate text-fg-primary">{item.cliente}</span>
              <span class="caption-5 flex items-center gap-1 truncate text-fg-muted">
                <Clock size={12} class="shrink-0" />
                Entrega: {item.fechaPrometida}
              </span>
            </button>
          {/each}
        </div>
      {/if}
    </section>

    <section class="flex flex-col gap-4 lg:col-span-8" aria-label="Escaneo de prendas">
      {#if activeOrder}
        <Card class="flex flex-col gap-5 p-5 sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-3">
            <div class="flex min-w-0 flex-col gap-1">
              <div class="flex flex-wrap items-center gap-2">
                <h2 class="heading-5 font-mono text-fg-primary">{activeOrder.codigo}</h2>
                <Badge variant={isComplete ? 'ok' : 'agent'}>
                  {currentStationDef.label}
                </Badge>
              </div>
              <p class="body-6 break-words text-fg-secondary">
                {activeOrder.cliente} · {activeOrder.notas ?? 'Pedido registrado'}
              </p>
            </div>
            <span class="caption-5 font-mono text-fg-muted">
              Entrega: {activeOrder.fechaPrometida}
            </span>
          </div>

          <div class="flex flex-col gap-2 rounded-xl border border-border-subtle bg-elevated p-4">
            <div class="flex items-center justify-between">
              <span class="title-4 text-fg-primary">
                Progreso en {currentStationDef.label}
              </span>
              <span class="title-4 font-mono tabular-nums text-fg-primary">
                {scannedCount} / {totalGarments} prendas
              </span>
            </div>
            <Progress value={scannedCount} max={Math.max(1, totalGarments)} />
          </div>

          <form onsubmit={registerScan} class="flex flex-col gap-3 sm:flex-row">
            <label for="qr-code-input" class="sr-only">
              Código QR de la prenda
            </label>
            <input
              id="qr-code-input"
              type="text"
              bind:value={qrInput}
              disabled={isComplete}
              placeholder={isComplete
                ? 'Lote completo en esta estación'
                : `Ej. ${nextSuggestedCode()} (vacío para autogenerar)`}
              class="font-mono h-11 flex-1 rounded-xl border border-border-subtle bg-elevated px-3.5 text-base text-fg-primary placeholder:text-fg-muted sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50"
            />
            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={submitting || isComplete}
            >
              <QrCode size={17} />
              {isComplete ? 'Lote completo' : 'Registrar escaneo'}
            </Button>
          </form>

          {#if isComplete && nextStationDef}
            <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-status-ok/35 bg-status-ok/10 p-4">
              <div class="flex items-center gap-2.5">
                <CheckCircle size={20} weight="fill" class="shrink-0 text-status-ok" />
                <div class="flex flex-col">
                  <span class="title-4 text-fg-primary">
                    Todas las prendas verificadas
                  </span>
                  <span class="caption-5 text-fg-secondary">
                    Envía este pedido a {nextStationDef.label} para continuar el proceso.
                  </span>
                </div>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onclick={advanceOrderToNextStation}
              >
                Avanzar a {nextStationDef.label}
                <ArrowRight size={14} weight="bold" />
              </Button>
            </div>
          {:else if isComplete && selectedStation === 'LISTO_ANAQUEL'}
            <div class="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-status-ok/35 bg-status-ok/10 p-4">
              <div class="flex items-center gap-2.5">
                <CheckCircle size={20} weight="fill" class="shrink-0 text-status-ok" />
                <div class="flex flex-col">
                  <span class="title-4 text-fg-primary">
                    Listo para entrega en mostrador
                  </span>
                  <span class="caption-5 text-fg-secondary">
                    {activeOrder.saldoPen > 0
                      ? `Saldo por cobrar al entregar: ${formatCurrencyPen(activeOrder.saldoPen)}`
                      : 'Pedido pagado completamente, listo para entrega conforme.'}
                  </span>
                </div>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onclick={completeDelivery}
              >
                Entregar y cerrar
                <CheckCircle size={14} weight="bold" />
              </Button>
            </div>
          {/if}

          {#if scanFeedback}
            <Alert tone={scanFeedback.tone} title="Estado del escaneo">
              {scanFeedback.text}
            </Alert>
          {/if}

          <div class="flex flex-col gap-2">
            <span class="title-4 text-fg-primary">Etiquetas verificadas</span>
            {#if activeOrder.scannedCodes.length === 0}
              <p class="caption-5 text-fg-muted">
                Aún no se escanean prendas en {currentStationDef.label}.
              </p>
            {:else}
              <div class="flex flex-wrap gap-2">
                {#each activeOrder.scannedCodes as code (code)}
                  <Badge variant="ok" class="font-mono">
                    <CheckCircle size={12} weight="fill" />
                    {code}
                  </Badge>
                {/each}
              </div>
            {/if}
          </div>
        </Card>
      {:else}
        <Card class="flex flex-col items-center justify-center gap-3 p-10 text-center">
          <QrCode size={28} class="text-fg-muted" />
          <h2 class="title-3 text-fg-primary">Selecciona una estación con pedidos</h2>
          <p class="body-6 text-fg-secondary">
            Puedes elegir cualquiera de las 6 estaciones arriba o registrar un nuevo pedido en mostrador.
          </p>
          <a
            href="/pos"
            class="button-sm inline-flex items-center gap-1.5 rounded-full bg-accent px-4 py-2 text-white hover:brightness-110"
          >
            Ir a Recepción y caja
            <ArrowRight size={14} weight="bold" />
          </a>
        </Card>
      {/if}
    </section>
  </div>
</div>
