# Upkeep MTG

A phone-first app for running Magic: The Gathering tournaments and Commander games with friends. See `SPEC.md` for the full plan and `CLAUDE.md` for coding conventions.

## Run it on a computer
1. Install Node.js (LTS).
2. Copy `.env.example` to `.env.local` and paste in the Supabase anon key.
3. `npm install`, then `npm run dev`.

## Database
- `supabase/migrations/` holds the database tables, access rules (row-level security), and the built-in formats, in the order they run. Paste each file into the Supabase SQL editor, oldest first, or run them with the Supabase CLI.
- `npm run test:db` checks the tables and access rules on a throwaway local Postgres (needs `createdb` and `psql`; set `PGHOST`, `PGPORT`, and `PGUSER`). It never touches the real project.
