FROM node:22.23.5-alpine3.24@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS builder
WORKDIR /app

RUN corepack enable

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/core-api/package.json apps/core-api/
COPY apps/web-portal/package.json apps/web-portal/
RUN pnpm install --filter @aquaclean/web-portal --frozen-lockfile

COPY apps/web-portal apps/web-portal
WORKDIR /app/apps/web-portal
RUN ASTRO_TELEMETRY_DISABLED=1 pnpm run build

FROM node:22.23.5-alpine3.24@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS runner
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
