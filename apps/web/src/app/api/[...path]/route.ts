import type { NextRequest } from "next/server";

/**
 * Forwards /api/* to the NestJS API at request time, so the browser stays on
 * one origin (session cookie, no CORS). Streams both ways, which keeps SSE live.
 */
const API_URL = () => process.env.API_URL ?? "http://localhost:3001";
const HOP_BY_HOP = ["connection", "keep-alive", "transfer-encoding", "upgrade", "host", "content-length"];

async function proxy(req: NextRequest, ctx: RouteContext<"/api/[...path]">): Promise<Response> {
  const { path } = await ctx.params;
  const target = `${API_URL()}/api/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  const headers = new Headers(req.headers);
  for (const h of HOP_BY_HOP) headers.delete(h);
  const hasBody = req.method !== "GET" && req.method !== "HEAD";
  try {
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: hasBody ? req.body : undefined,
      // @ts-expect-error -- required by Node fetch for a streamed request body
      duplex: hasBody ? "half" : undefined,
      redirect: "manual",
      signal: req.signal,
    });
    const out = new Headers(upstream.headers);
    for (const h of HOP_BY_HOP) out.delete(h);
    out.delete("content-encoding");
    return new Response(upstream.body, { status: upstream.status, headers: out });
  } catch {
    return Response.json({ message: "Server antrean tidak bisa dihubungi" }, { status: 502 });
  }
}

export { proxy as GET, proxy as POST, proxy as PUT, proxy as PATCH, proxy as DELETE };
