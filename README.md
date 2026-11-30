# Smile Studio – dental clinic in Mechelen

A demo dental clinic site that answers the questions patients actually have: are you open right now, what does a treatment cost, what does the health fund pay, and which dentist works on which day. Patients can request an appointment for a day that really works.

All dentists, prices and reimbursement rules are fictional. No emails are sent and nobody is called.

## Features

**Public site (EN / NL / FR)**
- **Open now?** A badge on the home page computed from the opening hours (Brussels time), Belgian public holidays and the clinic's own closure days: "Open now until 12:30" or "Closed now · Opens tomorrow at 08:00".
- Treatments with a price range, duration and reimbursement category; a **reimbursement calculator** (treatment and age → what the health fund pays and what you pay, as ranges; fictional demo rules).
- Dentists with their working days, languages and whether they are taking new patients.
- **Request an appointment:** treatment, dentist (or any), a day and morning/afternoon. The page warns when the dentist does not work that day; the server enforces the day rules. Saturdays are mornings only. Contact form (honeypot, limits). The sitemap lists public pages only.

**Staff area (`/{lang}/admin`, roles OWNER and STAFF = receptionist)**
- Dashboard: new, contacted and booked requests, dentists taking patients, upcoming closure days.
- Requests: mark contacted → booked, or decline. Messages inbox.
- Owner only: treatments (prices, minutes, reimbursement category, on the list), dentists (working days, languages, taking new patients), **closure days** (the note says how many open requests were for that day), activity log.

## Rules (tested)
- Opening hours: Monday to Friday 08:00–12:30 and 13:30–18:00, Saturday 09:00–13:00, closed on Sundays, Belgian public holidays (fixed dates plus Easter Monday, Ascension and Whit Monday from the Easter calculation) and closure days. The next opening skips closed days.
- Reimbursement (fictional): preventive care free for under-18s, otherwise half up to €30; restorative care 40% up to €150; orthodontics 60% up to €400 for under-15s, nothing after; cosmetic never.
- A day can be requested from 2 to 60 days ahead, on a day the chosen dentist works, when the clinic is open; dentists who do not take new patients are refused; one open request per person and treatment (partial unique index: 3 simultaneous requests → 1 row); 3 requests per email per day.
- Database CHECKs keep dentist weekdays (Monday–Saturday), prices (min ≤ max) and the part of day valid.

## Stack
Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · PostgreSQL + Prisma 7 · Auth.js v5 · Zod · Vitest · Playwright. Shared shell (`src/lib/common.ts`, `svc.ts`, `admin-run.ts`, contact form, messages inbox) plus the clinic domain in `src/lib/rules.ts` (pure) and `clinic.ts` (service). Dictionaries are generated from `scripts/dictionary.py`.

## Run locally
```bash
npm install
cp .env.example .env        # fill in DATABASE_URL, DIRECT_URL, AUTH_SECRET
npx prisma migrate deploy
npx prisma db seed          # demo data; also resets it (dates relative to today)
npm run dev
```
Demo logins (fake, password `demo1234`): `owner@dentalshow.demo`, `reception@dentalshow.demo`.

## Tests
```bash
npx vitest run              # 15 rule unit tests + 7 integration tests (use the configured database)
npm run build && npx playwright test
BASE_URL=https://your-deployment.vercel.app npx playwright test
node scripts/check-i18n.mjs
```

## Deploy
Vercel (Hobby) + Neon (free Postgres). Set `DATABASE_URL`, `DIRECT_URL`, `AUTH_SECRET`, `AUTH_TRUST_HOST=true`, `NEXT_PUBLIC_SITE_URL`.

## Limitations
An appointment is a request that reception confirms (no live agenda, no exact times); no emails or SMS; reimbursement rules are fictional and the opening hours are fixed in code (closure days are editable); no patient records or medical data.
