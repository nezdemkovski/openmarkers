FROM oven/bun:1.3.10-alpine AS base
WORKDIR /app

# Install dependencies
FROM base AS deps
COPY package.json bun.lock turbo.json ./
COPY packages/db/package.json packages/db/
COPY packages/mcp-server/package.json packages/mcp-server/
COPY packages/web/package.json packages/web/
RUN bun install --frozen-lockfile

# Build frontend
FROM deps AS build
COPY . .
ARG VITE_AUTH_ISSUER
ARG VITE_AUTH_CLIENT_ID
ENV VITE_AUTH_ISSUER=$VITE_AUTH_ISSUER
ENV VITE_AUTH_CLIENT_ID=$VITE_AUTH_CLIENT_ID
RUN bun run build

# Production
FROM base
RUN addgroup -g 1001 -S appuser && adduser -S appuser -u 1001
COPY --from=build /app /app
ENV NODE_ENV=production
USER appuser
EXPOSE 3000
CMD ["bun", "packages/web/src/server.ts"]
