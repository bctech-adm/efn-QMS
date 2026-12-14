import { Suspense } from "react";
import { TicketStatus } from "./TicketStatus";

export default function TicketPage({ params }: PageProps<"/t/[token]">) {
  return (
    <Suspense fallback={<p style={{ padding: 24 }}>Memuat tiket…</p>}>
      <TicketFromParams params={params} />
    </Suspense>
  );
}

async function TicketFromParams({ params }: { params: PageProps<"/t/[token]">["params"] }) {
  const { token } = await params;
  return <TicketStatus token={token} />;
}
