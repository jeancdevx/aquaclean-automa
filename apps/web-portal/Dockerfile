FROM node:22-alpine AS builder
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/web-portal/package.json apps/web-portal/
RUN pnpm install --filter @aquaclean/web-portal --frozen-lockfile=false

COPY apps/web-portal apps/web-portal
WORKDIR /app/apps/web-portal
RUN ASTRO_TELEMETRY_DISABLED=1 pnpm run build

FROM node:22-alpine AS runner
WORKDIR /app/apps/web-portal
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4321

COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/apps/web-portal/node_modules ./node_modules
COPY --from=builder /app/apps/web-portal/dist ./dist
COPY --from=builder /app/apps/web-portal/package.json ./package.json

EXPOSE 4321
CMD ["node", "./dist/server/entry.mjs"]
