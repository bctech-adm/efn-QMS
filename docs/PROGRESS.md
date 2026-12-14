# Progress

## Current
**Done:**
- Scaffold from standard kit: Makefile contract, docker-compose (web/api/db), Dockerfiles, CI + deploy workflows, docs
- `apps/web` (create-next-app) and `apps/api` (Nest CLI) generated

- Mockup v2 (Oriental Kopi theme, claymorphism) on the design canvas: https://claude.ai/artifact/PPpR8xrSkKgec3tbnm9MY7
- ESB OMS check: efn-platform uses ESB OMS/Core read-only (sales/menu/branch); no create-order/table API in use
- Phase 1 domain spec in `docs/ARCHITECTURE.md` (roles, entities, numbering, status flow, call modes, print, reports)
- API DB layer: Drizzle 0.45.4 + `@nestjs/drizzle`, schema `apps/api/src/db/schema.ts`, migration `drizzle/0000_init.sql`; `make migrate` applies, `make -C apps/api migration` generates; `GET /health` checks db

**In progress:**
- Review of mockup v2 with the business (incl. Admin OTP & WhatsApp screen)

**Next:**
0. ESB mapped in `docs/ESB_API.md`. Ask ESB PIC: API token for queue app, staging access, FS order without `Data-TransID`
1. Run migrations in staging/prod: image has no drizzle-kit or `drizzle/` folder (add migrate step to deploy, or migrator at startup)
2. Phase 1 API: tickets (register, numbering, e-ticket token), staff auth, call/missed/re-enter flow
3. Choose realtime channel for counter → display updates (e.g. WebSocket/SSE)
4. Repo https://github.com/bctech-adm/efn-QMS (main pushed). Open PR for `feat/db-layer`; enable branch protection + `staging`/`production` environments and VPS secrets

**Blockers / questions:**
- ESB order API availability + credentials for the queue app (separate ESB user, not the cashier account)
- Number of tables/seats per branch; grace-period default

## History (last 3 sessions)
- 2026-12-15: requirements decided (see DECISIONS), mockup v2, ESB OMS check
- 2026-12-14: project scaffolded from kit
