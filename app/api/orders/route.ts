// Receives orders, saves them with the IP address, and scores them for fake/duplicate risk.
import { randomBytes } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { isJunkPhone, normalizeMoroccanPhone } from '../../../lib/leads/phone';
import { MAX_QTY, findSize } from '../../../lib/leads/product';
import { BOT_UA, VISITOR_COOKIE, clip, getClientIp, getCountry, pickUtm } from '../../../lib/leads/request';
import { ORDERS_FILE, appendLine, readBlacklist, readLines, type Order } from '../../../lib/leads/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const HOUR = 60 * 60 * 1000;
const DUPLICATE_WINDOW = 48 * HOUR; // same phone within 48h = duplicate
const MIN_FILL_MS = 2500; // faster than this is almost certainly a bot or script

// Per-IP limit. Kept generous because many mobile customers share one IP.
const RATE_LIMIT = 10;
const RATE_WINDOW = 10 * 60 * 1000;
const hits = new Map<string, number[]>();

function rateLimited(ip: string, now: number): boolean {
  if (ip === 'unknown') return false;
  const recent = (hits.get(ip) || []).filter((t) => now - t < RATE_WINDOW);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => now - t < RATE_WINDOW)) hits.delete(k);
  }
  return recent.length > RATE_LIMIT;
}

function newOrderId(): string {
  return 'ISQ-' + Date.now().toString(36).toUpperCase() + randomBytes(2).toString('hex').toUpperCase();
}

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'طلب غير صالح.' }, { status: 400 });
  }

  const now = Date.now();
  const ip = getClientIp(req.headers);
  const ua = clip(req.headers.get('user-agent'), 300);
  const visitorId = req.cookies.get(VISITOR_COOKIE)?.value || 'none';

  if (rateLimited(ip, now)) {
    return NextResponse.json(
      { ok: false, error: 'محاولات كثيرة من نفس الشبكة، المرجو المحاولة بعد قليل.' },
      { status: 429 },
    );
  }

  const base = {
    at: new Date(now).toISOString(),
    ip,
    country: getCountry(req.headers),
    visitorId,
    userAgent: ua,
    referrer: clip(body.referrer, 500),
    utm: pickUtm(body.utm),
  };

  const name = clip(body.name, 80);
  const city = clip(body.city, 60);
  const address = clip(body.address, 300);
  const sizeDef = findSize(String(body.size ?? ''));
  const qty = Number(body.qty);

  // Honeypot filled in: a bot. Save it (so you can see it) and pretend it worked.
  if (clip(body.website, 200)) {
    const botOrder: Order = {
      ...base,
      id: newOrderId(),
      status: 'bot',
      risk: 'red',
      score: 100,
      flags: ['honeypot'],
      name,
      phone: clip(body.phone, 30),
      city,
      address,
      size: sizeDef?.id ?? '',
      qty: Number.isFinite(qty) ? qty : 0,
      total: 0,
    };
    await appendLine(ORDERS_FILE, botOrder).catch(() => {});
    return NextResponse.json({ ok: true, message: 'شكرًا! تم تسجيل طلبك.' });
  }

  // Validation
  const errors: Record<string, string> = {};
  const phone = normalizeMoroccanPhone(body.phone);
  if (name.length < 3) errors.name = 'المرجو إدخال الاسم الكامل.';
  if (!phone) errors.phone = 'رقم الهاتف غير صحيح (مثال: 0612345678).';
  if (!city) errors.city = 'المرجو اختيار المدينة.';
  if (address.length < 8) errors.address = 'المرجو إدخال العنوان بالتفصيل.';
  if (!sizeDef) errors.size = 'المرجو اختيار الحجم.';
  if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) errors.qty = 'الكمية غير صحيحة.';
  if (Object.keys(errors).length || !phone || !sizeDef) {
    return NextResponse.json({ ok: false, errors }, { status: 400 });
  }

  // Risk scoring
  let orders: Order[] = [];
  let blacklist = new Set<string>();
  try {
    [orders, blacklist] = await Promise.all([
      readLines<Order>(ORDERS_FILE),
      readBlacklist(normalizeMoroccanPhone),
    ]);
  } catch (err) {
    console.error('[leads] could not read history', err);
  }

  const recent = (ms: number) => orders.filter((o) => o.status !== 'bot' && now - Date.parse(o.at) < ms);
  const flags: string[] = [];
  let score = 0;

  const dupPhone = recent(DUPLICATE_WINDOW).find((o) => o.phone === phone);
  if (dupPhone) {
    flags.push(`duplicate_phone:${dupPhone.id}`);
    score += 60;
  }

  if (!dupPhone && visitorId !== 'none' && recent(HOUR / 2).some((o) => o.visitorId === visitorId)) {
    flags.push('same_device_30min');
    score += 30;
  }

  const sameIp = ip === 'unknown' ? 0 : recent(HOUR).filter((o) => o.ip === ip).length;
  if (sameIp > 0) {
    flags.push(`same_ip_1h:${sameIp}`);
    score += sameIp >= 3 ? 35 : 10; // light weight: mobile networks share IPs
  }

  if (blacklist.has(phone)) {
    flags.push('blacklisted_phone');
    score += 80;
  }

  if (isJunkPhone(phone)) {
    flags.push('junk_phone');
    score += 50;
  }

  if (/^(test|aaa+|xxx+|asdf|qwerty|azerty)/i.test(name) || /(.)\1{3,}/.test(name)) {
    flags.push('junk_name');
    score += 30;
  }

  const startedAt = Number(body.startedAt);
  if (!Number.isFinite(startedAt) || startedAt <= 0 || now - startedAt < MIN_FILL_MS) {
    flags.push('filled_too_fast');
    score += 35;
  }

  if (!ua || BOT_UA.test(ua)) {
    flags.push('bot_user_agent');
    score += 40;
  }

  score = Math.min(100, score);
  const risk = score >= 60 ? 'red' : score >= 25 ? 'yellow' : 'green';

  const order: Order = {
    ...base,
    id: newOrderId(),
    status: dupPhone ? 'duplicate' : 'new',
    risk,
    score,
    flags,
    name,
    phone,
    city,
    address,
    size: sizeDef.id,
    qty,
    total: sizeDef.price * qty,
  };

  try {
    await appendLine(ORDERS_FILE, order);
  } catch (err) {
    console.error('[leads] could not save order', err, order);
    return NextResponse.json({ ok: false, error: 'حدث خطأ، المرجو المحاولة مرة أخرى.' }, { status: 500 });
  }

  return NextResponse.json({
    ok: true,
    duplicate: Boolean(dupPhone),
    message: dupPhone
      ? 'لقد توصلنا بطلبك مسبقًا، سنتصل بك قريبًا لتأكيده.'
      : 'تم تسجيل طلبك بنجاح، سنتصل بك قريبًا لتأكيده.',
  });
}
