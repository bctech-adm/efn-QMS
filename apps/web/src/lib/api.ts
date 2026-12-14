export type TicketType = "dine_in" | "take_away";
export type TicketStatus = "waiting" | "called" | "done" | "missed" | "cancelled";
export type CallMode = "sequential" | "by_pax" | "batch";

export interface PublicTicket {
  storeName: string;
  token: string;
  number: string;
  type: TicketType;
  pax: number | null;
  status: TicketStatus;
  customerName: string;
  businessDate: string;
  createdAt: string;
  calledAt: string | null;
  tableLabel: string | null;
  printCount: number;
  ahead: number | null;
  nowCalling: string[];
}

export interface StaffTicket {
  id: number;
  number: string;
  type: TicketType;
  customerName: string;
  customerPhone: string;
  pax: number | null;
  status: TicketStatus;
  sortKey: number;
  reentered: boolean;
  tableLabel: string | null;
  publicToken: string;
  printCount: number;
  createdAt: string;
  calledAt: string | null;
  finishedAt: string | null;
}

export interface Settings {
  gracePeriodSec: number;
  reentryOffset: number;
  defaultCallMode: CallMode;
}

export interface Board {
  businessDate: string;
  settings: Settings;
  tickets: StaffTicket[];
}

export interface Slide {
  id: number;
  mediaType: "image" | "video";
  url: string;
  durationSec: number;
  sort?: number;
  active?: boolean;
}

export interface DisplayData {
  storeName: string;
  storeCode: string;
  called: { number: string; type: TicketType; pax: number | null; tableLabel: string | null; calledAt: string }[];
  waiting: Record<TicketType, number>;
  slides: Slide[];
}

export interface User {
  id: number;
  username: string;
  role: "staff" | "admin";
  active?: boolean;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Calls the API through the same-origin /api proxy. */
export async function api<T>(path: string, init: { method?: string; body?: unknown; form?: FormData } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: init.method ?? (init.body !== undefined || init.form ? "POST" : "GET"),
    headers: init.body !== undefined ? { "content-type": "application/json" } : undefined,
    body: init.form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
    cache: "no-store",
  });
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = Array.isArray(data.message) ? data.message.join(", ") : data.message;
    throw new ApiError(res.status, typeof msg === "string" && msg ? msg : `Error ${res.status}`);
  }
  return data as T;
}

export const typeLabel: Record<TicketType, string> = { dine_in: "Dine In", take_away: "Take Away" };

export function hhmm(iso: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
}
