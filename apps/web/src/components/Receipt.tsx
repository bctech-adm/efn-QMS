"use client";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import { hhmm, typeLabel, type PublicTicket } from "@/lib/api";

/** 80 mm thermal receipt; only visible when printing. */
export function Receipt({ ticket }: { ticket: PublicTicket }) {
  const [qr, setQr] = useState("");
  useEffect(() => {
    QRCode.toString(`${window.location.origin}/t/${ticket.token}`, { type: "svg", margin: 0, errorCorrectionLevel: "M" }).then(setQr);
  }, [ticket.token]);
  return (
    <div className="print-only" style={{ width: "72mm", margin: "0 auto", padding: "4mm 0", fontFamily: "monospace", color: "#000", textAlign: "center" }}>
      <div style={{ fontSize: 16, fontWeight: 800 }}>{ticket.storeName}</div>
      <div style={{ fontSize: 12 }}>Nomor antrean</div>
      <div style={{ fontSize: 44, fontWeight: 900, lineHeight: 1.1 }}>{ticket.number}</div>
      <div style={{ fontSize: 14, fontWeight: 700 }}>
        {typeLabel[ticket.type]}
        {ticket.pax ? ` · ${ticket.pax} pax` : ""}
      </div>
      <div style={{ fontSize: 12 }}>
        {ticket.customerName} · {ticket.businessDate} {hhmm(ticket.createdAt)}
      </div>
      <div style={{ width: "36mm", margin: "3mm auto" }} dangerouslySetInnerHTML={{ __html: qr }} />
      <div style={{ fontSize: 11 }}>Scan untuk cek status antrean di HP</div>
      <div style={{ fontSize: 11, marginTop: "2mm" }}>Harap hadir saat nomor dipanggil.</div>
    </div>
  );
}

/** Opens the print dialog once the QR code has rendered. */
export function printSoon(): void {
  setTimeout(() => window.print(), 300);
}
