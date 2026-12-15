"use client";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { upload as blobUpload } from "@vercel/blob/client";
import { api, ApiError, typeLabel, type CallMode, type Settings, type Slide, type User } from "@/lib/api";

type Tab = "report" | "settings" | "slides" | "users";
const tabs: { id: Tab; label: string }[] = [
  { id: "report", label: "Laporan" },
  { id: "settings", label: "Pengaturan" },
  { id: "slides", label: "Slide display" },
  { id: "users", label: "Akun" },
];

export function AdminPanel({ user, onLogout }: { user: User; onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>("report");
  return (
    <div style={{ maxWidth: 1000, margin: "0 auto", padding: 20, display: "flex", flexDirection: "column", gap: 16 }}>
      <header style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h1 className="display-font" style={{ fontSize: 26, flex: 1 }}>
          Admin antrean
        </h1>
        <span className="chip">{user.username}</span>
        <button className="btn btn-sm clay" onClick={onLogout}>
          Keluar
        </button>
      </header>
      <nav className="seg clay-in" aria-label="Menu admin">
        {tabs.map((t) => (
          <button key={t.id} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </nav>
      {tab === "report" && <Report />}
      {tab === "settings" && <SettingsForm />}
      {tab === "slides" && <Slides />}
      {tab === "users" && <Users me={user} />}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="clay" style={{ padding: 22, display: "flex", flexDirection: "column", gap: 14 }}>
      <h2 style={{ fontSize: 18 }}>{title}</h2>
      {children}
    </section>
  );
}

function useMsg() {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const show = (e: unknown, okText?: string) =>
    setMsg(okText ? { ok: true, text: okText } : { ok: false, text: e instanceof ApiError ? e.message : "Terjadi kesalahan" });
  const view = msg && (
    <div className={msg.ok ? "chip" : "error"} role="status" style={msg.ok ? { background: "#d6ecd9", alignSelf: "flex-start" } : undefined}>
      {msg.text}
    </div>
  );
  return { show, view };
}

const fmtDur = (s: number | null) => (s == null ? "–" : s < 60 ? `${s} dtk` : `${Math.floor(s / 60)} mnt ${s % 60} dtk`);
const statusLabel: Record<string, string> = { waiting: "Menunggu", called: "Dipanggil", done: "Selesai", missed: "Terlewat", cancelled: "Batal" };

interface Report {
  date: string;
  byStatus: { type: "dine_in" | "take_away"; status: string; n: number }[];
  avgWaitSec: number | null;
  avgServiceSec: number | null;
  reentered: number;
  missed: number;
  reprints: { username: string; n: number }[];
}

function Report() {
  const [date, setDate] = useState("");
  const [r, setR] = useState<Report | null>(null);
  const { show, view } = useMsg();
  useEffect(() => {
    api<Report>(`/admin/reports/daily${date ? `?date=${date}` : ""}`).then((v) => {
      setR(v);
      if (!date) setDate(v.date);
    }, show);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload on date change only
  }, [date]);
  const total = r?.byStatus.reduce((n, x) => n + x.n, 0) ?? 0;
  const stat = (label: string, value: ReactNode) => (
    <div style={{ background: "var(--bg)", borderRadius: 18, padding: "12px 14px" }}>
      <div className="muted" style={{ fontSize: 12, fontWeight: 700 }}>
        {label}
      </div>
      <div style={{ fontSize: 24, fontWeight: 800 }}>{value}</div>
    </div>
  );
  return (
    <Card title="Laporan harian">
      <label className="field" style={{ maxWidth: 220 }}>
        Tanggal
        <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </label>
      {view}
      {r && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: 10 }}>
            {stat("Total tiket", total)}
            {stat("Rata-rata tunggu", fmtDur(r.avgWaitSec))}
            {stat("Rata-rata layanan", fmtDur(r.avgServiceSec))}
            {stat("Terlewat", r.missed)}
            {stat("Masuk lagi", r.reentered)}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ textAlign: "left" }}>
                <th style={{ padding: 8 }}>Jenis</th>
                <th style={{ padding: 8 }}>Status</th>
                <th style={{ padding: 8, textAlign: "right" }}>Jumlah</th>
              </tr>
            </thead>
            <tbody>
              {r.byStatus.length === 0 && (
                <tr>
                  <td colSpan={3} className="muted" style={{ padding: 8 }}>
                    Belum ada tiket di tanggal ini.
                  </td>
                </tr>
              )}
              {r.byStatus.map((x) => (
                <tr key={x.type + x.status} style={{ borderTop: "1px solid var(--line)" }}>
                  <td style={{ padding: 8 }}>{typeLabel[x.type]}</td>
                  <td style={{ padding: 8 }}>{statusLabel[x.status] ?? x.status}</td>
                  <td style={{ padding: 8, textAlign: "right", fontWeight: 800 }}>{x.n}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div>
            <h3 style={{ fontSize: 15, marginBottom: 6 }}>Cetak ulang per staf</h3>
            {r.reprints.length === 0 ? (
              <p className="muted" style={{ margin: 0 }}>
                Tidak ada cetak ulang.
              </p>
            ) : (
              r.reprints.map((x) => (
                <div key={x.username}>
                  {x.username}: <strong>{x.n}x</strong>
                </div>
              ))
            )}
          </div>
        </>
      )}
    </Card>
  );
}

function SettingsForm() {
  const [s, setS] = useState<Settings | null>(null);
  const { show, view } = useMsg();
  useEffect(() => {
    api<Settings>("/admin/settings").then(setS, show);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load once
  }, []);
  if (!s) return <Card title="Pengaturan">{view ?? <p>Memuat…</p>}</Card>;
  async function save(e: FormEvent) {
    e.preventDefault();
    try {
      setS(await api<Settings>("/admin/settings", { method: "PUT", body: s }));
      show(null, "Tersimpan");
    } catch (err) {
      show(err);
    }
  }
  return (
    <Card title="Pengaturan antrean">
      <form onSubmit={save} style={{ display: "grid", gap: 14, maxWidth: 420 }}>
        <label className="field">
          Batas hadir setelah dipanggil (menit)
          <input
            className="input"
            type="number"
            min={0.5}
            max={60}
            step={0.5}
            value={s.gracePeriodSec / 60}
            onChange={(e) => setS({ ...s, gracePeriodSec: Math.round(Number(e.target.value) * 60) })}
          />
          <span className="muted" style={{ fontWeight: 600, fontSize: 13 }}>
            Lewat dari ini, nomor otomatis jadi “terlewat”.
          </span>
        </label>
        <label className="field">
          Nomor terlewat masuk lagi setelah … nomor
          <input className="input" type="number" min={0} max={50} value={s.reentryOffset} onChange={(e) => setS({ ...s, reentryOffset: Number(e.target.value) })} />
        </label>
        <label className="field">
          Cara panggil default (Dine In)
          <select className="input" value={s.defaultCallMode} onChange={(e) => setS({ ...s, defaultCallMode: e.target.value as CallMode })}>
            <option value="sequential">Urut</option>
            <option value="by_pax">Per pax</option>
            <option value="batch">Batch</option>
          </select>
        </label>
        {view}
        <button className="btn btn-primary clay-g">Simpan</button>
      </form>
    </Card>
  );
}

const MEDIA_FOLDER = "efn-qms/";

function Slides() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [busy, setBusy] = useState(false);
  const { show, view } = useMsg();
  const load = useCallback(() => {
    api<Slide[]>("/admin/slides").then(setSlides, show);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable
  }, []);
  useEffect(load, [load]);

  async function upload(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    const file = data.get("file") as File;
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    setBusy(true);
    try {
      // The file goes straight to Blob storage; the API only issues the upload token.
      const blob = await blobUpload(`${MEDIA_FOLDER}slide.${ext}`, file, {
        access: "private",
        handleUploadUrl: "/api/admin/slides/upload",
        multipart: file.size > 8 * 1024 * 1024,
      });
      await api("/admin/slides", {
        body: { name: blob.pathname.slice(MEDIA_FOLDER.length), durationSec: Number(data.get("durationSec")) || 8 },
      });
      form.reset();
      show(null, "Slide ditambahkan");
    } catch (err) {
      show(err);
    } finally {
      setBusy(false);
      load();
    }
  }
  const patch = (s: Slide, body: Partial<Slide>) => api(`/admin/slides/${s.id}`, { method: "PATCH", body }).then(load, show);
  const remove = (s: Slide) => confirm("Hapus slide ini?") && api(`/admin/slides/${s.id}`, { method: "DELETE" }).then(load, show);
  const move = async (i: number, dir: -1 | 1) => {
    const a = slides[i];
    const b = slides[i + dir];
    if (!a || !b) return;
    await api(`/admin/slides/${a.id}`, { method: "PATCH", body: { sort: b.sort } });
    await api(`/admin/slides/${b.id}`, { method: "PATCH", body: { sort: a.sort } });
    load();
  };

  return (
    <Card title="Slide promo di layar antrean">
      <form onSubmit={upload} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
        <label className="field" style={{ flex: 2, minWidth: 220 }}>
          Gambar / video (JPG, PNG, WEBP, GIF, MP4, WEBM · maks 50 MB)
          <input className="input" style={{ paddingTop: 12 }} type="file" name="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" required />
        </label>
        <label className="field" style={{ width: 140 }}>
          Durasi (detik)
          <input className="input" type="number" name="durationSec" min={2} max={300} defaultValue={8} />
        </label>
        <button className="btn btn-primary clay-g" disabled={busy}>
          {busy ? "Mengunggah…" : "Tambah"}
        </button>
      </form>
      {view}
      {slides.length === 0 && <p className="muted">Belum ada slide. Layar akan menampilkan nama toko.</p>}
      <div style={{ display: "grid", gap: 10 }}>
        {slides.map((s, i) => (
          <div key={s.id} style={{ display: "flex", gap: 12, alignItems: "center", background: "var(--bg)", borderRadius: 18, padding: 10, flexWrap: "wrap", opacity: s.active ? 1 : 0.55 }}>
            {s.mediaType === "video" ? (
              <video src={s.url} muted style={{ width: 120, height: 68, objectFit: "cover", borderRadius: 10 }} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- admin uploads served by the API
              <img src={s.url} alt="" style={{ width: 120, height: 68, objectFit: "cover", borderRadius: 10 }} />
            )}
            <span className="chip">{s.mediaType === "video" ? "Video (sampai selesai)" : `${s.durationSec} dtk`}</span>
            <span style={{ flex: 1 }} />
            <button className="btn btn-sm" aria-label="Naikkan" disabled={i === 0} onClick={() => move(i, -1)}>
              ↑
            </button>
            <button className="btn btn-sm" aria-label="Turunkan" disabled={i === slides.length - 1} onClick={() => move(i, 1)}>
              ↓
            </button>
            <button className="btn btn-sm" onClick={() => patch(s, { active: !s.active })}>
              {s.active ? "Sembunyikan" : "Tampilkan"}
            </button>
            <button className="btn btn-sm btn-danger" onClick={() => remove(s)}>
              Hapus
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Users({ me }: { me: User }) {
  const [users, setUsers] = useState<User[]>([]);
  const { show, view } = useMsg();
  const [form, setForm] = useState({ username: "", password: "", role: "staff" as "staff" | "admin" });
  const [myPw, setMyPw] = useState("");
  const load = useCallback(() => {
    api<User[]>("/admin/users").then(setUsers, show);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stable
  }, []);
  useEffect(load, [load]);

  async function create(e: FormEvent) {
    e.preventDefault();
    try {
      await api("/admin/users", { body: form });
      setForm({ username: "", password: "", role: "staff" });
      show(null, "Akun dibuat");
      load();
    } catch (err) {
      show(err);
    }
  }
  async function patch(u: User, body: Record<string, unknown>, ok: string) {
    try {
      await api(`/admin/users/${u.id}`, { method: "PATCH", body });
      show(null, ok);
      load();
    } catch (err) {
      show(err);
    }
  }
  function resetPw(u: User) {
    const pw = prompt(`Password baru untuk ${u.username} (min. 8 karakter):`);
    if (pw) patch(u, { password: pw }, `Password ${u.username} diganti`);
  }

  return (
    <>
      <Card title="Ganti password saya">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            patch(me, { password: myPw }, "Password kamu diganti. Silakan masuk lagi.").then(() => location.reload());
          }}
          style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}
        >
          <label className="field" style={{ flex: 1, minWidth: 220 }}>
            Password baru (min. 8 karakter)
            <input className="input" type="password" value={myPw} minLength={8} required onChange={(e) => setMyPw(e.target.value)} autoComplete="new-password" />
          </label>
          <button className="btn btn-primary clay-g">Ganti</button>
        </form>
      </Card>
      <Card title="Akun staf & admin">
        <form onSubmit={create} style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "end" }}>
          <label className="field" style={{ flex: 1, minWidth: 160 }}>
            Username
            <input className="input" value={form.username} required onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </label>
          <label className="field" style={{ flex: 1, minWidth: 160 }}>
            Password
            <input className="input" type="password" value={form.password} minLength={8} required onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="new-password" />
          </label>
          <label className="field" style={{ width: 130 }}>
            Peran
            <select className="input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as "staff" | "admin" })}>
              <option value="staff">Staf</option>
              <option value="admin">Admin</option>
            </select>
          </label>
          <button className="btn btn-primary clay-g">Tambah</button>
        </form>
        {view}
        <div style={{ display: "grid", gap: 8 }}>
          {users.map((u) => (
            <div key={u.id} style={{ display: "flex", gap: 10, alignItems: "center", background: "var(--bg)", borderRadius: 14, padding: "8px 12px", flexWrap: "wrap", opacity: u.active ? 1 : 0.55 }}>
              <strong style={{ flex: 1 }}>{u.username}</strong>
              <span className="chip">{u.role === "admin" ? "Admin" : "Staf"}</span>
              {!u.active && <span className="chip">Nonaktif</span>}
              <button className="btn btn-sm" onClick={() => resetPw(u)}>
                Reset password
              </button>
              {u.id !== me.id && (
                <>
                  <button className="btn btn-sm" onClick={() => patch(u, { role: u.role === "admin" ? "staff" : "admin" }, "Peran diubah")}>
                    Jadikan {u.role === "admin" ? "staf" : "admin"}
                  </button>
                  <button className="btn btn-sm" onClick={() => patch(u, { active: !u.active }, u.active ? "Akun dinonaktifkan" : "Akun diaktifkan")}>
                    {u.active ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </>
              )}
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}
