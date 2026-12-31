-- Access-rule tests. Run with supabase/tests/run.sh (never on the real project).
-- Three people: an organizer, Alice, and Bob. Any failed check stops the run.

create schema test;
grant usage on schema test to anon, authenticated;

-- Switch to a signed-in user (or anon when the id is null).
create procedure test.act_as(p_user uuid)
language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p_user::text, ''), false);
  if p_user is null then set role anon; else set role authenticated; end if;
end $$;

-- Fails the test unless the statement raises an error.
create function test.expect_error(p_sql text, p_label text) returns void
language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    return;
  end;
  raise exception 'Expected an error but none happened: %', p_label;
end $$;

-- Fails the test unless the statement changes exactly p_rows rows.
create function test.expect_rows(p_sql text, p_rows int, p_label text) returns void
language plpgsql as $$
declare n int;
begin
  execute p_sql;
  get diagnostics n = row_count;
  if n <> p_rows then
    raise exception '% : expected % rows, got %', p_label, p_rows, n;
  end if;
end $$;

create function test.check(p_ok boolean, p_label text) returns void
language plpgsql as $$
begin
  if not coalesce(p_ok, false) then raise exception 'Check failed: %', p_label; end if;
end $$;

grant execute on all functions in schema test to anon, authenticated;
grant execute on all procedures in schema test to anon, authenticated;

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'), -- organizer
  ('00000000-0000-0000-0000-00000000000b'), -- Alice
  ('00000000-0000-0000-0000-00000000000c'); -- Bob

-- ---------------------------------------------------------------- formats
call test.act_as(null);
select test.check((select count(*) from public.formats) = 11, 'signed-out visitors can read the 11 built-in formats');
select test.expect_error($$insert into public.formats (name, kind) values ('X', 'cube')$$, 'signed-out visitors cannot add formats');

call test.act_as('00000000-0000-0000-0000-00000000000b');
select test.expect_rows($$insert into public.formats (name, kind) values ('Alice Cube', 'cube')$$, 1, 'add a custom format');
select test.expect_error($$insert into public.formats (name, kind) values ('alice cube ', 'cube')$$, 'duplicate format names are refused, ignoring case');
select test.expect_error($$insert into public.formats (name, kind, is_custom) values ('Fake', 'limited', false)$$, 'cannot add a built-in format');
select test.expect_rows($$update public.formats set name = 'Hacked' where name = 'Modern'$$, 0, 'cannot rename a built-in format');
select test.expect_rows($$delete from public.formats where name = 'Modern'$$, 0, 'cannot delete a built-in format');

-- ---------------------------------------------------------------- players
call test.act_as('00000000-0000-0000-0000-00000000000a');
insert into public.groups (id, name) values ('00000000-0000-0000-0000-0000000000f1', 'Thursday group');
insert into public.players (id, group_id, display_name, user_id) values
  ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000f1', 'Organizer', '00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000f1', 'Alice', null),
  ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000f1', 'Bob', null),
  ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000f1', 'Dana', null);
select test.expect_error(
  $$insert into public.players (display_name, user_id) values ('Fake Alice', '00000000-0000-0000-0000-00000000000b')$$,
  'cannot link a new player to someone else');
select test.expect_error(
  $$update public.players set user_id = '00000000-0000-0000-0000-00000000000a' where display_name = 'Dana'$$,
  'cannot link an existing player by editing it');

-- Link codes: only for unlinked names you made.
select test.expect_rows($$insert into public.link_codes (code, player_id) values ('ABC123', '00000000-0000-0000-0000-0000000000b1')$$, 1, 'organizer makes a link code');
call test.act_as('00000000-0000-0000-0000-00000000000c');
select test.expect_error($$insert into public.link_codes (code, player_id) values ('XYZ789', '00000000-0000-0000-0000-0000000000d1')$$, 'cannot make codes for names you did not create');
select test.check((select count(*) from public.link_codes) = 0, 'cannot see other people''s link codes');

