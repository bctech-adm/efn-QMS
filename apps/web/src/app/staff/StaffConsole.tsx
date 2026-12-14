"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Receipt, printSoon } from "@/components/Receipt";
import { api, ApiError, hhmm, type Board, type CallMode, type PublicTicket, type StaffTicket, type TicketType, type User } from "@/lib/api";
import { useQueueEvents } from "@/lib/useQueueEvents";

const localPhone = (p: string) => (p.startsWith("62") ? `0${p.slice(2)}` : p);

const modes: { id: CallMode; label: string; hint: string }[] = [
  { id: "sequential", label: "Urut", hint: "Nomor paling awal yang muat di meja dipanggil lebih dulu." },
  { id: "by_pax", label: "Per pax", hint: "Nomor paling awal yang jumlah tamunya pas dengan kursi meja." },
  { id: "batch", label: "Batch", hint: "Isi kursi sekaligus dengan beberapa nomor berurutan sampai penuh." },
];

export function StaffConsole({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [board, setBoard] = useState<Board | null>(null);
  const [tab, setTab] = useState<TicketType>("dine_in");
  const [error, setError] = useState("");
  const [printing, setPrinting] = useState<PublicTicket | null>(null);

  const load = useCallback(() => {
    api<Board>("/staff/board").then(setBoard, (e) => setError(e instanceof ApiError ? e.message : "Gagal memuat"));
  }, []);
  useQueueEvents(load, 15_000);

  const run = useCallback(
    async (fn: () => Promise<unknown>) => {
      setError("");
      try {
        await fn();
      } catch (e) {
        setError(e instanceof ApiError ? e.message : "Terjadi kesalahan");
      }
      load();
    },
    [load],
  );

  const act = (t: StaffTicket, action: "recall" | "done" | "missed" | "reenter" | "cancel") => run(() => api(`/staff/tickets/${t.id}/${action}`, { method: "POST" }));

  const reprint = (t: StaffTicket) =>
    run(async () => {
      await api(`/staff/tickets/${t.id}/print`, { method: "POST" });
      setPrinting(await api<PublicTicket>(`/public/tickets/${t.publicToken}`));
      printSoon();
    });

  const list = useMemo(() => board?.tickets.filter((t) => t.type === tab) ?? [], [board, tab]);
  const waiting = list.filter((t) => t.status === "waiting");
  const called = list.filter((t) => t.status === "called").sort((a, b) => (b.calledAt ?? "").localeCompare(a.calledAt ?? ""));
  const missed = list.filter((t) => t.status === "missed");
  const count = (type: TicketType) => board?.tickets.filter((t) => t.type === type && t.status === "waiting").length ?? 0;

  return (
    <>
      <div className="no-print" style={{ minHeight: "100dvh", padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
        <header style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h1 className="display-font" style={{ fontSize: 24 }}>
              Konsol antrean
            </h1>
            <div className="muted" style={{ fontSize: 13, fontWeight: 700 }}>
              {board?.businessDate} · batas hadir {Math.round((board?.settings.gracePeriodSec ?? 0) / 60)} mnt · masuk lagi setelah {board?.settings.reentryOffset} nomor
            </div>
          </div>
          <div className="seg clay-in" role="group" aria-label="Jenis antrean">
            <button aria-pressed={tab === "dine_in"} onClick={() => setTab("dine_in")}>
              Dine In · {count("dine_in")}
            </button>
            <button aria-pressed={tab === "take_away"} onClick={() => setTab("take_away")}>
              Take Away · {count("take_away")}
            </button>
          </div>
          <span className="chip">{user.username}</span>
          <button className="btn btn-sm clay" onClick={onLogout}>
            Keluar
          </button>
        </header>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <main style={{ flex: 1, display: "grid", gridTemplateColumns: "minmax(280px, 360px) minmax(0, 1fr) minmax(260px, 320px)", gap: 16, alignItems: "start" }}>
          {tab === "dine_in" ? (
            <DineInCaller key={board?.settings.defaultCallMode} waiting={waiting} defaultMode={board?.settings.defaultCallMode ?? "sequential"} run={run} />
          ) : (
            <TakeAwayCaller waiting={waiting} run={run} />
          )}
          <section className="clay" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 8 }}>
            <h2 style={{ fontSize: 16 }}>Menunggu · {waiting.length}</h2>
            {waiting.length === 0 && <p className="muted">Tidak ada antrean.</p>}
            {waiting.map((t, i) => (
              <div key={t.id} style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", borderRadius: 14, background: "var(--bg)" }}>
                <span className="muted" style={{ width: 22, fontSize: 12, fontWeight: 800 }}>
                  {i + 1}
                </span>
                <span className="display-font" style={{ fontSize: 20, width: 78 }}>
                  {t.number}
                </span>
                {t.pax && <span className="chip">{t.pax} pax</span>}
                {t.reentered && <span className="chip" style={{ background: "var(--gold-soft)" }}>masuk lagi</span>}
                <span style={{ flex: 1, minWidth: 0, fontSize: 13, lineHeight: 1.3 }}>
                  <span style={{ display: "block", fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.customerName}</span>
                  <span className="muted">{localPhone(t.customerPhone)}</span>
                </span>
                <span className="muted" style={{ fontSize: 13 }}>
                  {hhmm(t.createdAt)}
                </span>
                <button className="btn btn-sm" onClick={() => reprint(t)} title={t.printCount ? `Sudah dicetak ${t.printCount}x` : "Belum dicetak"}>
                  {t.printCount ? "Cetak ulang" : "Cetak"}
                </button>
                <button className="btn btn-sm" onClick={() => confirm(`Batalkan ${t.number}?`) && act(t, "cancel")}>
                  Batal
                </button>
              </div>
            ))}
          </section>
          <section style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div className="clay" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
              <h2 style={{ fontSize: 16 }}>Dipanggil · {called.length}</h2>
              {called.length === 0 && <p className="muted">Belum ada.</p>}
              {called.map((t) => (
                <div key={t.id} style={{ background: "var(--bg)", borderRadius: 18, padding: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 8 }}>
                    <span className="display-font" style={{ fontSize: 22 }}>
                      {t.number}
                    </span>
                    <span className="muted" style={{ fontSize: 13, fontWeight: 700 }}>
                      {t.pax ? `${t.pax} pax` : "kasir"}
                      {t.tableLabel ? ` · ${t.tableLabel}` : ""} · {hhmm(t.calledAt)}
                    </span>
                  </div>
                  <div style={{ fontSize: 13 }}>{t.customerName}</div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
                    <button className="btn btn-sm btn-primary clay-g" onClick={() => act(t, "done")}>
                      {t.type === "dine_in" ? "Duduk" : "Selesai"}
                    </button>
                    <button className="btn btn-sm clay" onClick={() => act(t, "recall")}>
                      Ulang
                    </button>
                    <button className="btn btn-sm clay" onClick={() => act(t, "missed")}>
                      Tidak hadir
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="clay" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 8 }}>
              <h2 style={{ fontSize: 16 }}>Terlewat · {missed.length}</h2>
              <div className="muted" style={{ fontSize: 12 }}>
                Masuk lagi maks. 1x, disisipkan setelah {board?.settings.reentryOffset} nomor berikutnya.
              </div>
              {missed.map((t) => (
                <div key={t.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <span>
                    <span className="display-font muted" style={{ fontSize: 18 }}>
                      {t.number}
                    </span>{" "}
                    <span className="muted" style={{ fontSize: 12 }}>
                      {t.customerName}
                    </span>
                  </span>
                  <button className="btn btn-sm clay" disabled={t.reentered} onClick={() => act(t, "reenter")}>
                    {t.reentered ? "Sudah 1x" : "Masukkan lagi"}
                  </button>
                </div>
              ))}
            </div>
          </section>
        </main>
      </div>
      {printing && <Receipt ticket={printing} />}
    </>
  );
}

function DineInCaller({ waiting, defaultMode, run }: { waiting: StaffTicket[]; defaultMode: CallMode; run: (fn: () => Promise<unknown>) => Promise<void> }) {
  const [size, setSize] = useState(4);
  const [mode, setMode] = useState<CallMode>(defaultMode);
  const [table, setTable] = useState("");
  const [suggested, setSuggested] = useState<number[]>([]);
  const [manual, setManual] = useState<number[] | null>(null);
  const waitingKey = waiting.map((w) => w.id).join(",");

  useEffect(() => {
    let live = true;
    api<{ ids: number[] }>(`/staff/suggest?type=dine_in&mode=${mode}&size=${size}`).then(
      (r) => live && setSuggested(r.ids),
      () => live && setSuggested([]),
    );
    return () => {
      live = false;
    };
  }, [mode, size, waitingKey]);

  const ids = manual ?? suggested;
  const picked = ids.map((id) => waiting.find((w) => w.id === id)).filter((w): w is StaffTicket => !!w);
  const toggle = (id: number) => setManual((m) => {
    const cur = m ?? suggested;
    return cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
  });

  async function call() {
    await run(() => api("/staff/call", { body: { ids: picked.map((p) => p.id), mode, tableLabel: table || undefined } }));
    setManual(null);
    setTable("");
  }

  return (
    <section className="clay" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
      <h2 style={{ fontSize: 16 }}>1 · Meja kosong</h2>
      <div style={{ display: "flex", gap: 10 }}>
        <label className="field" style={{ flex: 1 }}>
          Kursi
          <input className="input" type="number" min={1} max={100} value={size} onChange={(e) => { setSize(Math.max(1, Number(e.target.value) || 1)); setManual(null); }} />
        </label>
        <label className="field" style={{ flex: 1 }}>
          Label meja
          <input className="input" value={table} maxLength={30} placeholder="mis. M5" onChange={(e) => setTable(e.target.value)} />
        </label>
      </div>
      <h2 style={{ fontSize: 16 }}>2 · Cara panggil</h2>
      <div className="seg clay-in" role="group" aria-label="Cara panggil">
        {modes.map((m) => (
          <button key={m.id} aria-pressed={mode === m.id} onClick={() => { setMode(m.id); setManual(null); }}>
            {m.label}
          </button>
        ))}
      </div>
      <p className="muted" style={{ margin: 0, fontSize: 13, lineHeight: 1.45 }}>
        {modes.find((m) => m.id === mode)?.hint}
      </p>
      <h2 style={{ fontSize: 16 }}>3 · Akan dipanggil</h2>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {picked.length === 0 && <div className="muted" style={{ fontSize: 13 }}>Tidak ada nomor yang muat. Pilih manual di bawah.</div>}
        {picked.map((p) => (
          <div key={p.id} className="clay-gold" style={{ background: "var(--gold-soft)", borderRadius: 14, padding: "8px 14px", display: "flex", justifyContent: "space-between", fontWeight: 800 }}>
            <span className="display-font" style={{ fontSize: 18 }}>
              {p.number}
            </span>
            <span>{p.pax} pax</span>
          </div>
        ))}
      </div>
      <details>
        <summary style={{ cursor: "pointer", fontWeight: 800, fontSize: 14 }}>Pilih manual</summary>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
          {waiting.map((w) => (
            <button key={w.id} className="btn btn-sm" aria-pressed={ids.includes(w.id)} style={{ background: ids.includes(w.id) ? "var(--gold)" : "var(--bg)" }} onClick={() => toggle(w.id)}>
              {w.number} · {w.pax}
            </button>
          ))}
        </div>
      </details>
      <button className="btn btn-primary btn-lg clay-g" disabled={picked.length === 0} onClick={call}>
        {picked.length ? `Panggil ${picked.length} nomor` : "Belum ada yang cocok"}
      </button>
    </section>
  );
}

function TakeAwayCaller({ waiting, run }: { waiting: StaffTicket[]; run: (fn: () => Promise<unknown>) => Promise<void> }) {
  const next = waiting[0];
  return (
    <section className="clay" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
      <h2 style={{ fontSize: 16 }}>Antrean bayar · Take Away</h2>
      <div className="muted" style={{ fontSize: 14 }}>
        Berikutnya
      </div>
      <div className="clay-red display-font" style={{ background: "var(--red)", color: "#fff", borderRadius: 24, padding: "16px 20px", fontSize: 52 }}>
        {next?.number ?? "–"}
      </div>
      <button className="btn btn-primary btn-lg clay-g" disabled={!next} onClick={() => next && run(() => api("/staff/call", { body: { ids: [next.id], mode: "sequential" } }))}>
        {next ? `Panggil ke kasir: ${next.number}` : "Antrean kosong"}
      </button>
    </section>
  );
}
