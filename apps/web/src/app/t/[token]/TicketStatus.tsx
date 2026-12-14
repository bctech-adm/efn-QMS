"use client";
import { useCallback, useState } from "react";
import { api, ApiError, hhmm, typeLabel, type PublicTicket } from "@/lib/api";
import { useQueueEvents } from "@/lib/useQueueEvents";

const steps = ["Ambil", "Menunggu", "Dipanggil"] as const;

export function TicketStatus({ token }: { token: string }) {
  const [t, setT] = useState<PublicTicket | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(() => {
    api<PublicTicket>(`/public/tickets/${token}`).then(
      (v) => {
        setT(v);
        setError("");
      },
      (e) => setError(e instanceof ApiError && e.status === 404 ? "Tiket tidak ditemukan." : "Koneksi terputus, mencoba lagi…"),
    );
  }, [token]);
  useQueueEvents(load, 20_000);

  async function cancel() {
    if (!confirm("Batalkan antrean ini?")) return;
    try {
      await api(`/public/tickets/${token}/cancel`, { method: "POST" });
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Gagal membatalkan");
    }
  }

  if (!t) {
    return <main className="phone-shell">{error ? <div className="error">{error}</div> : <p>Memuat tiket…</p>}</main>;
  }

  const stepIdx = t.status === "waiting" ? 1 : t.status === "called" || t.status === "done" ? 2 : 0;
  const isCalled = t.status === "called";

  return (
    <main className="phone-shell">
      <div className="brand">
        {t.storeName}
        <small>E-ticket antrean</small>
      </div>
      <section
        className={isCalled ? "clay-g" : "clay"}
        style={{
          padding: 22,
          borderRadius: 32,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          background: isCalled ? "var(--green)" : "var(--card)",
          color: isCalled ? "#fff" : undefined,
        }}
        aria-live="polite"
      >
        <div style={{ textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <span className="chip clay-gold" style={{ background: "var(--gold)", color: "var(--ink)" }}>
            {typeLabel[t.type]}
            {t.pax ? ` · ${t.pax} pax` : ""}
          </span>
          <h1 className="display-font" style={{ fontSize: 72, lineHeight: 1, marginTop: 6, color: isCalled ? "#fff" : "var(--green)" }}>
            {t.number}
          </h1>
          <div style={{ fontSize: 14, fontWeight: 700, opacity: 0.85 }}>
            {t.customerName} · diambil {hhmm(t.createdAt)}
          </div>
        </div>

        {t.status === "waiting" && (
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <div style={{ background: "var(--bg)", borderRadius: 18, padding: "12px 14px" }}>
              <div className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                Di depan kamu
              </div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>{t.ahead ?? 0} antrean</div>
            </div>
            <div style={{ background: "var(--bg)", borderRadius: 18, padding: "12px 14px" }}>
              <div className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
                Sedang dipanggil
              </div>
              <div style={{ fontSize: 22, fontWeight: 800 }}>{t.nowCalling[0] ?? "–"}</div>
            </div>
          </div>
        )}
        {isCalled && (
          <div style={{ textAlign: "center", fontSize: 20, fontWeight: 800 }}>
            {t.type === "dine_in" ? `Meja siap${t.tableLabel ? ` · ${t.tableLabel}` : ""}! Silakan menuju meja.` : "Silakan ke kasir untuk bayar."}
          </div>
        )}
        {t.status === "done" && <div style={{ textAlign: "center", fontWeight: 800 }}>Selesai. Selamat menikmati!</div>}
        {t.status === "missed" && (
          <div className="error" style={{ textAlign: "center" }}>
            Nomor kamu sudah dipanggil tapi kamu tidak hadir. Hubungi staf untuk masuk antrean lagi.
          </div>
        )}
        {t.status === "cancelled" && <div style={{ textAlign: "center", fontWeight: 800 }}>Antrean dibatalkan.</div>}

        {(t.status === "waiting" || t.status === "called") && (
          <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", alignItems: "center", gap: 6, fontSize: 12, fontWeight: 800 }}>
            {steps.map((s, i) => (
              <li key={s} style={{ display: "flex", alignItems: "center", gap: 6, flex: i < steps.length - 1 ? 1 : undefined }}>
                <span
                  aria-hidden="true"
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 999,
                    background: i < stepIdx ? "var(--green)" : i === stepIdx ? "var(--gold)" : "var(--line)",
                    border: isCalled ? "2px solid #fff" : undefined,
                  }}
                />
                {s}
                {i < steps.length - 1 && <span style={{ flex: 1, height: 4, borderRadius: 2, background: i < stepIdx ? "var(--gold)" : "var(--line)" }} />}
              </li>
            ))}
          </ol>
        )}
      </section>

      <div className="clay" style={{ padding: "14px 16px", fontSize: 13, lineHeight: 1.45 }}>
        Halaman ini update otomatis. Simpan atau bookmark halaman ini untuk cek status antreanmu.
      </div>
      {error && <div className="error">{error}</div>}

      <div style={{ marginTop: "auto", textAlign: "center" }}>
        <div className="muted" style={{ fontSize: 12 }}>
          {t.number} · {t.businessDate}
        </div>
        {t.status === "waiting" && (
          <button className="link-btn" onClick={cancel}>
            Batalkan antrean
          </button>
        )}
      </div>
    </main>
  );
}
