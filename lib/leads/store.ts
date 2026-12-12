// Storage for visits and orders.
//
// 1. Redis (Upstash): used automatically when its env vars are set. Recommended on Vercel.
//    Vercel → Storage / Marketplace → Upstash Redis → connect to this project. That adds
//    KV_REST_API_URL + KV_REST_API_TOKEN (or UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN).
// 2. Files: used otherwise. Permanent on a VPS/normal Node server. On Vercel the only writable
//    folder is /tmp, which is wiped often, so data there is TEMPORARY.

import { promises as fs } from 'fs';
import path from 'path';

export const VISITS_FILE = 'visits.jsonl';
export const ORDERS_FILE = 'orders.jsonl';
const BLACKLIST_FILE = 'blacklist.txt';

export type Visit = {
  at: string;
  ip: string;
  country: string;
  visitorId: string;
  path: string;
  referrer: string;
  utm: Record<string, string>;
  userAgent: string;
  bot: boolean;
};

export type Risk = 'green' | 'yellow' | 'red';

export type Order = {
  id: string;
  at: string;
  status: 'new' | 'duplicate' | 'bot';
  risk: Risk;
  score: number;
  flags: string[];
  name: string;
  phone: string;
  city: string;
  address: string;
  size: string;
  qty: number;
  total: number;
  ip: string;
  country: string;
  visitorId: string;
  userAgent: string;
  referrer: string;
  utm: Record<string, string>;
};

// ---------- Redis (Upstash REST API, no extra package needed) ----------

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const PREFIX = process.env.LEADS_REDIS_PREFIX || 'ishq:';

async function redis<T>(command: (string | number)[]): Promise<T> {
  const res = await fetch(REDIS_URL!, {
    method: 'POST',
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(command),
    cache: 'no-store',
  });
  const data = (await res.json()) as { result?: T; error?: string };
  if (!res.ok || data.error) throw new Error(`Redis error: ${data.error || res.status}`);
  return data.result as T;
}

const redisKey = (file: string) => PREFIX + file.replace(/\.\w+$/, ''); // visits.jsonl → ishq:visits

// ---------- Files ----------

const DIR =
  process.env.LEADS_DIR ||
  (process.env.VERCEL ? '/tmp/leads' : path.join(process.cwd(), 'data', 'leads'));

// ---------- Public API ----------

export type StorageInfo = { kind: 'redis' | 'file'; permanent: boolean };

export function storageInfo(): StorageInfo {
  if (REDIS_URL && REDIS_TOKEN) return { kind: 'redis', permanent: true };
  return { kind: 'file', permanent: !process.env.VERCEL || Boolean(process.env.LEADS_DIR) };
}

export async function appendLine(file: string, data: unknown): Promise<void> {
  if (REDIS_URL && REDIS_TOKEN) {
    await redis(['RPUSH', redisKey(file), JSON.stringify(data)]);
    return;
  }
  await fs.mkdir(DIR, { recursive: true });
  await fs.appendFile(path.join(DIR, file), JSON.stringify(data) + '\n', 'utf8');
}

function parseLines<T>(lines: string[]): T[] {
  const out: T[] = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line) as T);
    } catch {
      // skip a damaged line instead of failing
    }
  }
  return out;
}

export async function readLines<T>(file: string): Promise<T[]> {
  if (REDIS_URL && REDIS_TOKEN) {
    return parseLines<T>((await redis<string[]>(['LRANGE', redisKey(file), 0, -1])) || []);
  }
  try {
    return parseLines<T>((await fs.readFile(path.join(DIR, file), 'utf8')).split('\n'));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
}

// Phone numbers of customers who refused delivery or never answer.
// Redis: add with `SADD ishq:blacklist 0612345678` in the Upstash console.
// Files: one number per line in blacklist.txt (text after # is ignored).
export async function readBlacklist(normalize: (p: string) => string | null): Promise<Set<string>> {
  let raw: string[] = [];
  if (REDIS_URL && REDIS_TOKEN) {
    raw = (await redis<string[]>(['SMEMBERS', PREFIX + 'blacklist'])) || [];
  } else {
    try {
      raw = (await fs.readFile(path.join(DIR, BLACKLIST_FILE), 'utf8')).split('\n');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
    }
  }
  const set = new Set<string>();
  for (const line of raw) {
    const p = normalize(line.split('#')[0]);
    if (p) set.add(p);
  }
  return set;
}
