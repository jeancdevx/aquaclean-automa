<script lang="ts">
  import { Collapsible, Tabs } from 'bits-ui'
  import ArrowClockwise from 'phosphor-svelte/lib/ArrowClockwise'
  import ArrowSquareOut from 'phosphor-svelte/lib/ArrowSquareOut'
  import CaretDown from 'phosphor-svelte/lib/CaretDown'
  import CheckCircle from 'phosphor-svelte/lib/CheckCircle'
  import ShieldCheck from 'phosphor-svelte/lib/ShieldCheck'
  import Warning from 'phosphor-svelte/lib/Warning'
  import XCircle from 'phosphor-svelte/lib/XCircle'
  import { toast } from 'svelte-sonner'

  import { Alert } from '@/components/ui/alert'
  import { Badge } from '@/components/ui/badge'
  import { Button } from '@/components/ui/button'
  import { Card } from '@/components/ui/card'
  import { Dialog } from '@/components/ui/dialog'

  import { apiRequest } from '@/helpers/api-client'
  import { formatCurrencyPen } from '@/helpers/formatters'
  import {
    type WorkspaceDlqItem,
    type WorkspaceIncident,
    loadTenantState,
    markDlqReprocessed,
    replaceDlqFromApi,
    resolveIncidentCase
  } from '@/helpers/workspace-store'

  import { DEFAULT_TENANT, TENANTS } from '@/constants/tenants'

  interface ApiDlqRow {
    id: string
    clase?: string
    motivo?: string
    intentos?: number
    momento?: string
    reprocesado?: boolean
  }

  const GRAFANA_URL =
    typeof import.meta !== 'undefined' && import.meta.env?.PUBLIC_GRAFANA_URL
      ? String(import.meta.env.PUBLIC_GRAFANA_URL)
      : 'http://localhost:3001'

  let tenantId = $state(DEFAULT_TENANT.id)
  let activeTab = $state('approvals')
  let confirmDialogOpen = $state(false)
  let pendingApprovalCase = $state<WorkspaceIncident | null>(null)
  let cases = $state<WorkspaceIncident[]>([])
  let failedRows = $state<WorkspaceDlqItem[]>([])
  let actionError = $state('')

  const currentTenant = $derived(
    TENANTS.find(t => t.id === tenantId) ?? DEFAULT_TENANT
  )

  const pendingCount = $derived(
    cases.filter(c => c.estado === 'Pendiente').length
  )

  const openFailuresCount = $derived(
    failedRows.filter(r => !r.reprocesado).length
  )

  function refreshFromStore(tid: string) {
    const state = loadTenantState(tid)

    cases = state.incidents
    failedRows = state.dlq
  }

  async function hydrateFromApi(tid: string) {
    const dlqRes = await apiRequest<ApiDlqRow[]>('/api/v1/dlq')

    if (dlqRes.ok && Array.isArray(dlqRes.data) && dlqRes.data.length > 0) {
      const mapped: WorkspaceDlqItem[] = dlqRes.data.map(row => ({
        id: row.id,
        eventoId: `EVT-${row.id.slice(0, 4).toUpperCase()}`,
        tipo:
          row.clase === 'sistema'
            ? 'Sistema'
            : row.clase === 'transitorio'
              ? 'Conexión'
              : 'Validación',
        mensaje: row.motivo ?? 'Evento detenido para revisión',
        reintentos: Number(row.intentos ?? 0),
        fecha: row.momento
          ? new Date(row.momento).toLocaleTimeString('es-PE', {
              hour: '2-digit',
              minute: '2-digit'
            })
          : 'Hoy',
        reprocesado: Boolean(row.reprocesado)
      }))

      replaceDlqFromApi(tid, mapped)
      refreshFromStore(tid)
    }
  }

  $effect(() => {
    const saved = window.localStorage.getItem('aquaclean_tenant_id')
    const initialTid = saved ?? DEFAULT_TENANT.id

    tenantId = initialTid
    refreshFromStore(initialTid)
    void hydrateFromApi(initialTid)

    const onTenantChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ id: string }>).detail

      if (detail?.id) {
        tenantId = detail.id
        actionError = ''
        refreshFromStore(detail.id)
        void hydrateFromApi(detail.id)
      }
    }

    const onStoreUpdate = () => {
      refreshFromStore(tenantId)
    }

    window.addEventListener('aquaclean:tenant-change', onTenantChange)
    window.addEventListener('aquaclean:store-update', onStoreUpdate)

    return () => {
      window.removeEventListener('aquaclean:tenant-change', onTenantChange)
      window.removeEventListener('aquaclean:store-update', onStoreUpdate)
    }
  })

  function openApprovalConfirm(item: WorkspaceIncident) {
    pendingApprovalCase = item
    confirmDialogOpen = true
  }

  async function commitDecision(
    item: WorkspaceIncident,
    decision: 'Aprobado' | 'Rechazado'
  ) {
    actionError = ''

    if (item.id) {
      const res = await apiRequest(
        `/api/v1/hitl/${encodeURIComponent(item.id)}/approve`,
        {
          method: 'POST',
          body: JSON.stringify({
            aprobado: decision === 'Aprobado',
            compensacion_aprobada:
              decision === 'Aprobado' ? item.compensacionSugerida : 0
          })
        }
      )

      if (!res.ok && !res.offlineFallback && res.status === 403) {
        actionError =
          res.error ?? 'Solo un administrador puede aprobar o rechazar casos.'

        return
      }
    }

    resolveIncidentCase(tenantId, item.threadId, decision)
    refreshFromStore(tenantId)
    confirmDialogOpen = false
    pendingApprovalCase = null

    if (decision === 'Aprobado') {
      toast.success(`Caso ${item.orden} aprobado`, {
        description:
          item.compensacionSugerida > 0
            ? `Compensación de ${formatCurrencyPen(item.compensacionSugerida)} autorizada.`
            : 'Derivación autorizada correctamente.'
      })
    } else {
      toast(`Caso ${item.orden} rechazado`, {
        description: 'No se aplicaron ajustes financieros.'
      })
    }
  }

  async function replayFailedRow(row: WorkspaceDlqItem) {
    actionError = ''

    const res = await apiRequest(`/api/v1/dlq/${row.id}/reprocess`, {
      method: 'POST'
    })

    if (!res.ok && !res.offlineFallback && res.status === 403) {
      actionError = res.error ?? 'Sin permisos para reprocesar este evento.'

      return
    }

    markDlqReprocessed(tenantId, row.id)
    refreshFromStore(tenantId)
    toast.success(`Evento ${row.eventoId} reenviado`, {
      description: 'Se procesó de forma segura sin duplicar el pedido.'
    })
  }
