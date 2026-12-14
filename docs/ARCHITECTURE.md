# Architecture

## Overview
EFN queue management. Browser clients (kiosk, counter, display, admin) → reverse proxy → `web` (Next.js) → `api` (NestJS) → PostgreSQL.

```
client ─► reverse proxy ─► web (Next.js :3000)
                         └► api (NestJS :3001) ─► db (Postgres 17)
```

## Services
| Service | Tech | Port | Notes |
|---|---|---|---|
| web | Next.js 16 (standalone) | 3000 | UI |
| api | NestJS 12 | 3001 (container 3000) | REST, realtime TBD |
| db | postgres:17-alpine | 5432 | volume `db_data` |

## Data
TBD — main entities (service, counter, ticket, call log) to be defined.

## Deploy
Local: docker compose · Staging/Prod: GHCR images (`-web`, `-api`) → VPS via deploy.yml
