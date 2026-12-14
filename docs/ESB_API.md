# ESB API notes (for the queue app)

Checked 2026-12-15 against the public specs on https://developers.esb.co.id/ (four products).
Credentials (static token / user) come from the ESB project PIC. Never commit them.

| Product | Spec | Base URL (prod / staging) | Auth |
|---|---|---|---|
| ESB Core (ERP) | `/esb-core/openapi.json` (1,232 ops) | `https://services.esb.co.id/core` / `https://stg7.esb.co.id/core-stg` | Basic or Bearer (`POST /auth/login`) |
| ESB OMS (POS data) | `/esb-oms/api_data.json` (40 ops) | `https://esbcore.co.id`, `https://core-api.esb.co.id` / `https://int-erp.esb.co.id`, `https://stg7.esb.co.id/api-fnb-backend/web` | Basic (OMS external) or Bearer static token |
| ESB Order FS (Full Service, dine in at table) | `/eso-fs/ESO-FS-OpenAPI-build.yaml` (20 ops) | `https://eso-api.esb.co.id` / `https://stg7.esb.co.id/api-ezo/web` | Bearer static token |
| ESB Order QS (Quick Service, take away/pick up, external order) | `/eso-qs/ESO-QS-OpenAPI-build.yaml` (~75 ops) | same as FS | Bearer static token, user token (`/v1/user/auth`), or partner token for webhooks |

## What each product gives the queue app

**Core (ERP).** Master data, back office. Useful: `GET /branch/list`, `GET /menu/browse` (menu and price per branch). No order, table or queue endpoints.

**OMS (POS data).** Reporting and master POS data: `/external/general/get-branch`, `get-visit-purpose`, `get-menu` (by branch and visit purpose), `get-payment-method`, `sales-head`, and so on. `push/sales-data` posts *completed, paid* sales from a third-party POS. Not usable for pre-orders.

**Order FS (dine in, table QR).** Every order call needs the `Data-TransID` header, an encrypted POS transaction ID. That ID exists only after the POS opens a bill for a table. Flow: the POS opens the table, the customer scans the table QR, then calls `GET /fsv1/menu`, `POST /fsv1/order/calculate-total`, `POST /fsv2/order` (async; poll `GET /fsv2/order/websocket-status`), `call-waiter`, `call-bill` and `payment`.
→ The queue app **cannot** pre-order for a party that has no table yet. Once staff seat the party and the POS opens the bill, the customer can switch to FS ordering through the table QR.

**Order QS (take away, external order).** The relevant parts:
- Menu: `GET /extv1/menu`, `GET /extv1/visit-purpose`, `GET /extv1/branch`, `GET /extv1/payment-method`, `GET /extv1/promotion`.
- Push an order to the POS: `POST /extv1/order` and `POST /extv1/order/create` (online order). Required fields: `externalOrderID`, `branchCode`, `fullName`, `phoneNumber`, `email`, `visitPurposeID`, `paymentTotal`, `roundingTotal`, `salesMenu[]`, `salesPayment[]`. Optional: `queueNum`. **Requires payment data**, so the order must already be paid.
- **Pay at cashier (no online payment):** `POST /qsv1/order/qrData` (headers `Data-Company`, `Data-Branch`) encrypts an order into a QR that the POS cashier scans. Body: `orderType` (`dineIn`|`takeAway`), `visitPurposeID`, `fullName` (dine in: append the table, e.g. "Budi S. - Meja 12"), `email`, `phoneNumber`, `salesMenus[]` (`menuID`, `qty`, `extras`, `packages`, `notes`). The POS loads the order, the cashier takes payment, and the POS sends it to the kitchen.
- Online-paid order: `POST /qsv1/order` (`orderType`, `tableName` for dine in, `paymentMethodID`, `amount`, ...) or `/extv1/order` (needs `salesPayment[]`).
- Order status: `GET /extv1/order/status?branchCode&transactionDate&orderID`. Void: `POST /extv1/order/void` (POS Hybrid only).
- Webhooks: `POST /qsv1/webhook/create` (`order_status`, `delivery_status`); partner webhooks for order push result (`queueNum`, `billNum`) and **pickup ready**.
- Reservation: `table-section`, `transaction` (pax, date, time), `update-status`. Possible future use for a waitlist or table sections.
- WhatsApp OTP: `POST /customer/whatsapp/generate-otp` (returns an OTP and a WhatsApp message URL, i.e. reverse OTP), `-v2` (no reply), `get-status-otp`.

## Implications

1. **Menu in the e-ticket:** QS `GET /extv1/menu` (or OMS `get-menu`) per branch and visit purpose.
2. **Pre-order, pay at cashier (no payment gateway):** QS `qrData`. The order QR is shown on the e-ticket and printed on the receipt; the cashier scans it in the POS, takes payment, and the order goes to the kitchen. Works for Dine In and Take Away.
3. **Dine In, pay after eating (option):** FS `POST /fsv2/order` once the POS has opened the table (`Data-TransID`). The queue app keeps a draft basket and sends it after table mapping. Needs ESB to confirm how a third party obtains the `Data-TransID`.
4. **OTP:** ESB WhatsApp OTP is a third provider option next to Baileys and the official WhatsApp API.
5. Open questions for ESB: a separate API user/token for the queue app, staging access, and whether FS can accept orders by table number without `Data-TransID`.
