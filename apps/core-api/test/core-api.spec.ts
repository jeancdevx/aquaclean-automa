import { ExecutionContext, ForbiddenException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Reflector } from '@nestjs/core'
import { describe, expect, it } from 'vitest'

import { MetricsService } from '@/core/telemetry/metrics.service'

import { RolesGuard } from '@/common/guards/roles.guard'

import { R2StorageService } from '@/integrations/r2/r2-storage.service'

describe('core-api security and multitenant guards', () => {
  it('enforces tenant prefix isolation on Cloudflare R2 keys', async () => {
    const config = new ConfigService({
      r2BucketName: 'aquaclean-media',
      r2Endpoint: 'https://demo.r2.cloudflarestorage.com',
      r2AccessKeyId: 'test',
      r2SecretAccessKey: 'test'
    })
    const r2 = new R2StorageService(config)
    const key = r2.buildTenantKey('TEN-LAVA01', 'intake', 'jpg')

    expect(key.startsWith('tenants/TEN-LAVA01/intake/')).toBe(true)

    await expect(
      r2.createPresignedReadUrl('TEN-LAVA01', 'tenants/TEN-LAVA02/intake/a.jpg')
    ).rejects.toThrow('no pertenece a la empresa autenticada')

    await expect(
      r2.createPresignedReadUrl(
        'TEN-LAVA01',
        'tenants/TEN-LAVA01/../TEN-LAVA02/intake/a.jpg'
      )
    ).rejects.toThrow('no es válida')
  })

  it('rejects disallowed MIME types and mismatched extensions on presign', async () => {
    const config = new ConfigService({
      r2BucketName: 'aquaclean-media',
      r2Endpoint: 'https://demo.r2.cloudflarestorage.com',
      r2AccessKeyId: 'test',
      r2SecretAccessKey: 'test'
    })
    const r2 = new R2StorageService(config)

    await expect(
      r2.createPresignedUploadUrl(
        'TEN-LAVA01',
        'intake',
        'application/x-msdownload',
        'exe'
      )
    ).rejects.toThrow('Tipo de archivo no permitido')

    const normalized = await r2.createPresignedUploadUrl(
      'TEN-LAVA01',
      'intake',
      'image/jpeg',
      'png'
    )

    expect(normalized.objectKey.endsWith('.jpg')).toBe(true)

    await expect(
      r2.createPresignedUploadUrl('TEN-LAVA01', '../other', 'image/jpeg', 'jpg')
    ).rejects.toThrow('Etapa multimedia no válida')
  })

  it('blocks unauthorized roles in RolesGuard', () => {
    const reflector = {
      getAllAndOverride: () => ['TENANT_ADMIN']
    } as unknown as Reflector
    const guard = new RolesGuard(reflector)
    const ctx = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({
        getRequest: () => ({
          user: { role: 'CLIENT', tenantId: 'TEN-LAVA01' }
        })
      })
    } as unknown as ExecutionContext

    expect(() => guard.canActivate(ctx)).toThrow(ForbiddenException)
  })

  it('exposes Prometheus metrics for E2 orders', async () => {
    const metrics = new MetricsService()

    metrics.e2OrdersTotal.inc({ tenant_id: 'TEN-LAVA01', status: '201' })

    const body = await metrics.scrape()

    expect(body).toContain('aquaclean_e2_orders_total')
    expect(body).toContain('TEN-LAVA01')
  })
})
