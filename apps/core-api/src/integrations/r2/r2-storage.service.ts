import { randomUUID } from 'crypto'

import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { BadRequestException, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'audio/webm',
  'audio/mpeg',
  'application/pdf'
])

@Injectable()
export class R2StorageService {
  private readonly client: S3Client

  private readonly bucket: string

  constructor(private readonly config: ConfigService) {
    this.bucket = this.config.get<string>('r2BucketName', 'aquaclean-media')

    this.client = new S3Client({
      region: 'auto',
      endpoint: this.config.get<string>('r2Endpoint'),
      credentials: {
        accessKeyId: this.config.get<string>('r2AccessKeyId', ''),
        secretAccessKey: this.config.get<string>('r2SecretAccessKey', '')
      }
    })
  }

  buildTenantKey(tenantId: string, stage: string, ext: string): string {
    const safeStage = stage.replace(/[^a-z0-9_-]/gi, '').toLowerCase()
    const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase() || 'bin'

    return `tenants/${tenantId}/${safeStage}/${randomUUID()}.${safeExt}`
  }

  async createPresignedUploadUrl(
    tenantId: string,
    stage: string,
    mimeType: string,
    ext: string
  ): Promise<{ objectKey: string; uploadUrl: string; expiresIn: number }> {
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new BadRequestException(
        `Tipo de archivo no permitido: ${mimeType}.`
      )
    }

    const objectKey = this.buildTenantKey(tenantId, stage, ext)
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: objectKey,
      ContentType: mimeType
    })
    const expiresIn = 300
    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn })

    return { objectKey, uploadUrl, expiresIn }
  }

  async createPresignedReadUrl(
    tenantId: string,
    objectKey: string
  ): Promise<string> {
    if (!objectKey.startsWith(`tenants/${tenantId}/`)) {
      throw new BadRequestException(
        'El objeto solicitado no pertenece al tenant autenticado.'
      )
    }

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: objectKey
    })

    return getSignedUrl(this.client, command, { expiresIn: 600 })
  }
}
