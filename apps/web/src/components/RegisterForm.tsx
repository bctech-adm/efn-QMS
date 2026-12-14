"use client";
import { useState, type FormEvent } from "react";
import { api, ApiError, type PublicTicket, type TicketType } from "@/lib/api";

export function RegisterForm({ onCreated, submitLabel }: { onCreated: (t: PublicTicket) => void; submitLabel: string }) {
  const [type, setType] = useState<TicketType>("dine_in");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [pax, setPax] = useState(2);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const t = await api<PublicTicket>("/public/tickets", {
        body: { type, customerName: name, customerPhone: phone, pax: type === "dine_in" ? pax : null },
      });
      setName("");
      setPhone("");
      setPax(2);
      onCreated(t);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal mengambil nomor. Coba lagi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="clay" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 16 }}>
      <div className="seg clay-in" role="group" aria-label="Jenis antrean">
        <button type="button" aria-pressed={type === "dine_in"} onClick={() => setType("dine_in")}>
          Dine In
        </button>
        <button type="button" aria-pressed={type === "take_away"} onClick={() => setType("take_away")}>
          Take Away
        </button>
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 14, lineHeight: 1.45 }}>
        {type === "dine_in" ? "Tunggu meja kosong, kami panggil saat meja siap." : "Antre untuk bayar di kasir, lalu pesanan dibawa pulang."}
      </p>
      <label className="field">
        Nama
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={60} autoComplete="name" />
      </label>
      <label className="field">
        Nomor HP
        <input
          className="input"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          required
          inputMode="tel"
          autoComplete="tel"
          placeholder="0812xxxxxxxx"
        />
      </label>
      {type === "dine_in" && (
        <div className="field">
          Jumlah tamu
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <button type="button" className="btn clay" aria-label="Kurangi tamu" onClick={() => setPax((p) => Math.max(1, p - 1))}>
              −
            </button>
            <output className="display-font" style={{ fontSize: 32, minWidth: 48, textAlign: "center" }} aria-live="polite">
              {pax}
            </output>
            <button type="button" className="btn clay" aria-label="Tambah tamu" onClick={() => setPax((p) => Math.min(50, p + 1))}>
              +
            </button>
            <span className="muted">orang</span>
          </div>
        </div>
      )}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      <button className="btn btn-primary btn-lg clay-g" disabled={busy}>
        {busy ? "Memproses…" : submitLabel}
      </button>
    </form>
  );
}
