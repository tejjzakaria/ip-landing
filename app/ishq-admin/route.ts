// Password-protected view of orders and visits: /ishq-admin  (CSV export: /ishq-admin?format=csv)
// Set LEADS_ADMIN_USER and LEADS_ADMIN_PASSWORD in your environment.
import { timingSafeEqual } from 'crypto';
import { NextRequest } from 'next/server';
import { ORDERS_FILE, VISITS_FILE, readLines, storageInfo, type Order, type Visit } from '../../lib/leads/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

function authorized(req: NextRequest, user: string, pass: string): boolean {
  const [scheme, encoded] = (req.headers.get('authorization') || '').split(' ');
  if (scheme !== 'Basic' || !encoded) return false;
  const decoded = Buffer.from(encoded, 'base64').toString('utf8');
  const i = decoded.indexOf(':');
  if (i < 0) return false;
  return safeEqual(decoded.slice(0, i), user) && safeEqual(decoded.slice(i + 1), pass);
}

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (v: unknown) => String(v ?? '').replace(/[&<>"']/g, (c) => ENTITIES[c] ?? c);

function hostOf(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url.slice(0, 60);
  }
}

const fmt = (iso: string) =>
  new Date(iso).toLocaleString('fr-MA', { timeZone: 'Africa/Casablanca', dateStyle: 'short', timeStyle: 'short' });

const csvCell = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;

function countBy<T>(items: T[], key: (t: T) => string): [string, number][] {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    if (k) m.set(k, (m.get(k) || 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}

export async function GET(req: NextRequest) {
  const user = process.env.LEADS_ADMIN_USER;
  const pass = process.env.LEADS_ADMIN_PASSWORD;
  if (!user || !pass) {
    return new Response('Set LEADS_ADMIN_USER and LEADS_ADMIN_PASSWORD to use this page.', { status: 503 });
  }
  if (!authorized(req, user, pass)) {
    return new Response('Authentication required', {
      status: 401,
      headers: { 'WWW-Authenticate': 'Basic realm="ATYR leads", charset="UTF-8"' },
    });
  }

  const [orders, visits] = await Promise.all([readLines<Order>(ORDERS_FILE), readLines<Visit>(VISITS_FILE)]);
  orders.reverse();

  if (req.nextUrl.searchParams.get('format') === 'csv') {
    const cols: (keyof Order)[] = [
      'at', 'id', 'status', 'risk', 'score', 'flags', 'name', 'phone', 'city', 'address',
      'size', 'qty', 'total', 'ip', 'country', 'visitorId', 'referrer', 'utm', 'userAgent',
    ];
    const rows = orders.map((o) =>
      cols
        .map((c) => {
          const v = o[c];
          return csvCell(Array.isArray(v) ? v.join(' ') : typeof v === 'object' ? JSON.stringify(v) : v);
        })
        .join(','),
    );
    return new Response('﻿' + [cols.join(','), ...rows].join('\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="ishq-orders.csv"',
        'Cache-Control': 'no-store',
      },
    });
  }

  const now = Date.now();
  const human = visits.filter((v) => !v.bot);
  const last24 = human.filter((v) => now - Date.parse(v.at) < 24 * 60 * 60 * 1000);
  const uniqueVisitors = new Set(human.map((v) => v.visitorId)).size;
  const uniqueIps = new Set(human.map((v) => v.ip)).size;
  const realOrders = orders.filter((o) => o.status === 'new').length;
  const conversion = uniqueVisitors ? ((realOrders / uniqueVisitors) * 100).toFixed(1) : '0';

  // Visitors per IP: many visitors on one IP usually means a shared mobile network.
  const ipVisitors = new Map<string, Set<string>>();
  for (const v of human) {
    if (!ipVisitors.has(v.ip)) ipVisitors.set(v.ip, new Set());
    ipVisitors.get(v.ip)!.add(v.visitorId);
  }
  const topIps = countBy(human, (v) => v.ip).slice(0, 15);
  const sources = countBy(human, (v) => v.utm?.utm_source || (v.referrer ? hostOf(v.referrer) : 'direct')).slice(0, 10);

  const riskColor = { green: '#1e7b3a', yellow: '#a06800', red: '#b3261e' } as const;

  const orderRows = orders
    .map(
      (o) => `<tr>
  <td>${esc(fmt(o.at))}</td>
  <td><span class="pill" style="background:${riskColor[o.risk] ?? '#555'}">${esc(o.risk)} ${o.score}</span><br><small>${esc(o.status)}</small></td>
  <td>${esc(o.name)}</td>
  <td dir="ltr"><a href="tel:${esc(o.phone)}">${esc(o.phone)}</a></td>
  <td>${esc(o.city)}<br><small>${esc(o.address)}</small></td>
  <td>${esc(o.size)} × ${o.qty}<br><b>${o.total} MAD</b></td>
  <td dir="ltr">${esc(o.ip)}<br><small>${esc(o.country)} · ${esc(o.visitorId.slice(0, 8))}</small></td>
  <td dir="ltr"><small>${esc(o.flags.join(', '))}</small></td>
  <td dir="ltr"><small>${esc(o.utm?.utm_source || '')}</small></td>
  <td dir="ltr"><small>${esc(o.id)}</small></td>
</tr>`,
    )
    .join('');

  const visitRows = [...visits]
    .reverse()
    .slice(0, 100)
    .map(
      (v) => `<tr${v.bot ? ' class="bot"' : ''}>
  <td>${esc(fmt(v.at))}</td>
  <td dir="ltr">${esc(v.ip)}</td>
  <td>${esc(v.country)}</td>
  <td dir="ltr"><small>${esc(v.visitorId.slice(0, 8))}</small></td>
  <td dir="ltr"><small>${esc(v.utm?.utm_source || v.referrer || 'direct')}</small></td>
  <td dir="ltr"><small>${esc(v.userAgent.slice(0, 90))}</small>${v.bot ? ' <b>bot</b>' : ''}</td>
</tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>عشق — الطلبات والزيارات</title>
<style>
body{font-family:system-ui,sans-serif;margin:0;padding:24px;background:#f7f1ea;color:#2a1a1f}
h1,h2{margin:0 0 12px}h2{margin-top:32px}
.stats{display:flex;gap:12px;flex-wrap:wrap}
.stat{background:#fff;border:1px solid #e6d8cc;border-radius:12px;padding:12px 16px;min-width:130px}
.stat b{display:block;font-size:24px}
table{width:100%;border-collapse:collapse;background:#fff;font-size:14px}
th,td{padding:8px;border-bottom:1px solid #eee;text-align:right;vertical-align:top}
th{background:#f1e7dd;position:sticky;top:0}
.pill{color:#fff;border-radius:999px;padding:1px 8px;font-size:12px;white-space:nowrap}
tr.bot{opacity:.5}.wrap{overflow-x:auto}
a.btn{display:inline-block;background:#6b1f35;color:#fff;padding:8px 14px;border-radius:8px;text-decoration:none}
small{color:#6e5a5f}
.warn{background:#fff3cd;border:1px solid #e0c36a;border-radius:8px;padding:10px 14px}
</style></head><body>
<h1>عشق — الطلبات والزيارات</h1>
${
  storageInfo().permanent
    ? ''
    : '<p class="warn">⚠️ التخزين مؤقت: البيانات تُحذف تلقائيًا على Vercel. اربط Upstash Redis بالمشروع (راجع README).</p>'
}
<div class="stats">
  <div class="stat"><b>${human.length}</b>زيارات (بدون الروبوتات)</div>
  <div class="stat"><b>${last24.length}</b>آخر 24 ساعة</div>
  <div class="stat"><b>${uniqueVisitors}</b>زوار مختلفون</div>
  <div class="stat"><b>${uniqueIps}</b>عناوين IP مختلفة</div>
  <div class="stat"><b>${realOrders}</b>طلبات جديدة</div>
  <div class="stat"><b>${conversion}%</b>نسبة التحويل</div>
</div>

<h2>الطلبات</h2>
<p><a class="btn" href="?format=csv">تحميل CSV</a>
<small>أخضر: أرسل مباشرة · أصفر: أكّد بالهاتف · أحمر: مكرر أو مشبوه</small></p>
<div class="wrap"><table>
<tr><th>الوقت</th><th>الخطر</th><th>الاسم</th><th>الهاتف</th><th>العنوان</th><th>الطلب</th><th>IP</th><th>ملاحظات</th><th>المصدر</th><th>الرقم</th></tr>
${orderRows || '<tr><td colspan="10">لا توجد طلبات بعد.</td></tr>'}
</table></div>

<h2>أكثر عناوين IP زيارة</h2>
<p><small>عدة زوار مختلفين على نفس الـ IP يعني غالبًا شبكة هاتف مشتركة، وليس شخصًا واحدًا.</small></p>
<div class="wrap"><table>
<tr><th>IP</th><th>الزيارات</th><th>زوار مختلفون</th></tr>
${topIps.map(([ip, n]) => `<tr><td dir="ltr">${esc(ip)}</td><td>${n}</td><td>${ipVisitors.get(ip)?.size ?? 0}</td></tr>`).join('')}
</table></div>

<h2>مصادر الزيارات</h2>
<div class="wrap"><table>
<tr><th>المصدر</th><th>الزيارات</th></tr>
${sources.map(([s, n]) => `<tr><td dir="ltr">${esc(s)}</td><td>${n}</td></tr>`).join('')}
</table></div>

<h2>آخر 100 زيارة</h2>
<div class="wrap"><table>
<tr><th>الوقت</th><th>IP</th><th>البلد</th><th>الزائر</th><th>المصدر</th><th>الجهاز</th></tr>
${visitRows || '<tr><td colspan="6">لا توجد زيارات بعد.</td></tr>'}
</table></div>
</body></html>`;

  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
