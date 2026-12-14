# Architecture

## Overview
EFN queue management. Browser clients (kiosk, counter, display, admin) → reverse proxy → `web` (Next.js) → `api` (NestJS) → PostgreSQL.

```
client ─► reverse proxy ─► web (Next.js :3000) ──/api/* proxy──► api (NestJS) ─► db (Postgres 17)
```

## Services
| Service | Tech | Port | Notes |
|---|---|---|---|
| web | Next.js 16 (standalone) | 3000 | UI |
| api | NestJS 12 | 3001 (container 3000) | REST + SSE, volume `uploads` |
| db | postgres:17-alpine | 5432 | volume `db_data` |

## Phase 1 domain (queue only)
Scope: register, ticket number, e-ticket status, display, staff console, print. No ESB, no OTP/WhatsApp (Phase 2).

### Roles
| Role | Auth | Can |
|---|---|---|
| Customer | none (anonymous) | register at kiosk or on own phone, view own e-ticket via public token |
| Staff | username + password | call / recall / mark seated-served / mark missed / re-enter / cancel, print and reprint, supervise kiosk |
| Admin | username + password | everything Staff can, plus settings, display slides, users, reports |

### Entities
| Entity | Key fields | Notes |
|---|---|---|
| `store` | id, code (`OK`), name, timezone | One row in Phase 1 (Oriental Kopi); `code` is the ticket prefix |
| `store_setting` | store_id, grace_period_sec, reentry_offset, default_call_mode | Per store, admin-editable |
| `app_user` | id, store_id, username, password_hash, role (`staff`\|`admin`), active | |
| `ticket` | id, store_id, business_date, seq, number (`OK001`), type (`dine_in`\|`take_away`), customer_name, customer_phone, pax (Dine In only, required), status, sort_key, reentered, public_token, print_count, created_at, called_at, finished_at | Unique (store_id, business_date, seq) |
| `ticket_event` | id, ticket_id, action, actor_user_id (null = customer/system), at, meta (jsonb) | Call log + audit (calls, recalls, prints, reprints, status changes) |
| `display_slide` | id, store_id, media_type (`image`\|`video`), url, duration_sec, sort, active | Promo rotation on display |

### Ticket numbering
- `seq` restarts at 1 every `business_date` (store timezone); `number = code + zero-padded seq` → `OK001`.
- One sequence shared by Dine In and Take Away (assumption, to confirm).
- Allocated inside the insert transaction (`max(seq)+1` with the unique constraint as guard) — no gaps from failed inserts.

### Ticket status flow
```
waiting ──call──► called ──seat/serve──► done
   ▲                │
   │             grace elapsed / staff
   │                ▼
   └──re-enter (once)── missed
waiting|called ──cancel──► cancelled
```
- `done` = seated (Dine In) or paid/served (Take Away).
- `missed`: set automatically when `now - called_at > grace_period_sec` (API checks every 30 s), or by staff.
- Re-enter allowed once (`reentered = true`); new `sort_key` puts it `reentry_offset` places after the current head of the waiting list.
- Recall (call again while `called`) logs a `recalled` event, status unchanged.

### Queue order and call modes
- Waiting list = `status = waiting` ordered by `sort_key` (initially `seq * 1000`; re-entry takes the midpoint between two neighbours).
- **Sequential:** call the first waiting ticket of the chosen type.
- **By pax:** staff enters free table size; system suggests the first waiting Dine In ticket with `pax <= size`; staff confirms.
- **Batch:** staff selects several waiting tickets and calls them in one action (one event each).
- Calling is always a staff action; the system only suggests. Tables are not modelled in Phase 1.

### Printing
- Thermal receipt: number, type, pax, time, static QR → `/t/{public_token}` (e-ticket status page).
- First print allowed from kiosk or staff (`print_count` 0 → 1). Any further print is a staff-only **reprint**, logged as `reprinted` event with actor.

### E-ticket (customer phone)
- `public_token`: random, unguessable (not the ticket id). Page shows number, status, position in waiting list, number currently called.

### Realtime
Server-Sent Events at `GET /api/public/events` (`event: queue` on every change, `ping` every 25 s). Clients refetch their view on each event and poll every 15–30 s as a fallback. In-process `Subject` (single API instance).

### HTTP surface (all under `/api`, browser reaches it through the web proxy)
| Area | Endpoints | Auth |
|---|---|---|
| Public | `GET public/store`, `POST public/tickets`, `GET public/tickets/:token`, `POST public/tickets/:token/cancel`, `POST public/tickets/:token/print` (first print only), `GET public/display`, `GET public/events` (SSE), `GET public/media/:file` | none |
| Auth | `POST auth/login`, `POST auth/logout`, `GET auth/me` | cookie `qsid` |
| Staff | `GET staff/board`, `GET staff/suggest?type&mode&size`, `POST staff/call {ids, mode, tableLabel}`, `POST staff/tickets/:id/{recall,done,missed,reenter,cancel,print}` | staff, admin |
| Admin | `GET/PUT admin/settings`, `GET/POST admin/slides` (multipart upload), `PATCH/DELETE admin/slides/:id`, `GET/POST admin/users`, `PATCH admin/users/:id`, `GET admin/reports/daily?date` | admin |
| Ops | `GET health` | none |

### Web pages
| Path | For | Notes |
|---|---|---|
| `/ambil` | customer phone (QR on display/table) | register → redirect to e-ticket |
| `/kiosk` | in-store tablet | register → first print (80 mm) → resets after 15 s |
| `/t/[token]` | customer e-ticket | live position, called notice, cancel |
| `/display` | landscape monitor | promo slides + called numbers + QR to `/ambil` |
| `/staff` | staff console | call modes, table label, done/recall/missed, re-enter, print/reprint, cancel |
| `/admin` | admin | daily report, settings, slides, users, own password |

### Startup
API applies pending migrations (`drizzle/`), then seeds store `OK` and user `admin` when empty. The admin password comes from `ADMIN_INITIAL_PASSWORD` or is generated and printed once in the API log.

### Reports (Phase 1)
Per business date: tickets by type, by status, average wait (created → called), average service (called → done), missed and re-entry counts, reprint count per staff.

## Deploy
Local: docker compose · Staging/Prod: GHCR images (`-web`, `-api`) → VPS via deploy.yml
