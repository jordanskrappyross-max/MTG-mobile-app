# Upkeep MTG — project conventions

Read `SPEC.md` first. It is the product spec and the 12-phase build plan. Build one phase at a time, and don't start a phase's work early.

## The owner
Jordan is not a developer. Anything Jordan has to do (Vercel, Supabase, phone testing) must be written as plain, numbered steps with no jargon.

## Stack
- **Frontend:** React + TypeScript + Vite, styled with Tailwind CSS (v4, via `@tailwindcss/vite`).
- **App type:** installable PWA (`vite-plugin-pwa`). The life tracker and timer must work offline.
- **Routing:** `react-router-dom` (`BrowserRouter`). `vercel.json` rewrites unknown paths to `index.html`.
- **Backend:** Supabase (Postgres, Auth, Storage, Realtime, Edge Functions). The client lives in `src/lib/supabase.ts` and reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. It is `null` when those aren't set, and the app must not crash in that case.
- **Hosting:** Vercel (team `upkeep-mtg`), deployed from the `main` branch. Every pull request gets a preview link.
- **Tests:** Vitest + Testing Library, in jsdom. Test files sit next to the code as `*.test.ts(x)`.
- **Lint:** oxlint (`npm run lint`).

## Rules
- **All on-screen text goes in `src/strings.ts`.** Never hard-code UI text in a component. Korean is planned, so keep strings whole sentences (no gluing fragments together).
- **Mobile-first.** Design for a phone held in one hand: big tap targets (at least 48 px tall), `min-h-dvh`, respect safe-area insets, `max-w-md` centered on wider screens. Dark theme (slate-900 background).
- **Security lives in the database.** Hidden information (e.g. deck info before an event ends) is enforced with Supabase row-level security, never only in the UI.
- **Derived data is computed, not stored.** Standings and records are recalculated from match results.
- **Pure logic is separate from UI.** The pairing/standings engine (phase 3) is plain TypeScript with no React or Supabase imports, and it gets thorough tests written first.
- **Secrets:** never commit `.env` files. `.env.example` lists the variables. The Supabase anon key is safe in the browser; the service-role key must never reach the frontend.
- Scryfall data must stay free (no paywalls), and art crops need the artist credit on screen.

## Commands
- `npm run dev` — local dev server
- `npm test` — run tests once
- `npm run build` — type-check and build to `dist/`
- `npm run lint` — lint

## Layout
- `src/pages/` — one file per screen
- `src/components/` — shared pieces (`Screen` is the standard back-button + title layout)
- `src/lib/` — non-UI code (Supabase client, sign-in helpers)
- `src/lib/engine/` — pairings, byes, standings and top cut; import from `src/lib/engine`, not the files inside
- `src/lib/eventDraft.ts` — the event being set up (pure logic, kept in localStorage until Start)
- `src/lib/eventsApi.ts` — every database call for events; tests pass a fake through `EventsApiContext`
- `src/lib/eventProgress.ts` — what happens next in a running event, and what may still be changed (pure logic, on top of the engine)
- `src/components/event/` — the parts of the event page; every change goes through `save` in `useEvent.ts`, which reloads the event after
- `src/test/fakeEventsApi.ts` — an in-memory stand-in for the database, for screen tests
- `src/lib/roundTimer.ts` — round timer rules (pure logic); the screen part is `src/components/event/TimerCard.tsx`
- `src/lib/beep.ts` — sound and vibration (Firefox on Android never vibrates; sound needs a tap first)
- `src/strings.ts` — all UI text
- `public/icons/` — app icons (placeholder hourglass)
