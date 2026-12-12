// Helpers for reading visitor details from a request.

export const VISITOR_COOKIE = 'atyr_vid';

// Link-preview fetchers and crawlers. Their visits are logged but marked as bots.
export const BOT_UA =
  /bot|crawler|spider|facebookexternalhit|whatsapp|telegram|slack|discord|twitter|preview|headless|lighthouse/i;

/**
 * The visitor's real IP address.
 * - Behind Cloudflare: CF-Connecting-IP
 * - On Vercel / Nginx: X-Real-IP or the first X-Forwarded-For entry
 * Only trust these headers if your host or proxy sets them (see README).
 */
export function getClientIp(h: Headers): string {
  const cf = h.get('cf-connecting-ip');
  if (cf) return cf.trim();
  const real = h.get('x-real-ip');
  if (real) return real.trim();
  const xff = h.get('x-forwarded-for');
  if (xff) return xff.split(',')[0].trim();
  return 'unknown';
}

// Country from the CDN, when it provides one.
export function getCountry(h: Headers): string {
  return h.get('cf-ipcountry') || h.get('x-vercel-ip-country') || '';
}

export function clip(value: unknown, max: number): string {
  return String(value ?? '').trim().slice(0, max);
}

const TRACKED_PARAMS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'fbclid',
  'ttclid',
  'gclid',
];

export function pickUtm(input: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!input || typeof input !== 'object') return out;
  const obj = input as Record<string, unknown>;
  for (const key of TRACKED_PARAMS) {
    if (obj[key] != null && obj[key] !== '') out[key] = clip(obj[key], 200);
  }
  return out;
}
