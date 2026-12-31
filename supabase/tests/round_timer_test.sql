-- Phase 6 tests: who can change a timer, and live updates.
-- Runs after running_rounds_test.sql and reuses its event and people.
call test.act_as('00000000-0000-0000-0000-0000000000aa');
update public.rounds set timer_ends_at = now() + interval '50 minutes' where id = '52000000-0000-0000-0000-000000000006';
select test.expect_error($$update public.rounds set timer_remaining_seconds = 60 where id = '52000000-0000-0000-0000-000000000006'$$, 'a timer is running or paused, not both');
update public.rounds set timer_ends_at = null, timer_remaining_seconds = 60 where id = '52000000-0000-0000-0000-000000000006';
select test.check((select timer_remaining_seconds from public.rounds where id = '52000000-0000-0000-0000-000000000006') = 60, 'the organizer can pause');

call test.act_as('00000000-0000-0000-0000-0000000000bb');
update public.rounds set timer_remaining_seconds = 5 where id = '52000000-0000-0000-0000-000000000006';
select test.check((select timer_remaining_seconds from public.rounds where id = '52000000-0000-0000-0000-000000000006') = 60, 'others see the timer but cannot change it');
select test.check(abs(extract(epoch from public.server_time() - now())) < 60, 'players can read the clock');

call test.act_as(null);
select test.expect_error($$select public.server_time()$$, 'signed-out visitors cannot');
reset role;
select test.check((select count(*) from pg_publication_tables where pubname = 'supabase_realtime'
  and tablename in ('events', 'event_players', 'rounds', 'matches')) = 4, 'live updates are on');