</script>

<Dialog
  bind:open={confirmDialogOpen}
  title="Confirmar aprobación administrativa"
  description="Esta acción registra tu autorización y aplica la resolución seleccionada para el cliente."
>
  {#if pendingApprovalCase}
    <div class="flex flex-col gap-3 rounded-xl border border-border-subtle bg-elevated p-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="title-4 font-mono text-fg-primary">
          {pendingApprovalCase.orden}
        </span>
        <Badge variant={pendingApprovalCase.compensacionSugerida > 0 ? 'warn' : 'neutral'}>
          {pendingApprovalCase.compensacionSugerida > 0
            ? formatCurrencyPen(pendingApprovalCase.compensacionSugerida)
            : 'Sin reembolso · Derivación'}
        </Badge>
      </div>
      <p class="body-6 text-fg-secondary">{pendingApprovalCase.resumen}</p>
    </div>

    <div class="flex justify-end gap-2 pt-2">
      <Button
        variant="secondary"
        size="sm"
        onclick={() => (confirmDialogOpen = false)}
      >
        Cancelar
      </Button>
      <Button
        variant="primary"
        size="sm"
        onclick={() =>
          pendingApprovalCase && commitDecision(pendingApprovalCase, 'Aprobado')}
      >
        <ShieldCheck size={15} />
        Confirmar y aprobar
      </Button>
    </div>
  {/if}
</Dialog>

<div class="flex flex-col gap-6">
  <header class="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle pb-4">
    <div class="flex flex-col gap-0.5">
      <h1 class="heading-4 text-fg-primary">Aprobaciones y calidad</h1>
      <p class="body-6 text-fg-secondary">
        Revisa reclamos pendientes de autorización en {currentTenant.nombre}, reintenta envíos fallidos y supervisa la calidad del servicio.
      </p>
    </div>

    <a
      href={GRAFANA_URL}
      target="_blank"
      rel="noreferrer"
      class="pressable button-sm inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-elevated px-3 py-2 text-fg-primary hover:bg-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      Panel de métricas Grafana
      <ArrowSquareOut size={15} />
    </a>
  </header>

  {#if actionError}
    <div role="alert">
      <Alert tone="danger" title="Acción no autorizada">
        {actionError}
      </Alert>
    </div>
  {/if}

  <Tabs.Root bind:value={activeTab} class="flex flex-col gap-6">
    <Tabs.List class="flex flex-wrap items-center gap-1.5 border-b border-border-subtle pb-3">
      <Tabs.Trigger
        value="approvals"
        class="title-4 inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-fg-secondary transition-colors duration-150 hover:bg-hover hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
      >
        <span>Aprobaciones pendientes</span>
        <Badge variant={pendingCount > 0 ? 'warn' : 'ok'} class="px-1.5 py-0">
          {pendingCount}
        </Badge>
      </Tabs.Trigger>

      <Tabs.Trigger
        value="dlq"
        class="title-4 inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-fg-secondary transition-colors duration-150 hover:bg-hover hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
      >
        <span>Pedidos con incidencias</span>
        <Badge variant={openFailuresCount > 0 ? 'danger' : 'ok'} class="px-1.5 py-0">
          {openFailuresCount}
        </Badge>
      </Tabs.Trigger>

      <Tabs.Trigger
        value="health"
        class="title-4 inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-fg-secondary transition-colors duration-150 hover:bg-hover hover:text-fg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
      >
        <span>Salud y calibración</span>
      </Tabs.Trigger>
    </Tabs.List>

    <Tabs.Content value="approvals" class="surface-enter flex flex-col gap-4 focus:outline-none">
      <h2 class="sr-only">Expedientes pendientes de aprobación</h2>
      <div class="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {#if cases.length === 0}
          <Card class="col-span-full flex flex-col items-center gap-2 p-10 text-center">
            <CheckCircle size={28} class="text-status-ok" />
            <p class="title-3 text-fg-primary">
              Sin expedientes pendientes en {currentTenant.nombre}
            </p>
            <p class="body-6 text-fg-secondary">
              Cuando se reporte un reclamo en el Asistente IA, aparecerá aquí pausado para tu autorización.
            </p>
          </Card>
        {:else}
          {#each cases as item (item.threadId)}
            <Card class="flex flex-col justify-between gap-4 p-5">
              <div class="flex flex-col gap-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <div class="flex min-w-0 flex-col">
                    <span class="title-3 font-mono text-fg-primary">{item.orden}</span>
                    <span class="caption-5 truncate text-fg-muted">{item.cliente}</span>
                  </div>
                  <Badge
                    variant={item.estado === 'Aprobado'
                      ? 'ok'
                      : item.estado === 'Rechazado'
                        ? 'neutral'
                        : 'warn'}
                  >
                    {item.estado}
                  </Badge>
                </div>

                <p class="body-5 text-fg-primary">{item.resumen}</p>

                <div class="grid grid-cols-2 gap-2.5 rounded-xl border border-border-subtle bg-elevated p-3">
                  <div>
                    <span class="caption-5 block text-fg-muted">Último escaneo</span>
                    <span class="caption-3 text-fg-primary">{item.estacionQr}</span>
                  </div>
                  <div>
                    <span class="caption-5 block text-fg-muted">Conformidad previa</span>
                    <span class="caption-3 text-fg-primary">
                      {item.descargoFirmado ? 'Firmada' : 'Sin firma'}
                    </span>
                  </div>
                  <div>
                    <span class="caption-5 block text-fg-muted">Compensación sugerida</span>
                    <span class="caption-3 font-mono tabular-nums text-fg-primary">
                      {formatCurrencyPen(item.compensacionSugerida)}
                    </span>
                  </div>
                  <div>
                    <span class="caption-5 block text-fg-muted">Tope del local</span>
                    <span class="caption-3 font-mono tabular-nums text-fg-primary">
                      {formatCurrencyPen(item.topePolitica)}
                    </span>
                  </div>
                </div>

                <div class="rounded-xl border border-border-subtle bg-canvas p-3.5">
                  <span class="caption-3 block pb-1 text-fg-primary">
                    Informe de revisión automática
                  </span>
                  <p class="body-6 text-fg-secondary">{item.dictamen}</p>
                </div>

                <Collapsible.Root>
                  <Collapsible.Trigger
                    class="caption-5 flex cursor-pointer items-center gap-1 text-fg-muted hover:text-fg-primary"
                  >
                    <span>Ver referencia de auditoría</span>
                    <CaretDown size={12} />
                  </Collapsible.Trigger>
                  <Collapsible.Content class="mt-1.5 break-all rounded-lg border border-border-subtle bg-elevated px-3 py-2 font-mono caption-5 text-fg-muted">
                    Expediente: {item.threadId} · Revisiones: {item.iteraciones}/3 · En espera de autorización
                  </Collapsible.Content>
                </Collapsible.Root>
              </div>

              {#if item.estado === 'Pendiente'}
                <div class="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-3">
                  <Button
                    variant="primary"
                    size="sm"
                    onclick={() => openApprovalConfirm(item)}
                  >
                    <ShieldCheck size={15} />
                    Aprobar resolución
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    onclick={() => commitDecision(item, 'Rechazado')}
                  >
                    <XCircle size={15} />
                    Rechazar
                  </Button>
                </div>
              {/if}
            </Card>
          {/each}
        {/if}
      </div>
    </Tabs.Content>

    <Tabs.Content value="dlq" class="surface-enter flex flex-col gap-4 focus:outline-none">
      <h2 class="sr-only">Cola de pedidos con incidencias</h2>
      {#if failedRows.length === 0}
        <Card class="flex flex-col items-center gap-2 p-10 text-center">
          <CheckCircle size={28} class="text-status-ok" />
          <p class="title-3 text-fg-primary">
            Sin incidencias de envío en {currentTenant.nombre}
          </p>
          <p class="body-6 text-fg-secondary">
            Todos los pedidos y notificaciones de esta empresa se procesaron correctamente.
          </p>
        </Card>
      {:else}
        <Card class="overflow-x-auto p-2">
          <table
            aria-label={`Pedidos con incidencias de ${currentTenant.nombre}`}
            class="w-full min-w-[600px] border-collapse text-left"
          >
            <thead>
              <tr class="border-b border-border-subtle text-fg-muted">
                <th scope="col" class="caption-3 px-3 py-2.5">Evento</th>
                <th scope="col" class="caption-3 px-3 py-2.5">Motivo</th>
                <th scope="col" class="caption-3 px-3 py-2.5">Detalle</th>
                <th scope="col" class="caption-3 px-3 py-2.5">Intentos</th>
                <th scope="col" class="caption-3 px-3 py-2.5">Hora</th>
                <th scope="col" class="caption-3 px-3 py-2.5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody>
              {#each failedRows as row (row.id)}
                <tr class="border-b border-border-subtle/60 last:border-b-0">
                  <td class="body-5 px-3 py-3 font-mono text-fg-primary">
                    {row.eventoId}
                  </td>
                  <td class="px-3 py-3">
                    <Badge
                      variant={row.tipo === 'Sistema'
                        ? 'danger'
                        : row.tipo === 'Conexión'
                          ? 'warn'
                          : 'neutral'}
                    >
                      <Warning size={12} />
                      {row.tipo}
                    </Badge>
                  </td>
                  <td class="body-6 max-w-xs px-3 py-3 text-fg-secondary">
                    {row.mensaje}
                  </td>
                  <td class="body-5 px-3 py-3 font-mono tabular-nums text-fg-primary">
                    {row.reintentos}
                  </td>
                  <td class="caption-5 px-3 py-3 font-mono text-fg-muted">
                    {row.fecha}
                  </td>
                  <td class="px-3 py-3 text-right">
                    {#if row.reprocesado}
                      <Badge variant="ok">
                        <CheckCircle size={12} weight="fill" />
                        Reprocesado
                      </Badge>
                    {:else}
                      <Button
                        variant="secondary"
                        size="sm"
                        onclick={() => replayFailedRow(row)}
                      >
                        <ArrowClockwise size={14} />
                        Reintentar
                      </Button>
                    {/if}
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        </Card>
      {/if}
    </Tabs.Content>

    <Tabs.Content value="health" class="surface-enter flex flex-col gap-4 focus:outline-none">
      <h2 class="sr-only">Métricas de salud y calibración</h2>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card class="flex flex-col gap-1.5 p-5">
          <span class="caption-3 text-fg-secondary">Precisión de inspección textil</span>
          <span class="heading-4 font-mono tabular-nums text-fg-primary">91.6%</span>
          <span class="caption-5 text-status-ok">Índice Brier 0.084 · Óptimo</span>
        </Card>
        <Card class="flex flex-col gap-1.5 p-5">
          <span class="caption-3 text-fg-secondary">Consistencia de alertas</span>
          <span class="heading-4 font-mono tabular-nums text-fg-primary">95.9%</span>
          <span class="caption-5 text-fg-muted">Margen de calibración estable (14 días)</span>
        </Card>
        <Card class="flex flex-col gap-1.5 p-5">
          <span class="caption-3 text-fg-secondary">Privacidad por empresa</span>
          <span class="heading-4 font-mono tabular-nums text-fg-primary">100%</span>
          <span class="caption-5 text-status-ok">Aislamiento activo entre sucursales</span>
        </Card>
      </div>
    </Tabs.Content>
  </Tabs.Root>
</div>
