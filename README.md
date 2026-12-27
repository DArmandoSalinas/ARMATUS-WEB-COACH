# ARMATUS Coach Portal

Coach Portal for ARMATUS: sign in, link athletes, read 7/30/90-day reports, assign workouts or weekly plans, and share athlete reports.

The standalone unauthenticated PDF/session generator is retired. `/` and `/crear` redirect to `/coach`. Generator and Blob-write APIs return `410 Gone`.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS v4
- Coach Portal (`/coach`) signs in against the ARMATUS FastAPI JWT and talks to `/api/coach-portal` through a same-origin proxy

## Setup

```bash
npm install
cp .env.example .env.local
# optional: ARMATUS_API_URL (defaults to the Railway production API)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Visitors land on `/coach`.

## Deploy on Vercel

1. Push this repo to GitHub
2. Import in [Vercel](https://vercel.com) → Framework: Next.js
3. Project → Settings → Environment Variables:
   - `ARMATUS_API_URL` = optional (defaults to `https://astonishing-reverence-production.up.railway.app`)
   - `BLOB_READ_WRITE_TOKEN` = optional, only needed to keep serving images on existing `/rutina/[id]` share links
4. Deploy → share `https://www.armatus.space/coach` with your coaches

The Coach Portal at `/coach` uses the ARMATUS account JWT (stored in this browser) so a human coach can link athletes, read 7/30/90-day reports, and assign workouts or weekly plans.

## Coach portal

1. Open `/coach` and sign in or register with the same email/password stack as the ARMATUS app.
2. Ask the athlete for the 6-character invite code from the iOS app and link them.
3. Open an athlete to switch 7 / 30 / 90-day reports, compare prescribed vs. actual sessions, leave a coach note on a logged workout, assign a workout or weekly plan, or unlink.

Consent-hidden fields render as “Private / Not shared by athlete”.

Shared athlete reports stay at `/informe/[token]`. Existing published routine links at `/rutina/[id]` can still be opened for reading.

## Notes

- Theme (Oscuro/Claro) and language (ES/EN) persist in the browser
- Privacy and Terms links in the portal footer go to `armatus.app`
