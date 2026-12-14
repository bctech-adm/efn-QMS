"use client";
import { useEffect, useState } from "react";
import { Receipt, printSoon } from "@/components/Receipt";
import { RegisterForm } from "@/components/RegisterForm";
import { api, ApiError, typeLabel, type PublicTicket } from "@/lib/api";

const RESET_AFTER_MS = 15_000;

/** In-store tablet: register, print once, then reset for the next customer. */
export default function KioskPage() {
  const [ticket, setTicket] = useState<PublicTicket | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ticket) return;
    const t = setTimeout(() => setTicket(null), RESET_AFTER_MS);
    return () => clearTimeout(t);
  }, [ticket]);

  async function created(t: PublicTicket) {
    setError("");
    try {
      const printed = await api<PublicTicket>(`/public/tickets/${t.token}/print`, { method: "POST" });
      setTicket(printed);
      printSoon();
    } catch (err) {
      setTicket(t);
      setError(err instanceof ApiError ? err.message : "Gagal mencetak. Minta bantuan staf.");
    }
  }

  return (
    <>
      <main className="phone-shell no-print" style={{ maxWidth: 560 }}>
        <div className="brand" style={{ fontSize: 32 }}>
          Oriental Kopi<small>Ambil nomor antrean</small>
        </div>
        {ticket ? (
          <section className="clay" style={{ padding: 28, textAlign: "center", display: "flex", flexDirection: "column", gap: 10 }}>
            <span className="chip clay-gold" style={{ background: "var(--gold)", alignSelf: "center" }}>
              {typeLabel[ticket.type]}
              {ticket.pax ? ` · ${ticket.pax} pax` : ""}
            </span>
            <h1 className="display-font" style={{ fontSize: 84, color: "var(--green)", lineHeight: 1 }}>
              {ticket.number}
            </h1>
            <p style={{ margin: 0, fontWeight: 700 }}>Terima kasih, {ticket.customerName}! Ambil tiketmu di printer.</p>
            {error && <div className="error">{error}</div>}
            <p className="muted" style={{ margin: 0, fontSize: 14 }}>
              Scan QR di tiket untuk pantau antrean dari HP.
            </p>
            <button className="btn btn-primary btn-lg clay-g" onClick={() => setTicket(null)}>
              Selesai
            </button>
          </section>
        ) : (
          <RegisterForm submitLabel="Ambil & cetak nomor" onCreated={created} />
        )}
      </main>
      {ticket && <Receipt ticket={ticket} />}
    </>
  );
}
