"use client";
import { useEffect, useRef } from "react";

/**
 * Runs `onChange` once on mount and again on every queue change pushed by the
 * API (SSE). EventSource reconnects by itself; a slow poll covers missed events.
 * When NEXT_PUBLIC_QUEUE_POLL_MS is set (serverless hosting, where SSE can't
 * reach every instance), it polls at that interval instead and skips SSE.
 */
const POLL_ONLY_MS = Number(process.env.NEXT_PUBLIC_QUEUE_POLL_MS) || 0;

export function useQueueEvents(onChange: () => void, pollMs = 30_000): void {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  useEffect(() => {
    const run = () => cb.current();
    run();
    if (POLL_ONLY_MS) {
      const timer = setInterval(run, POLL_ONLY_MS);
      return () => clearInterval(timer);
    }
    const es = new EventSource("/api/public/events");
    es.addEventListener("queue", run);
    es.addEventListener("open", run);
    const timer = setInterval(run, pollMs);
    return () => {
      es.close();
      clearInterval(timer);
    };
  }, [pollMs]);
}
