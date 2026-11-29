import { randomUUID } from 'crypto'

import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import {
  BadRequestException,
  Injectable,
  OnModuleDestroy
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

const MIME_TO_EXTENSIONS: Record<string, string[]> = {
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
  'image/webp': ['webp'],
  'audio/webm': ['webm'],
  'audio/mpeg': ['mp3'],
  'application/pdf': ['pdf']
}

const ALLOWED_STAGES = new Set(['intake', 'qc', 'incidencia', 'chat'])

@Injectable()
export class R2StorageService implements OnModuleDestroy {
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

  onModuleDestroy(): void {
    this.client.destroy()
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
    const allowedExts = MIME_TO_EXTENSIONS[mimeType]

    if (!allowedExts) {
      throw new BadRequestException(
        `Tipo de archivo no permitido: ${mimeType}.`
      )
    }

    const safeStage = stage.toLowerCase()

    if (!ALLOWED_STAGES.has(safeStage)) {
      throw new BadRequestException(`Etapa multimedia no válida: ${stage}.`)
    }

    const safeExt = ext.replace(/[^a-z0-9]/gi, '').toLowerCase()
    const resolvedExt = allowedExts.includes(safeExt) ? safeExt : allowedExts[0]

    const objectKey = this.buildTenantKey(tenantId, safeStage, resolvedExt)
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
    const safeKeyPattern = new RegExp(
      `^tenants/${tenantId}/(intake|qc|incidencia|chat)/[a-zA-Z0-9._-]+\\.[a-z0-9]{1,8}$`
    )

    if (
      objectKey.includes('..') ||
      objectKey.includes('\\') ||
      objectKey.includes('%') ||
      !safeKeyPattern.test(objectKey)
    ) {
      throw new BadRequestException(
        'La ruta del objeto solicitado no es válida o no pertenece a la empresa autenticada.'
      )
    }

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: objectKey
    })

    return getSignedUrl(this.client, command, { expiresIn: 600 })
  }
}
