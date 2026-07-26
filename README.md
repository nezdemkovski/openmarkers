# OpenMarkers

Open-source biomarker tracker with a Bun backend, Postgres database, and MCP server for AI agent access. The React SPA visualizes blood test / lab results over time using Recharts, fetching data from an authenticated API.

## Quick Start

```bash
bun install
bun run dev        # starts API server + Vite frontend
```

Open http://localhost:5173

### Environment Setup

Copy the example env files and fill in your database and auth credentials:

```bash
cp .env.example .env                          # for drizzle-kit commands
cp packages/web/.env.example packages/web/.env # for API server + frontend
```

Required variables in `packages/web/.env`:
- `DATABASE_URL` — Postgres connection string
- `AUTH_ISSUER` — OpenMarkers realm issuer
- `AUTH_CLIENT_ID` — public OpenMarkers application client id
- `AUTH_MCP_RESOURCE` — MCP audience, `https://openmarkers.app/mcp` in production
- `AUTH_SERVICE_CLIENT_ID` / `AUTH_SERVICE_CLIENT_SECRET` — backend connection with billing usage write permission
- `VITE_AUTH_ISSUER` / `VITE_AUTH_CLIENT_ID` — browser build-time realm configuration

Push the schema to your database:

```bash
bun run db:push
```

## Architecture

Monorepo with three packages:

- **`packages/db`** — Drizzle ORM schema, CRUD functions, analytics, bio age, i18n (en/cs/ru/is)
- **`packages/mcp-server`** — 25 MCP tools wrapping db functions
- **`packages/web`** — React SPA + Bun HTTP server (API routes + static files)

Auth is handled by `@nezdemkovski/auth`. The browser uses OAuth 2.1 Authorization
Code with PKCE, the API validates application access tokens, and MCP validates
its own resource audience while accepting dynamically registered clients.
AI credit mutations use a separate least-privilege backend connection.

## MCP Tools

The MCP server exposes 25 tools for managing profiles, biomarkers, results,
and analytics. The production endpoint is:

```text
https://openmarkers.app/mcp
```

Local development uses:

```text
http://localhost:3000/mcp
```

OpenMarkers is the OAuth protected resource server. It advertises:

- protected resource metadata at `/.well-known/oauth-protected-resource`
- authorization server issuer from `AUTH_ISSUER`
- Bearer token validation through `@nezdemkovski/auth/server`

The authorization server must allow `https://openmarkers.app/mcp` as a valid
OAuth token audience/resource. In the homelab auth admin UI this means enabling
OAuth Provider and Dynamic Client Registration for the OpenMarkers realm.

### MCP Client Integration

For clients that support remote MCP through OAuth, use the production endpoint:

```text
https://openmarkers.app/mcp
```

For Codex, configure it through `mcp-remote`:

```json
{
  "openmarkers": {
    "command": "npx",
    "args": ["-y", "mcp-remote", "https://openmarkers.app/mcp"]
  }
}
```

The first run opens the shared auth consent screen. After approval,
`mcp-remote` stores OAuth tokens locally and reconnects without another
browser prompt until the token needs refresh.

### Importing Lab Reports

Upload a PDF or paste lab results text into Claude Code. Claude will:
1. Call `get_schema` to learn all biomarker IDs and categories
2. Map your lab test names to biomarker IDs
3. Use `add_result` or `import_profile_data` to store the data

## Deployment

Production deployment uses Docker images and the Helm chart in
`charts/openmarkers`:

```bash
docker build \
  --build-arg VITE_AUTH_ISSUER=https://auth.nezdemkovski.cloud/api/openmarkers \
  --build-arg VITE_AUTH_CLIENT_ID=replace-with-openmarkers-app-client-id \
  -t ghcr.io/nezdemkovski/openmarkers:1.0.0 .

helm lint charts/openmarkers
helm template openmarkers charts/openmarkers --namespace openmarkers
```

The `Dockerfile` runs a multi-stage Alpine build. Kubernetes runtime settings
are owned by the Helm chart.

## Commands

| Command | Description |
|---------|-------------|
| `bun run dev` | Start Vite dev server + API server (Turborepo) |
| `bun run build` | Production build (outputs to `packages/web/dist/`) |
| `bun run format` | Format all packages with Prettier |
| `bun run db:push` | Push Drizzle schema to Postgres |
| `bun run db:generate` | Generate Drizzle migrations |
| `bun run db:migrate` | Run Drizzle migrations |
| `bun run db:studio` | Open Drizzle Studio |

## Helm Chart

The Kubernetes chart lives in `charts/openmarkers` and was scaffolded with
`helm create`.

```bash
helm lint charts/openmarkers
helm template openmarkers charts/openmarkers --namespace openmarkers
```

The chart expects a secret named `openmarkers-env` by default with:

- `DATABASE_URL`
- `AUTH_SERVICE_CLIENT_ID`
- `AUTH_SERVICE_CLIENT_SECRET`

The browser auth endpoint is compiled into the frontend at image build time, so
build images with:

```bash
docker build \
  --build-arg VITE_AUTH_ISSUER=https://auth.nezdemkovski.cloud/api/openmarkers \
  --build-arg VITE_AUTH_CLIENT_ID=replace-with-openmarkers-app-client-id \
  -t ghcr.io/nezdemkovski/openmarkers:1.0.0 .
```

On push to `master`, `.github/workflows/publish-helm-chart.yml` publishes the
chart to:

```text
oci://ghcr.io/nezdemkovski/charts/openmarkers
```
