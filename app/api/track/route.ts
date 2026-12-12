// Logs one visit to the landing page: IP, country, device, referrer, ad source.
import { randomUUID } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { BOT_UA, VISITOR_COOKIE, clip, getClientIp, getCountry, pickUtm } from '../../../lib/leads/request';
import { VISITS_FILE, appendLine, type Visit } from '../../../lib/leads/store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    // empty or bad body: still log the visit
  }

  const ua = req.headers.get('user-agent') || '';
  const existing = req.cookies.get(VISITOR_COOKIE)?.value;
  const visitorId: string = existing && /^[\w-]{8,64}$/.test(existing) ? existing : randomUUID();
  const isNew = visitorId !== existing;

  const visit: Visit = {
    at: new Date().toISOString(),
    ip: getClientIp(req.headers),
    country: getCountry(req.headers),
    visitorId,
    path: clip(body.path, 200) || '/ishq',
    referrer: clip(body.referrer, 500),
    utm: pickUtm(body.utm),
    userAgent: clip(ua, 300),
    bot: !ua || BOT_UA.test(ua),
  };

  try {
    await appendLine(VISITS_FILE, visit);
  } catch (err) {
    console.error('[leads] could not save visit', err);
  }

  const res = new NextResponse(null, { status: 204 });
  if (isNew) {
    res.cookies.set(VISITOR_COOKIE, visitorId, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 365,
      path: '/',
    });
  }
  return res;
}