-- Linking itself is done by a database function in phase 9. Simulate it here.
reset role;
update public.players set user_id = '00000000-0000-0000-0000-00000000000b' where display_name = 'Alice';
update public.players set user_id = '00000000-0000-0000-0000-00000000000c' where display_name = 'Bob';

call test.act_as('00000000-0000-0000-0000-00000000000b');
select test.expect_rows($$update public.players set display_name = 'Alice K' where display_name = 'Alice'$$, 1, 'a linked player can rename themselves');
select test.expect_rows($$update public.players set display_name = 'Bobby' where display_name = 'Bob'$$, 0, 'cannot rename someone else');
select test.expect_rows($$delete from public.players where display_name = 'Dana'$$, 0, 'cannot delete a player you did not create');

-- ---------------------------------------------------------------- events
call test.act_as('00000000-0000-0000-0000-00000000000a');
select test.expect_error(
  $$insert into public.events (name, status) values ('Sneaky', 'finished')$$,
  'new events cannot start finished');
insert into public.events (id, name, format_id)
  select '00000000-0000-0000-0000-0000000000e1', 'Modern night', id from public.formats where name = 'Modern';
insert into public.event_players (event_id, player_id) values
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a1'),
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1');
update public.events set status = 'running' where id = '00000000-0000-0000-0000-0000000000e1';
select test.check((select started_at is not null from public.events where id = '00000000-0000-0000-0000-0000000000e1'), 'start time is filled in');
insert into public.rounds (id, event_id, number) values ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000e1', 1);
insert into public.matches (id, round_id, player1_id, player2_id) values
  ('00000000-0000-0000-0000-000000000021', '00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000c1');
insert into public.matches (round_id, player1_id, is_bye) values
  ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000a1', true);
select test.check((select event_id from public.matches where id = '00000000-0000-0000-0000-000000000021') = '00000000-0000-0000-0000-0000000000e1', 'match event is filled in from its round');

call test.act_as('00000000-0000-0000-0000-00000000000b');
select test.check((select count(*) from public.matches) = 2, 'players can read pairings');
select test.expect_rows($$update public.matches set player1_games = 2, player2_games = 0$$, 0, 'players cannot edit results directly');
select test.expect_rows($$update public.events set name = 'Mine now'$$, 0, 'players cannot edit the event');
select test.expect_error(
  $$insert into public.event_players (event_id, player_id) values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000d1')$$,
  'players cannot add people to the event');
select test.expect_error(
  $$insert into public.matches (round_id, player1_id, is_bye) values ('00000000-0000-0000-0000-000000000011', '00000000-0000-0000-0000-0000000000b1', true)$$,
  'players cannot add matches');

-- ---------------------------------------------------------------- decks (hidden until the end)
select test.expect_rows($$insert into public.decks (event_id, player_id, name, colors)
  values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000b1', 'Burn', '{R}')$$, 1, 'Alice submits her deck');
select test.expect_error($$insert into public.decks (event_id, player_id, name)
  values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'Fake')$$, 'Alice cannot submit Bob''s deck');

call test.act_as('00000000-0000-0000-0000-00000000000c');
insert into public.decks (event_id, player_id, name, colors)
  values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'Control', '{W,U}');
select test.check((select count(*) from public.decks) = 1, 'Bob sees only his own deck during the event');
select test.check((select name from public.decks) = 'Control', 'and it is his');
select test.check((select count(*) from public.deck_submitted_player_ids('00000000-0000-0000-0000-0000000000e1')) = 2, 'Bob can see who has submitted');
select test.expect_rows($$update public.decks set name = 'Peek' where player_id = '00000000-0000-0000-0000-0000000000b1'$$, 0, 'Bob cannot edit Alice''s deck');
select test.expect_error($$update public.decks set submitted_by = '00000000-0000-0000-0000-00000000000b'$$, 'submitter cannot be changed');

