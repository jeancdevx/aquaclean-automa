export interface AppConfig {
  port: number
  databaseUrl: string
  jwtSecret: string
  jwtExpiresIn: string
  n8nWebhookE2Url: string
  n8nWebhookNotifyUrl: string
  agentRuntimeUrl: string
  r2Endpoint: string
  r2AccessKeyId: string
  r2SecretAccessKey: string
  r2BucketName: string
}

export const loadConfig = (): AppConfig => ({
  port: Number(process.env.CORE_API_PORT ?? 3000),
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgresql://aquaclean_app:aquaclean_app_dev@localhost:5432/aquaclean',
  jwtSecret:
    process.env.JWT_SECRET ??
    'dev_only_jwt_secret_change_in_production_32chars',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
  n8nWebhookE2Url:
    process.env.N8N_WEBHOOK_E2_URL ??
    'http://n8n-engine:5678/webhook/v1/ordenes-detalle',
  n8nWebhookNotifyUrl:
    process.env.N8N_WEBHOOK_NOTIFY_URL ??
    'http://n8n-engine:5678/webhook/v1/notificaciones',
  agentRuntimeUrl: process.env.AGENT_RUNTIME_URL ?? 'http://agent-runtime:8000',
  r2Endpoint:
    process.env.R2_ENDPOINT ?? 'https://placeholder.r2.cloudflarestorage.com',
  r2AccessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
  r2SecretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
  r2BucketName: process.env.R2_BUCKET_NAME ?? 'aquaclean-media'
})
