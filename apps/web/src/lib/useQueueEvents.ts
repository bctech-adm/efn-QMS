"use client";
import { useEffect, useRef } from "react";

/**
 * Runs `onChange` once on mount and again on every queue change pushed by the
 * API (SSE). EventSource reconnects by itself; a slow poll covers missed events.
 */
export function useQueueEvents(onChange: () => void, pollMs = 30_000): void {
  const cb = useRef(onChange);
  useEffect(() => {
    cb.current = onChange;
  });
  useEffect(() => {
    const run = () => cb.current();
    run();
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
