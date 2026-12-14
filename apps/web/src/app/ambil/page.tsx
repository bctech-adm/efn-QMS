"use client";
import { useRouter } from "next/navigation";
import { RegisterForm } from "@/components/RegisterForm";

export default function TakeTicketPage() {
  const router = useRouter();
  return (
    <main className="phone-shell">
      <div className="brand">
        Oriental Kopi<small>Ambil nomor antrean</small>
      </div>
      <RegisterForm submitLabel="Ambil nomor" onCreated={(t) => router.push(`/t/${t.token}`)} />
      <p className="muted" style={{ margin: 0, fontSize: 12, textAlign: "center", lineHeight: 1.5 }}>
        Nomor HP dipakai untuk menghubungi kamu soal antrean ini saja.
      </p>
    </main>
  );
}
