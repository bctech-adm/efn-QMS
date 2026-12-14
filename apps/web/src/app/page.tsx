import Link from "next/link";

const links = [
  { href: "/ambil", title: "Ambil antrean", desc: "Pelanggan daftar dari HP" },
  { href: "/kiosk", title: "Kiosk", desc: "Tablet di toko, dengan cetak tiket" },
  { href: "/display", title: "Layar antrean", desc: "Monitor nomor dipanggil + promo" },
  { href: "/staff", title: "Konsol staf", desc: "Panggil, duduk, terlewat, cetak ulang" },
  { href: "/admin", title: "Admin", desc: "Pengaturan, slide, akun, laporan" },
];

export default function Home() {
  return (
    <main className="phone-shell" style={{ maxWidth: 560 }}>
      <div className="brand" style={{ fontSize: 34, marginTop: 24 }}>
        Oriental Kopi<small>Sistem antrean</small>
      </div>
      <nav style={{ display: "grid", gap: 14 }}>
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="clay" style={{ padding: "18px 22px", textDecoration: "none", color: "inherit", display: "block" }}>
            <span style={{ display: "block", fontSize: 18, fontWeight: 800 }}>{l.title}</span>
            <span className="muted" style={{ fontSize: 14 }}>
              {l.desc}
            </span>
          </Link>
        ))}
      </nav>
    </main>
  );
}
