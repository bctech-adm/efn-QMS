# Decisions

One line per decision. Claude reads this before asking questions and must not re-open these unless asked.

| Date | Decision | Reason |
|---|---|---|
| 2026-12-14 | Stack: mixed monorepo — Next.js web (`apps/web`) + NestJS API (`apps/api`) + PostgreSQL 17 | Queue system needs a UI (kiosk/counter/display) and a separate API; chosen by user |
| 2026-12-14 | Purpose: EFN queue management (tickets, counter calls, display, reports) | Chosen by user |
| 2026-12-14 | npm per app, no workspaces; root Makefile loops `apps/*` | Kit standard for mixed stacks; simplest |
| 2026-12-14 | Removed `@nestjs/observe` and `@nestjs/mau` added by Nest CLI | External telemetry/hosting not needed; deploy is GHCR → VPS |
| 2026-12-14 | Local ports: web 3000, api 3001, db 5432 (bound to 127.0.0.1) | Avoid clash; reverse proxy in front on VPS |
| 2026-12-14 | Web tests: n/a until first test; then add Vitest | Kit rule: add test tooling with the first test |
