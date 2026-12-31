-- Phase 4 tests: the picker lists, starting an event, and deleting one.
-- Runs after rls_test.sql and reuses its helpers and people.
-- Two fresh accounts, so events from the other tests don't get counted.
reset role;
insert into auth.users (id) values
  ('00000000-0000-0000-0000-0000000000aa'), -- Jordan, an organizer
  ('00000000-0000-0000-0000-0000000000bb'); -- a stranger

create function test.event_json(p_id text, p_changes jsonb default '{}') returns jsonb
language sql as $$
  select jsonb_build_object(
    'id', p_id, 'format_id', null, 'new_format', null, 'name', null, 'best_of', 3, 'planned_rounds', 2,
    'top_cut_size', 0, 'round_timer_minutes', 50, 'table_numbers', false, 'draft_seating', true,
    'cross_pair_round_one', false, 'self_reporting', true, 'late_entries', true, 'open_decklists', true
  ) || p_changes
$$;
grant execute on function test.event_json(text, jsonb) to authenticated, anon;

create table test.seats (players jsonb);
insert into test.seats values ('[
  {"id":"10000000-0000-0000-0000-000000000001","name":" Minsu ","is_new":true,"is_placeholder":false,"draft_seat":2},
  {"id":"10000000-0000-0000-0000-000000000002","name":"Jae","is_new":true,"is_placeholder":false,"draft_seat":3},
  {"id":"10000000-0000-0000-0000-000000000003","name":"New player 3","is_new":true,"is_placeholder":true,"draft_seat":1}
]');
grant select on test.seats to authenticated, anon;

call test.act_as('00000000-0000-0000-0000-0000000000aa');
select test.check((select count(*) from public.my_player_list()) = 0, 'a new organizer starts with an empty list');
select test.check((select count(*) from public.my_format_list()) = 10, 'built-in formats without Commander, and nobody else''s cube');

select public.start_event(
  test.event_json('20000000-0000-0000-0000-000000000001', '{"new_format":{"name":"Jordan Draft","kind":"limited"}}'),
  (select players from test.seats));
select test.check((select status = 'running' and started_at is not null and open_decklists
  from public.events where id = '20000000-0000-0000-0000-000000000001'), 'the event is running, with its options');
select test.check((select count(*) from public.event_players where event_id = '20000000-0000-0000-0000-000000000001') = 3, 'everyone is in it');
select test.check((select draft_seat from public.event_players where player_id = '10000000-0000-0000-0000-000000000003') = 1, 'draft seats are saved');
select test.check((select array_agg(display_name order by display_name) from public.my_player_list()) = '{Jae,Minsu}', 'open seats stay out of the picker');
select test.check((select total_events = 1 and recent_events = 1 from public.my_player_list() where display_name = 'Minsu'), 'events are counted');
select test.check((select total_events = 1 from public.my_format_list() where name = 'Jordan Draft'), 'the new format is saved and counted');

-- Sending the same start again changes nothing.
select public.start_event(test.event_json('20000000-0000-0000-0000-000000000001'), (select players from test.seats));
select test.check((select count(*) from public.events where organizer_id = '00000000-0000-0000-0000-0000000000aa') = 1, 'starting twice makes one event');

-- A failed start leaves nothing behind.
select test.expect_error($$select public.start_event(
  test.event_json('20000000-0000-0000-0000-000000000002', '{"planned_rounds":2}'),
  '[{"id":"10000000-0000-0000-0000-000000000011","name":"Ok","is_new":true,"is_placeholder":false},
    {"id":"10000000-0000-0000-0000-000000000012","name":"Ok2","is_new":true,"is_placeholder":false}]')$$, 'too many rounds');
select test.expect_error($$select public.start_event(
  test.event_json('20000000-0000-0000-0000-000000000002', '{"planned_rounds":1}'),
  '[{"id":"10000000-0000-0000-0000-000000000011","name":"Ok","is_new":true,"is_placeholder":false},
    {"id":"10000000-0000-0000-0000-000000000012","name":" ","is_new":true,"is_placeholder":false}]')$$, 'blank name');
select test.check((select count(*) from public.events where id = '20000000-0000-0000-0000-000000000002') = 0, 'no half-saved event');
select test.check((select count(*) from public.players where display_name = 'Ok') = 0, 'no half-saved players');

-- An old event counts, but not as a recent one.
select public.start_event(test.event_json('20000000-0000-0000-0000-000000000003', '{"planned_rounds":1}'),
  '[{"id":"10000000-0000-0000-0000-000000000001","is_new":false},{"id":"10000000-0000-0000-0000-000000000002","is_new":false}]');
update public.events set created_at = now() - interval '100 days' where id = '20000000-0000-0000-0000-000000000003';
select test.check((select total_events = 2 and recent_events = 1 from public.my_player_list() where display_name = 'Minsu'), 'old events are not recent');

-- Someone unconnected sees none of these names, but the same format name still works for them.
call test.act_as('00000000-0000-0000-0000-0000000000bb');
select test.check((select count(*) from public.my_player_list()) = 0, 'strangers do not see your players in their picker');
select test.check((select count(*) from public.my_format_list() where name = 'Jordan Draft') = 0, 'or your formats');
select test.expect_error($$select public.delete_event('20000000-0000-0000-0000-000000000001')$$, 'strangers cannot delete your event');
select public.start_event(
  test.event_json('20000000-0000-0000-0000-000000000004', '{"planned_rounds":1,"new_format":{"name":"jordan draft","kind":"limited"}}'),
  '[{"id":"10000000-0000-0000-0000-000000000021","name":"Zed","is_new":true,"is_placeholder":false},
    {"id":"10000000-0000-0000-0000-000000000022","name":"Yan","is_new":true,"is_placeholder":false}]');
select test.check((select count(*) from public.formats where lower(name) = 'jordan draft') = 1, 'a format name is only saved once');

-- Someone who is linked sees the people they have played with.
reset role;
update public.players set user_id = '00000000-0000-0000-0000-0000000000bb' where id = '10000000-0000-0000-0000-000000000001';
call test.act_as('00000000-0000-0000-0000-0000000000bb');
select test.check((select total_events from public.my_player_list() where display_name = 'Jae') = 2, 'a linked player sees who they have played with');

-- Deleting takes the open seats with it and keeps real names, even with matches.
call test.act_as('00000000-0000-0000-0000-0000000000aa');
insert into public.rounds (id, event_id, number) values ('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 1);
insert into public.matches (round_id, player1_id, player2_id) values
  ('30000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000003');
select public.delete_event('20000000-0000-0000-0000-000000000001');
select test.check((select count(*) from public.players where id = '10000000-0000-0000-0000-000000000003') = 0, 'open seats are removed');
select test.check((select count(*) from public.players where display_name in ('Minsu', 'Jae')) = 2, 'named players stay');

call test.act_as(null);
select test.expect_error($$select * from public.my_player_list()$$, 'signed-out visitors cannot list players');
select test.expect_error($$select public.start_event(test.event_json('20000000-0000-0000-0000-000000000009'), (select players from test.seats))$$, 'signed-out visitors cannot start events');
reset role;
