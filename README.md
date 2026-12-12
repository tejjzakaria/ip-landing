# ATYR — Ishq landing page with visit and order logging

An Arabic (RTL) landing page for عشق at `/ishq` with:

- a cash-on-delivery order form (sizes 15 / 30 / 118 ml, quantity, name, phone, city, address)
- a log of every visit: IP, country, device, referrer, ad source (utm, fbclid, ttclid)
- a log of every order with its IP, plus a risk score for fake and duplicate orders
- a password-protected admin page at `/ishq-admin`, with CSV export

## 1. Copy the files into your Next.js project (App Router)

```
app/ishq/page.tsx            landing page
app/ishq/OrderForm.tsx       order form
app/ishq/VisitTracker.tsx    sends one visit log per page load
app/ishq/ishq.module.css     styles
app/api/track/route.ts       saves visits
app/api/orders/route.ts      saves and scores orders
app/ishq-admin/route.ts      admin view
lib/leads/*.ts               shared helpers and storage
```

If your project keeps code in `src/`, put `app/` and `lib/` inside `src/`. The imports are relative, so they keep working.
If `/ishq` or `/api/orders` already exists in your store, rename the folders.

## 2. Images

Edit `IMAGES` at the top of `app/ishq/page.tsx` so it points to your existing photos in `/public`
(hero, on-skin and size lineup).

## 3. Environment variables

```
LEADS_ADMIN_USER=your-username
LEADS_ADMIN_PASSWORD=a-long-random-password
# optional, default is ./data/leads
LEADS_DIR=/var/lib/atyr/leads
```

Add `data/leads/` to `.gitignore`. It contains customer data.

## 4. Getting the real IP address

`lib/leads/request.ts` reads, in order: `CF-Connecting-IP` (Cloudflare), `X-Real-IP`, then the first `X-Forwarded-For` entry.

- **Behind Cloudflare, Vercel, or Nginx with `proxy_set_header X-Real-IP $remote_addr;`**: works as is.
- **Node exposed directly with no proxy**: visitors can fake these headers. Put Nginx or Cloudflare in front.

## 5. Where the logs are saved

By default they go to `data/leads/visits.jsonl` and `data/leads/orders.jsonl` (one JSON per line).
This works on a VPS or any normal Node server.

**On Vercel, Netlify or other serverless hosts the disk is wiped between requests.** There, replace `appendLine`,
`readLines` and `readBlacklist` in `lib/leads/store.ts` with your database (Postgres, MongoDB, Supabase, etc.).
They're the only three functions that touch storage.

## 6. How orders are scored

| Check | Points |
| --- | --- |
| Same phone ordered in the last 48 h → marked `duplicate` | +60 |
| Same device (cookie) ordered in the last 30 min | +30 |
| Same IP ordered in the last hour (1–2 orders / 3+) | +10 / +35 |
| Phone in `data/leads/blacklist.txt` | +80 |
| Junk phone (0600000000, 0612345678…) | +50 |
| Junk name (test, aaaa…) | +30 |
| Form filled in under 2.5 seconds | +35 |
| Bot or empty user agent | +40 |

**Green (0–24):** ship. **Yellow (25–59):** confirm by phone. **Red (60+):** duplicate or likely fake.
Same-IP orders carry low weight because Moroccan mobile networks put many customers on one IP.

Other protections:
- The hidden honeypot field catches bots. They see "success", and the order is saved as `bot`.
- Max 10 orders per IP per 10 minutes.
- Prices come from the server, so nobody can change them in the browser.
- Phone numbers are normalized: `06 61 23 45 67`, `+212661234567` and `00212661234567` are all saved as `0661234567`.

**Blacklist:** add one phone number per line to `data/leads/blacklist.txt` for customers who refused delivery.
You can add a note after `#`.

## 7. Privacy (Law 09-08)

The page footer tells visitors that IP, device and source are logged for statistics and fraud prevention.
Keep that notice. Check whether you need to declare this processing to the CNDP (cndp.ma).
Delete old logs you no longer need.

## 8. Test

1. Open `/ishq` on your phone using mobile data, then on Wi-Fi.
2. Place a test order, then place it again with the same phone.
3. Open `/ishq-admin`. You should see two visits with different IPs, one green order and one red `duplicate`.