call test.act_as('00000000-0000-0000-0000-00000000000a');
select test.check((select count(*) from public.decks) = 0, 'the organizer sees no decks during the event');
select test.expect_error($$insert into public.decks (event_id, player_id, name)
  values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000c1', 'Fake')$$, 'organizer cannot add others'' decks before the end');
select test.expect_error($$update public.events set open_decklists = true where id = '00000000-0000-0000-0000-0000000000e1'$$, 'open decklists cannot be switched on mid-event');

update public.events set status = 'finished' where id = '00000000-0000-0000-0000-0000000000e1';
select test.expect_error($$update public.events set status = 'running' where id = '00000000-0000-0000-0000-0000000000e1'$$, 'a finished event cannot be reopened');
select test.check((select count(*) from public.decks) = 2, 'everyone''s deck is revealed to the organizer after the end');
select test.expect_rows($$update public.decks set list_url = 'https://moxfield.com/decks/x' where player_id = '00000000-0000-0000-0000-0000000000b1'$$, 1, 'organizer can fix decks after the end');
select test.expect_rows($$insert into public.decks (event_id, player_id, name)
  values ('00000000-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000a1', 'Elves')$$, 1, 'organizer can add decks after the end');

call test.act_as('00000000-0000-0000-0000-00000000000c');
select test.check((select count(*) from public.decks) = 3, 'Bob sees all decks after the end');

call test.act_as(null);
select test.check((select count(*) from public.formats) >= 11, 'signed out: formats still readable');
select test.expect_error($$select count(*) from public.decks$$, 'signed-out visitors cannot read decks');
select test.expect_error($$select count(*) from public.events$$, 'signed-out visitors cannot read events');

-- ---------------------------------------------------------------- open decklists
call test.act_as('00000000-0000-0000-0000-00000000000a');
insert into public.events (id, name, open_decklists) values ('00000000-0000-0000-0000-0000000000e2', 'Open night', true);
insert into public.event_players (event_id, player_id) values ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000b1');
update public.events set status = 'running' where id = '00000000-0000-0000-0000-0000000000e2';
call test.act_as('00000000-0000-0000-0000-00000000000b');
insert into public.decks (event_id, player_id, name) values ('00000000-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000b1', 'Open deck');
call test.act_as('00000000-0000-0000-0000-00000000000a');
select test.check((select count(*) from public.decks where event_id = '00000000-0000-0000-0000-0000000000e2') = 1, 'open decklists are visible during the event');

-- ---------------------------------------------------------------- history is protected
call test.act_as('00000000-0000-0000-0000-00000000000a');
select test.expect_rows($$delete from public.players where display_name = 'Organizer'$$, 0, 'cannot delete a linked player');
reset role;
select test.expect_error($$delete from public.players where display_name = 'Bob'$$, 'deleting a player who has played is blocked, so history stays');

-- ---------------------------------------------------------------- commander pods
call test.act_as('00000000-0000-0000-0000-00000000000b');
insert into public.pods (id) values ('00000000-0000-0000-0000-000000000031');
insert into public.pod_seats (pod_id, seat, player_id, commander_names, bracket)
  values ('00000000-0000-0000-0000-000000000031', 1, '00000000-0000-0000-0000-0000000000b1', '{"Atraxa, Praetors'' Voice"}', 3);
call test.act_as('00000000-0000-0000-0000-00000000000c');
select test.check((select count(*) from public.pod_seats) = 1, 'commander names are public');
select test.expect_rows($$update public.pods set winner_player_id = '00000000-0000-0000-0000-0000000000c1'$$, 0, 'only the game''s creator can record the winner');

-- ---------------------------------------------------------------- push subscriptions
select test.expect_rows($$insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push/bob', 'k', 'a')$$, 1, 'Bob saves his phone');
call test.act_as('00000000-0000-0000-0000-00000000000b');
select test.check((select count(*) from public.push_subscriptions) = 0, 'Alice cannot see Bob''s phone');

reset role;
