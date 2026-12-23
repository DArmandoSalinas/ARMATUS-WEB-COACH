# ARMATUS Coach Studio

Studio for coaches: fill a ficha, generate biomecánica copy + ARMATUS bocetos, edit or ask for changes, then deliver PDF, WhatsApp, or a reading link.

## Stack

- Next.js (App Router) + TypeScript + Tailwind CSS v4
- OpenAI `gpt-6-luna` for coaching copy (ES or EN); override with `OPENAI_MODEL` (e.g. `gpt-6.1-terra`)
- Bocetos: **ARMATUS library first** (~99 sketches), then OpenAI `gpt-image-2.6-sunburst` (override with `OPENAI_IMAGE_MODEL`) and optional **fal.ai Flux** when unmatched
- Client PDF via `@react-pdf/renderer` (real document, not a screenshot)
- Browser `localStorage` + IndexedDB for Coach Studio routines
- Coach Portal (`/coach`) signs in against the ARMATUS FastAPI JWT and talks to `/api/coach-portal` through a same-origin proxy

## Setup

```bash
npm install
cp .env.example .env.local
# set OPENAI_API_KEY
# optional: OPENAI_MODEL (defaults to gpt-6-luna)
# optional: OPENAI_IMAGE_MODEL (defaults to gpt-image-2.6-sunburst)
# optional: FAL_KEY for better AI bocetos when library misses
# optional: ARMATUS_API_URL (defaults to the Railway production API)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy on Vercel (share with coaches)

1. Push this repo to GitHub
2. Import in [Vercel](https://vercel.com) → Framework: Next.js
3. Project → Settings → Environment Variables:
   - `OPENAI_API_KEY` = your key
   - `OPENAI_MODEL` = optional (`gpt-6-luna` by default; set `gpt-6.1-terra` to upgrade)
   - `OPENAI_IMAGE_MODEL` = optional (`gpt-image-2.6-sunburst` by default)
   - `FAL_KEY` = optional
   - `BLOB_READ_WRITE_TOKEN` = required to **Compartir** across phones
   - `ARMATUS_API_URL` = optional (defaults to `https://astonishing-reverence-production.up.railway.app`)
4. Deploy → share the URL with your coaches

Coach Studio routines persist in localStorage + IndexedDB. The Coach Portal at `/coach` uses the ARMATUS account JWT (stored in this browser) so a human coach can link athletes, read 7/30/90-day reports, and assign workouts or weekly plans.

To share a routine across phones, **Compartir** publishes lean JSON + images to Vercel Blob (`BLOB_READ_WRITE_TOKEN`). Without the token, the routine still works locally.

## Coach flow

1. **Ficha** on `/crear` (athlete, goal, equipment, blocks). It autosaves in this browser. **Brief libre** if the text already exists.
2. Review, **Oscuro / Claro**, **Editar**, or **Pedir cambios**. **Deshacer último pedido** restores the previous version.
3. Deliver:
   - **PDF** (estudio or clara, matches the page theme)
   - **WhatsApp** / copy the dose sheet (sets, reps, rest)
   - **Link de lectura** (`?leer=1`) for the athlete: no edit or change-request chrome

Home shows recent routines (search by athlete or goal). Duplicate with **Usar como base**.

## Coach portal

1. Open `/coach` and sign in or register with the same email/password stack as the ARMATUS app.
2. Ask the athlete for the 6-character invite code from the iOS app and link them.
3. Open an athlete to switch 7 / 30 / 90-day reports, compare prescribed vs. actual sessions, leave a coach note on a logged workout, assign a workout or weekly plan, or unlink.

Consent-hidden fields render as “Private / Not shared by athlete”.

## Notes

- Library bocetos live in `public/bocetos/` (white/orange line art)
- Clearing site data clears saved routines (example seed returns on next visit)
- PDF uses Barlow Condensed + Outfit from `public/fonts/`
- Theme (Oscuro/Claro) and language (ES/EN) persist in the browser
