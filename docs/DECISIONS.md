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
| 2026-12-14 | Mockup uses own neutral look (not the Athera design system); EFN brand colours applied later | Chosen by user; no EFN design system exists yet |
| 2026-12-15 | First store: Oriental Kopi (one brand, one branch) | Focus scope; multi-store later |
| 2026-12-15 | Queue types: Dine In (wait for a table) and Take Away (queue for payment only) | Business flow |
| 2026-12-15 | Ticket number format `OK001`, reset daily | Brand prefix |
| 2026-12-15 | Customer data mandatory: name + phone; pax mandatory for Dine In | Needed for table matching and contact |
| 2026-12-15 | Receipt: web e-ticket on phone + thermal print; a ticket prints once, reprint only by staff and logged | Prevent duplicate/abused prints |
| 2026-12-15 | Calling is manual by staff based on table availability; modes: sequential, by pax, batch | Tables vary in size |
| 2026-12-15 | Missed-call grace period is configurable | Differs per store/time |
| 2026-12-15 | No audio on display for now | Out of scope for v1 |
| 2026-12-15 | Display can rotate promo/product slides (image/video) next to queue info | Marketing use of the screen |
| 2026-12-15 | If ESB OMS API is usable: customers can view the menu and pre-order (Dine In / Take Away) | Optional integration |
| 2026-12-15 | UI concept: claymorphism with the Oriental Kopi theme | Chosen by user |
| 2026-12-15 | Printed receipt carries a static QR linking to the ticket's e-ticket status page | Walk-in customers can check status on their phone |
| 2026-12-15 | Receipt printing available to both customer (kiosk Tab) and staff; one staff member supervises the kiosk | Practical anti double-print control without cameras |
| 2026-12-15 | No camera / face recognition for fraud control | Biometric data is high-risk under UU PDP; layered system rules suffice |
| 2026-12-15 | Missed ticket can re-enter once; insert position (N numbers after the head of the queue) is configurable | Stops spare tickets being used to jump the queue |
| 2026-12-15 | ESB OMS public API has no order/pre-order, table or webhook endpoint; menu read via `/external/general/get-menu` (branch + visit purpose) | Checked vendor spec developers.esb.co.id/esb-oms/api_data.json |
| 2026-12-15 | OTP/WhatsApp configurable by admin: OTP on/off; provider Baileys, official WhatsApp (BSP) or ESB WhatsApp OTP; reverse OTP or send code | Flexibility for cost vs ban risk |
| 2026-12-15 | Baileys mode ships anti-ban guards: per minute/hour/day caps, random delay, typing simulation, send hours, warm-up, template variation, inbound-first, auto fallback to web-only | Reduce number ban risk; queue must keep working if the number is banned |
| 2026-12-15 | ESB integration map recorded in `docs/ESB_API.md` (Core, OMS, Order FS, Order QS) | Basis for pre-order design |
| 2026-12-15 | Delivery in phases. Phase 1: queue only (register, number, status, display, staff console, print). Phase 2: menu + pre-order (Dine In / Take Away) via ESB, plus WhatsApp OTP and notifications | Ship value early; ESB and WhatsApp carry the most unknowns |
| 2026-12-15 | Target pre-order concept: order in app → pay at cashier → POS sends to kitchen (ESB QS `qrData`), no online payment | Matches store operations; no payment gateway needed |
| 2026-12-15 | Dine In and Take Away share one daily ticket sequence (`OK001`…) | Simplest; one number line for customers |
| 2026-12-15 | Called ticket becomes `missed` automatically after the grace period; staff can also mark it manually | No ticket stuck in `called` |
| 2026-12-15 | Tables are not modelled in Phase 1; staff enters free table size, system suggests a ticket | Table counts per branch still unknown |
| 2026-12-15 | Staff/admin auth: username + password, session cookie | Simple; no external IdP needed |
| 2026-12-15 | API ORM: Drizzle ORM + drizzle-kit migrations | Lightweight, SQL-first, ESM-friendly |
| 2026-12-15 | Realtime via Server-Sent Events (`/api/public/events`); clients refetch on each event | One-way updates are enough; simpler than WebSocket |
| 2026-12-15 | Browser only talks to `web`; Next route handler `/api/*` proxies to the API at runtime (`API_URL`) | Same origin for cookies, no CORS; API not exposed publicly |
| 2026-12-15 | Sessions stored in DB (`session` table), httpOnly cookie; passwords hashed with Node scrypt | No extra secret or dependency |
| 2026-12-15 | API applies pending migrations at startup (drizzle-orm migrator) | Single instance on VPS; no separate migrate step in deploy |
| 2026-12-15 | First admin + store seeded at startup when empty; password from `ADMIN_INITIAL_PASSWORD` or random, printed once in the API log | No default password in the repo |
| 2026-12-15 | Staff types an optional table label when calling (e.g. `M5`); shown on display | Tables not modelled yet, but customers need to know where to go |
| 2026-12-15 | Display slides uploaded by admin (image/video), stored on a Docker volume, served by the API | Admin needs no external hosting |
| 2026-12-15 | Thermal receipt printed via browser print (80 mm page CSS) | No printer driver integration needed; kiosk browser in kiosk-printing mode |
| 2026-12-15 | Recall resets the grace timer; customer can cancel own waiting ticket from the e-ticket page | Matches mockup; fair to customer |
| 2026-12-15 | Web (Next.js) deployed to Vercel production; API + Postgres stay on VPS (Docker), web reaches it via `API_URL` | API needs an always-on process (missed job, SSE, upload volume); web proxy keeps browser same-origin |
| 2026-12-15 | API also on Vercel (project `efn-qms-api`) with Neon Postgres and private Vercel Blob (shared store `ai-workshop-claude-kiro-blob`, folder `efn-qms/`); supersedes "API stays on VPS" | User chose all-on-Vercel; Blob store picked by user |
| 2026-12-15 | On Vercel: polling every `NEXT_PUBLIC_QUEUE_POLL_MS` instead of SSE; missed tickets also expired on reads; migrations in `vercel-build`; web rewrites `/api/*` to the API project | Serverless has no timer and no cross-instance events; rewrites avoid a web function per API call |
| 2026-12-15 | Slides upload from the browser straight to Blob (client upload); `/api/public/media/:name` redirects to a 1-hour presigned URL | Vercel 4.5 MB request limit; video seeking served by Blob |
