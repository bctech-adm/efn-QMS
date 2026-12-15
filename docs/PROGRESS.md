# Progress

## Current
**Done:**
- Scaffold from standard kit: Makefile contract, docker-compose (web/api/db), Dockerfiles, CI + deploy workflows, docs
- Mockup v2 (Oriental Kopi theme, claymorphism): https://claude.ai/artifact/PPpR8xrSkKgec3tbnm9MY7
- ESB OMS check: efn-platform uses ESB OMS/Core read-only; mapped in `docs/ESB_API.md`
- Phase 1 domain spec + HTTP surface + pages in `docs/ARCHITECTURE.md`
- **Phase 1 app (branch `feat/db-layer`)**
  - API: Drizzle schema/migrations (run at startup), session auth, tickets, call modes, auto-missed job, SSE, slides, users, daily report
  - Web: `/ambil`, `/kiosk`, `/t/[token]`, `/display`, `/staff`, `/admin`, plus the `/api/*` proxy
- Checks:
  - `make lint` and `make test` pass (api: 24 tests)
  - API e2e 36/36 on a clean day
  - `make build` builds both images; `docker compose up` serves every page (200)
  - e2e through the containers: 33/36; the 3 data-dependent checks fail only because of leftover same-day tickets

- **Deployed to Vercel (production)**
  - Web: https://efn-qms-web.vercel.app (`apps/web`, env `API_URL`, `NEXT_PUBLIC_QUEUE_POLL_MS=5000`)
  - API: https://efn-qms-api.vercel.app (`apps/api`, function `api/index.js`)
  - Database: Neon `neon-camel-leaf`. Blob: `ai-workshop-claude-kiro-blob`, folder `efn-qms/`
  - Smoke test in production passed (login cookie, ticket create/view/cancel, board, display, Blob slides)

**In progress:**
- Business review of the finished Phase 1 app

**Next:**
0. Disconnect Neon `neon-camel-leaf` from project `ai-workshop-claude-kiro` (needs interactive confirm). Change the production admin password
1. Review fixes from the business
2. Open PR `feat/db-layer` → `main`; enable branch protection and the `staging`/`production` environments; add VPS secrets
3. VPS: reverse proxy with HTTPS (the session cookie is `secure` in production); set `ADMIN_INITIAL_PASSWORD`
4. Phase 2: ESB order integration, WhatsApp/OTP

**Known risks / gaps:**
- `next build` downloads Google Fonts; slow network → build timeout (retry; or self-host fonts)
- `npm ci` in Docker took about 80 min and failed once on this machine (network)
- No rate limit yet on public ticket creation or login
- Sample `AppController` (`GET /api`) from the Nest template still present
- e2e script (scratch, not in repo) assumes an empty day

**Blockers / questions:**
- ESB order API availability + credentials for the queue app
- Number of tables/seats per branch; grace-period default (now 300 s, editable in /admin)

## History (last 3 sessions)
- 2026-12-15 (later): Phase 1 API + web built, Docker stack verified
- 2026-12-15: requirements decided (see DECISIONS), mockup v2, ESB OMS check
- 2026-12-14: project scaffolded from kit
