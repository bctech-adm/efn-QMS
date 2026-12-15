"use client";
import QRCode from "qrcode";
import { useCallback, useEffect, useState } from "react";
import { api, type DisplayData } from "@/lib/api";
import { useQueueEvents } from "@/lib/useQueueEvents";

/** Public monitor (landscape): promo slides + called numbers + QR to take a ticket. */
export default function DisplayPage() {
  const [data, setData] = useState<DisplayData | null>(null);
  const [qr, setQr] = useState("");
  const load = useCallback(() => {
    api<DisplayData>("/public/display").then(setData, () => undefined);
  }, []);
  useQueueEvents(load);

  useEffect(() => {
    QRCode.toString(`${window.location.origin}/ambil`, { type: "svg", margin: 1, color: { dark: "#0F3B25", light: "#F6ECD6" } }).then(setQr);
  }, []);

  const dine = data?.called.filter((c) => c.type === "dine_in").slice(0, 4) ?? [];
  const ta = data?.called.filter((c) => c.type === "take_away").slice(0, 2) ?? [];

  return (
    <main
      style={{
        height: "100dvh",
        padding: 24,
        background: "var(--green-dark)",
        color: "var(--cream)",
        display: "grid",
        gridTemplateColumns: "minmax(0, 1.6fr) minmax(0, 1fr)",
        gap: 24,
        overflow: "hidden",
      }}
    >
      <section className="clay-d" style={{ borderRadius: 40, overflow: "hidden", position: "relative", background: "var(--green-mid)" }}>
        <Slides slides={data?.slides ?? []} storeName={data?.storeName ?? ""} />
      </section>
      <section style={{ display: "flex", flexDirection: "column", gap: 16, minHeight: 0 }}>
        <div className="display-font" style={{ textAlign: "center", fontSize: 40, color: "var(--gold)" }}>
          {data?.storeName ?? "…"}
        </div>
        <div className="clay-d" style={{ background: "var(--green-mid)", borderRadius: 32, padding: 20, display: "flex", flexDirection: "column", gap: 12, flex: 1, minHeight: 0 }}>
          <Heading color="var(--gold)">Dine In · meja siap</Heading>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
            {dine.length === 0 && <Empty />}
            {dine.map((c) => (
              <div key={c.number} className="clay-gold" style={{ background: "var(--gold)", color: "var(--ink)", borderRadius: 22, padding: "12px 16px" }}>
                <div className="display-font" style={{ fontSize: "clamp(28px, 3.4vw, 52px)", lineHeight: 1.05 }}>
                  {c.number}
                </div>
                <div style={{ fontSize: 16, fontWeight: 800 }}>
                  {c.pax} pax{c.tableLabel ? ` · Meja ${c.tableLabel}` : ""}
                </div>
              </div>
            ))}
          </div>
          <Heading color="#F3A6A6">Take Away · ke kasir</Heading>
          <div style={{ display: "grid", gap: 12 }}>
            {ta.length === 0 && <Empty />}
            {ta.map((c) => (
              <div
                key={c.number}
                className="clay-red"
                style={{ background: "var(--red)", color: "#fff", borderRadius: 22, padding: "12px 16px", display: "flex", justifyContent: "space-between", alignItems: "center" }}
              >
                <span className="display-font" style={{ fontSize: "clamp(28px, 3.4vw, 52px)", lineHeight: 1.05 }}>
                  {c.number}
                </span>
                <span style={{ fontSize: 16, fontWeight: 800 }}>Silakan bayar</span>
              </div>
            ))}
          </div>
        </div>
        <div className="clay-d" style={{ background: "var(--green-mid)", borderRadius: 32, padding: 16, display: "flex", gap: 16, alignItems: "center" }}>
          <div style={{ width: 130, height: 130, borderRadius: 16, overflow: "hidden", flexShrink: 0 }} dangerouslySetInnerHTML={{ __html: qr }} />
          <div>
            <div className="display-font" style={{ fontSize: 24 }}>
              Ambil nomor antrean
            </div>
            <p style={{ margin: "6px 0", fontSize: 15, color: "#D9CDB4" }}>Scan pakai kamera HP, isi nama &amp; jumlah tamu.</p>
            <div style={{ fontSize: 16, fontWeight: 700 }}>
              Menunggu: Dine In {data?.waiting.dine_in ?? 0} · Take Away {data?.waiting.take_away ?? 0}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

function Heading({ children, color }: { children: React.ReactNode; color: string }) {
  return <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: ".08em", textTransform: "uppercase", color }}>{children}</div>;
}

function Empty() {
  return <div style={{ fontSize: 16, color: "#9FB8A8", padding: "8px 4px" }}>Belum ada nomor dipanggil</div>;
}

function Slides({ slides, storeName }: { slides: DisplayData["slides"]; storeName: string }) {
  const [i, setI] = useState(0);
  const current = slides.length ? slides[i % slides.length] : null;

  // Depend on primitives, not `current`: each poll returns new slide objects,
  // which would restart the timer before it fires.
  const imageSec = current && current.mediaType !== "video" ? current.durationSec : 0; // videos advance on end
  useEffect(() => {
    if (!imageSec) return;
    const t = setTimeout(() => setI((n) => n + 1), imageSec * 1000);
    return () => clearTimeout(t);
  }, [imageSec, i]);

  if (!current) {
    return (
      <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", padding: 40 }}>
        <div>
          <div className="display-font" style={{ fontSize: 64, color: "var(--gold)" }}>
            {storeName}
          </div>
          <p style={{ fontSize: 20, color: "#D9CDB4" }}>Slide promo bisa diatur di halaman Admin.</p>
        </div>
      </div>
    );
  }
  const style = { position: "absolute" as const, inset: 0, width: "100%", height: "100%", objectFit: "cover" as const };
  return current.mediaType === "video" ? (
    <video key={`${current.id}-${i}`} src={current.url} style={style} autoPlay muted playsInline onEnded={() => setI((n) => n + 1)} onError={() => setI((n) => n + 1)} />
  ) : (
    // eslint-disable-next-line @next/next/no-img-element -- admin uploads served by the API
    <img key={current.id} src={current.url} alt="" style={style} />
  );
}
