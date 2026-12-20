FROM node:22-alpine AS build
WORKDIR /app

COPY package.json bun.lock ./
COPY apps/platform/package.json ./apps/platform/
COPY apps/marketing/package.json ./apps/marketing/
COPY apps/private-document-scanner/package.json ./apps/private-document-scanner/

RUN npm install --legacy-peer-deps

COPY . .
RUN npm run build

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=8080
ENV HOST=0.0.0.0

COPY --from=build /app/package.json ./
COPY --from=build /app/apps/platform/build ./apps/platform/build
COPY --from=build /app/apps/platform/server ./apps/platform/server
COPY --from=build /app/scripts/gcp ./scripts/gcp
COPY --from=build /app/database/migrations ./database/migrations

USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1

CMD ["node", "apps/platform/server/gcp-server.mjs"]
