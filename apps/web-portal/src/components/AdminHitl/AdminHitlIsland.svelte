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

  import { Badge } from '@/components/ui/badge'
  import { Button } from '@/components/ui/button'
  import { Card } from '@/components/ui/card'
  import { Dialog } from '@/components/ui/dialog'

  import { apiRequest } from '@/helpers/api-client'
  import { formatCurrencyPen } from '@/helpers/formatters'
  import {
    type WorkspaceIncident,
    loadTenantState,
    resolveIncidentCase
  } from '@/helpers/workspace-store'

  import { DEFAULT_TENANT, TENANTS } from '@/constants/tenants'

  interface FailedOrderRow {
    id: string
    eventoId: string
    tipo: 'Validación' | 'Conexión' | 'Sistema'
    mensaje: string
    reintentos: number
    fecha: string
    reprocesado: boolean
  }

  let tenantId = $state(DEFAULT_TENANT.id)
  let activeTab = $state('approvals')
  let confirmDialogOpen = $state(false)
  let pendingApprovalCase = $state<WorkspaceIncident | null>(null)
  let cases = $state<WorkspaceIncident[]>([])

  let failedRows = $state<FailedOrderRow[]>([
    {
      id: 'dlq-101',
      eventoId: 'EVT-9F2A',
      tipo: 'Validación',
      mensaje: 'Faltó confirmar el descargo digital para una prenda delicada.',
      reintentos: 0,
      fecha: 'Hoy 10:14',
      reprocesado: false
    },
    {
      id: 'dlq-102',
      eventoId: 'EVT-4B8D',
      tipo: 'Conexión',
      mensaje: 'El envío de WhatsApp expiró temporalmente tras 3 intentos.',
      reintentos: 3,
      fecha: 'Hoy 12:41',
      reprocesado: false
    }
  ])

  const currentTenant = $derived(
    TENANTS.find(t => t.id === tenantId) ?? DEFAULT_TENANT
  )

  const pendingCount = $derived(
    cases.filter(c => c.estado === 'Pendiente').length
  )

  const openFailuresCount = $derived(
    failedRows.filter(r => !r.reprocesado).length
  )

  function refreshCases(tid: string) {
    cases = loadTenantState(tid).incidents
  }

  $effect(() => {
    const saved = window.localStorage.getItem('aquaclean_tenant_id')
    const initialTid = saved ?? DEFAULT_TENANT.id

    tenantId = initialTid
    refreshCases(initialTid)

    const onTenantChange = (ev: Event) => {
      const detail = (ev as CustomEvent<{ id: string }>).detail

      if (detail?.id) {
        tenantId = detail.id
        refreshCases(detail.id)
      }
    }

    const onStoreUpdate = () => {
      refreshCases(tenantId)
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
    await apiRequest(`/api/v1/hitl/${encodeURIComponent(item.threadId)}/approve`, {
      method: 'POST',
      body: JSON.stringify({
        aprobado: decision === 'Aprobado',
        compensacion_aprobada:
          decision === 'Aprobado' ? item.compensacionSugerida : 0
      })
    })

    resolveIncidentCase(tenantId, item.threadId, decision)
    refreshCases(tenantId)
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

  async function replayFailedRow(row: FailedOrderRow) {
    await apiRequest(`/api/v1/dlq/${row.id}/reprocess`, { method: 'POST' })
    failedRows = failedRows.map(r =>
      r.id === row.id ? { ...r, reprocesado: true } : r
    )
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
      <div class="flex items-center justify-between">
        <span class="title-4 font-mono text-fg-primary">
          {pendingApprovalCase.orden}
        </span>
        <Badge variant="warn">
          {formatCurrencyPen(pendingApprovalCase.compensacionSugerida)}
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
      href="http://localhost:3001"
      target="_blank"
      rel="noreferrer"
      class="pressable button-sm inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-elevated px-3 py-2 text-fg-primary hover:bg-hover"
    >
      Panel de métricas Grafana
      <ArrowSquareOut size={15} />
    </a>
  </header>

  <Tabs.Root bind:value={activeTab} class="flex flex-col gap-6">
    <Tabs.List class="flex flex-wrap items-center gap-1.5 border-b border-border-subtle pb-3">
      <Tabs.Trigger
        value="approvals"
        class="title-4 inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-fg-secondary transition-colors duration-150 hover:bg-hover hover:text-fg-primary data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
      >
        <span>Aprobaciones pendientes</span>
        <Badge variant={pendingCount > 0 ? 'warn' : 'ok'} class="px-1.5 py-0">
          {pendingCount}
        </Badge>
      </Tabs.Trigger>

      <Tabs.Trigger
        value="dlq"
        class="title-4 inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-fg-secondary transition-colors duration-150 hover:bg-hover hover:text-fg-primary data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
      >
        <span>Pedidos con incidencias</span>
        <Badge variant={openFailuresCount > 0 ? 'danger' : 'ok'} class="px-1.5 py-0">
          {openFailuresCount}
        </Badge>
      </Tabs.Trigger>

      <Tabs.Trigger
        value="health"
        class="title-4 inline-flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2 text-fg-secondary transition-colors duration-150 hover:bg-hover hover:text-fg-primary data-[state=active]:bg-elevated data-[state=active]:text-fg-primary"
      >
        <span>Salud y calibración</span>
      </Tabs.Trigger>
    </Tabs.List>

    <Tabs.Content value="approvals" class="surface-enter grid grid-cols-1 gap-4 lg:grid-cols-2">
      {#if cases.length === 0}
        <Card class="col-span-full flex flex-col items-center gap-2 p-10 text-center">
          <CheckCircle size={28} class="text-status-ok" />
          <p class="title-3 text-fg-primary">Sin expedientes pendientes en {currentTenant.nombre}</p>
          <p class="body-6 text-fg-secondary">
            Cuando se reporte un reclamo en el Asistente IA, aparecerá aquí pausado para tu autorización.
          </p>
        </Card>
      {:else}
        {#each cases as item (item.threadId)}
          <Card class="flex flex-col justify-between gap-4 p-5">
            <div class="flex flex-col gap-3">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="flex flex-col">
                  <span class="title-3 font-mono text-fg-primary">{item.orden}</span>
                  <span class="caption-5 text-fg-muted">{item.cliente}</span>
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
                <Collapsible.Content class="mt-1.5 rounded-lg border border-border-subtle bg-elevated px-3 py-2 font-mono caption-5 text-fg-muted">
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
    </Tabs.Content>

    <Tabs.Content value="dlq" class="surface-enter">
      <Card class="overflow-x-auto p-2">
        <table class="w-full min-w-[600px] border-collapse text-left">
          <thead>
            <tr class="border-b border-border-subtle text-fg-muted">
              <th class="caption-3 px-3 py-2.5">Evento</th>
              <th class="caption-3 px-3 py-2.5">Motivo</th>
              <th class="caption-3 px-3 py-2.5">Detalle</th>
              <th class="caption-3 px-3 py-2.5">Intentos</th>
              <th class="caption-3 px-3 py-2.5">Hora</th>
              <th class="caption-3 px-3 py-2.5 text-right">Acción</th>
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
    </Tabs.Content>

    <Tabs.Content value="health" class="surface-enter grid grid-cols-1 gap-4 sm:grid-cols-3">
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
    </Tabs.Content>
  </Tabs.Root>
</div>
