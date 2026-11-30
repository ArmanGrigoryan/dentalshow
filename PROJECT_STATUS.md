# PROJECT_STATUS – 032 Smile Studio (Dental Clinic Showcase)

**Status:** complete except the limitations below.

## Links
- Repo: https://github.com/ArmanGrigoryan/dentalshow (branch `main`)
- Live demo: https://dentalshow-six.vercel.app (Vercel Hobby + Neon free Postgres)
- Demo logins (fake, password `demo1234`): `owner@dentalshow.demo`, `reception@dentalshow.demo`

## Architecture
Dentist (weekly days, languages, accepting) / Treatment (price range, category) / Closure (extra closed days) / Request plus the shell (User, Message, ActivityLog). Pure rules in `src/lib/rules.ts` (Brussels clock, Easter and Belgian holidays, opening hours and next opening, reimbursement by category and age, requestable days, Saturday mornings, status moves); `src/lib/clinic.ts` is the service layer. Database: CHECKs on dentist weekdays, price range and part of day, and a partial unique index (one open request per person and treatment).

## Verified (actually run)
- `npx vitest run`: 22 passed (15 rules: Easter and holidays, open now at block boundaries, lunch, next-morning and Saturday/Sunday skips, holidays and closure days, DST; reimbursement for each category with caps and age limits; requestable days; moves; 7 integration: good and refused requests, daily limit, day rules incl. Sunday/holiday/60 days, Saturday afternoons, dentist days and new-patient refusal, closure day refusal and affected-request count, one open request per treatment with 3 simultaneous → 1, status moves, treatment and dentist validation).
- Playwright e2e locally: 5 passed (EN/NL/FR, SEO, JSON-LD, open badge, treatments and team; calculator for several categories and ages incl. invalid age; appointment flow with dentist day warning and server refusal, Saturday afternoon disabled, duplicate and spam refusal, reception follow-up; closure day shown, blocks requests and is removed; owner adds treatment and dentist, staff blocked, message inbox).
- Playwright e2e against the production URL: 5 passed.
- `npm run build`, `npx tsc --noEmit`, `npx eslint src prisma e2e` clean; `node scripts/check-i18n.mjs` ok (213 keys per language). axe-core: 0 violations on /en /nl /fr, treatments, team, appointment, contact, login, privacy.

## Known limitations
- An appointment is a request (no live agenda or exact times); no emails or SMS; fictional reimbursement rules; weekly opening hours are fixed in code (closure days are editable); no patient records.
- Lighthouse not run. Demo and production share one Neon database; `npx prisma db seed` resets it (dates relative to the day it runs).
