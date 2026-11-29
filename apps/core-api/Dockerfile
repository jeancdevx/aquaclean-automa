FROM node:22.23.5-alpine3.24@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS builder
WORKDIR /app

RUN apk add --no-cache openssl=3.5.9-r1 && corepack enable

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/core-api/package.json apps/core-api/
COPY apps/web-portal/package.json apps/web-portal/
RUN pnpm install --filter @aquaclean/core-api --frozen-lockfile

COPY apps/core-api apps/core-api
WORKDIR /app/apps/core-api
RUN pnpm run prisma:generate && pnpm run build

FROM node:22.23.5-alpine3.24@sha256:1314fb30ec37592d5845e5a160d522c0e680972aa534549940b8d73bde88481a AS runner
WORKDIR /app/apps/core-api
ENV NODE_ENV=production

RUN apk add --no-cache openssl=3.5.9-r1

COPY --from=builder /app/node_modules /app/node_modules
COPY --from=builder /app/apps/core-api/node_modules ./node_modules
COPY --from=builder /app/apps/core-api/dist ./dist
COPY --from=builder /app/apps/core-api/package.json ./package.json

EXPOSE 3000
CMD ["node", "dist/main.js"]
