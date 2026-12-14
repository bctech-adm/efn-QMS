# Progress

## Current
**Done:**
- Scaffold from standard kit: Makefile contract, docker-compose (web/api/db), Dockerfiles, CI + deploy workflows, docs
- `apps/web` (create-next-app) and `apps/api` (Nest CLI) generated

**In progress:**
- 

**Next:**
1. Write the domain spec in `docs/ARCHITECTURE.md`: entities (service, counter, ticket, call log), ticket flow, roles
2. Choose ORM + migrations for the API (`make migrate`), connect to Postgres
3. Choose realtime channel for counter → display updates (e.g. WebSocket/SSE)
4. Create GitHub repo, push `main`, enable branch protection + `staging`/`production` environments and VPS secrets

**Blockers / questions:**
- Domain details: service types, number format, counters, display/audio needs, reports

## History (last 3 sessions)
- 2026-12-14: project scaffolded from kit
