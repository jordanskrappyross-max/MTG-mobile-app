-- Upkeep MTG: the round timer and live updates (phase 6).
--
-- Adds one column, one small function, and turns on live updates (Realtime) for
-- the event tables. No saved data changes, and the phase 2 access rules still
-- decide who can read and who can change a timer: only the organizer can.
-- Running this file twice is safe.

-- A round's timer is in one of three states:
--   not started: timer_ends_at and timer_remaining_seconds are both empty
--   running:     timer_ends_at is when it reaches zero
--   paused:      timer_remaining_seconds is what's left
alter table public.rounds add column if not exists timer_remaining_seconds int
  check (timer_remaining_seconds is null or (timer_remaining_seconds between 0 and 86400 and timer_ends_at is null));

-- The database's clock. Phones compare theirs to it, so that a phone with a wrong
-- clock still shows the same time left as everyone else.
create or replace function public.server_time()
returns timestamptz
language sql volatile
set search_path = ''
as $$ select clock_timestamp() $$;
revoke execute on function public.server_time() from public, anon;
grant execute on function public.server_time() to authenticated;

-- Live updates: phones looking at an event hear about changes right away.
do $$
declare
  v_table text;
begin
  foreach v_table in array array['events', 'event_players', 'rounds', 'matches'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end $$;
