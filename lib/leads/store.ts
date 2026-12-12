// Simple file storage: one JSON object per line, under data/leads/.
// Works on a VPS or any normal Node server. On serverless hosts (Vercel,
// Netlify) the disk isn't permanent, so swap these functions for a database (see README).

import { promises as fs } from 'fs';
import path from 'path';

const DIR = process.env.LEADS_DIR || path.join(process.cwd(), 'data', 'leads');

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

export async function appendLine(file: string, data: unknown): Promise<void> {
  await fs.mkdir(DIR, { recursive: true });
  await fs.appendFile(path.join(DIR, file), JSON.stringify(data) + '\n', 'utf8');
}

export async function readLines<T>(file: string): Promise<T[]> {
  let text: string;
  try {
    text = await fs.readFile(path.join(DIR, file), 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
  const out: T[] = [];
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line) as T);
    } catch {
      // skip a damaged line instead of failing
    }
  }
  return out;
}

// One phone number per line in data/leads/blacklist.txt (any format).
// Add customers who refused delivery or never answer.
export async function readBlacklist(normalize: (p: string) => string | null): Promise<Set<string>> {
  let text = '';
  try {
    text = await fs.readFile(path.join(DIR, BLACKLIST_FILE), 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err;
  }
  const set = new Set<string>();
  for (const raw of text.split('\n')) {
    const p = normalize(raw.split('#')[0]);
    if (p) set.add(p);
  }
  return set;
}
