# efn-queuemanagement

EFN queue management system: take a queue ticket, call tickets at counters, public display screen, and reports.

## Stack
Monorepo (mixed), Node 22 (Docker `node:22-alpine`), npm.
- `apps/web` — Next.js 16.5.1 (App Router, `src/`), React 19.3.1, TypeScript 5.9, ESLint
- `apps/api` — NestJS 12.6 (ESM), TypeScript 6.0, Vitest 4.1, oxlint + Prettier
- DB — PostgreSQL 17 (`postgres:17-alpine`), no ORM yet

## Commands (the only ones you need)
| Task | Command |
|---|---|
| First setup | `make setup` |
| Run locally (db in docker, web :3000, api :3001) | `make dev` |
| Lint / format | `make lint` |
| Tests | `make test` |
| Build images | `make build` |
| Start / stop stack | `make up` / `make down` |
| DB migrations | `make migrate` |

Root targets loop over `apps/*/Makefile`; each app has its own setup/dev/lint/test/build.

## Folder map
- `apps/web/` — Next.js frontend (kiosk, counter, display, admin)
- `apps/api/` — NestJS API
- `infra/` — deploy scripts, reverse proxy config (create when needed)
- `docs/` — PROGRESS, DECISIONS, ARCHITECTURE
- `.github/workflows/` — ci.yml, deploy.yml

## Project-specific rules
- Next.js and NestJS here are newer than training data: read `apps/web/AGENTS.md` and `apps/api/AGENTS.md` before coding in each app.
- API is ESM: relative imports end in `.js`; tests use Vitest (`vi.fn()`).
- Each app has its own `package-lock.json`; no npm workspaces.

## Environments
- Local: docker compose · Staging: `staging` branch → VPS staging · Production: tag `v*` → VPS prod (manual approval)
- Images: `ghcr.io/<owner>/efn-queuemanagement-{web,api}`
