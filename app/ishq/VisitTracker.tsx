'use client';

// Logs one visit per page load. The server reads the IP address from the request.
import { useEffect } from 'react';

let lastSent = 0;

export default function VisitTracker({ path }: { path: string }) {
  useEffect(() => {
    // React dev mode mounts effects twice; ignore the repeat.
    if (Date.now() - lastSent < 2000) return;
    lastSent = Date.now();

    const utm: Record<string, string> = {};
    new URLSearchParams(window.location.search).forEach((v, k) => {
      utm[k] = v;
    });

    fetch('/api/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path, referrer: document.referrer, utm }),
      keepalive: true,
    }).catch(() => {});
  }, [path]);

  return null;
}
