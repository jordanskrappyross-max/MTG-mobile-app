-- Phase 5 tests: saving and undoing rounds, late entries, and players reporting.
-- Runs after event_setup_test.sql and reuses its helpers and people.
reset role;
insert into auth.users (id) values ('00000000-0000-0000-0000-0000000000cc'); -- Dana, linked below
call test.act_as('00000000-0000-0000-0000-0000000000aa');
select public.start_event(test.event_json('50000000-0000-0000-0000-000000000001'), '[
  {"id":"51000000-0000-0000-0000-000000000001","name":"Dana","is_new":true,"is_placeholder":false},
  {"id":"51000000-0000-0000-0000-000000000002","name":"Eun","is_new":true,"is_placeholder":false},
  {"id":"51000000-0000-0000-0000-000000000003","name":"Finn","is_new":true,"is_placeholder":false}]');
reset role;
update public.players set user_id = '00000000-0000-0000-0000-0000000000cc' where id = '51000000-0000-0000-0000-000000000001';

create table test.pairings (matches jsonb);
insert into test.pairings values ('[
  {"id":"53000000-0000-0000-0000-000000000001","table_number":1,"player1_id":"51000000-0000-0000-0000-000000000001","player2_id":"51000000-0000-0000-0000-000000000002"},
  {"id":"53000000-0000-0000-0000-000000000002","table_number":null,"player1_id":"51000000-0000-0000-0000-000000000003","player2_id":null}]');
grant select on test.pairings to authenticated, anon;

call test.act_as('00000000-0000-0000-0000-0000000000bb');
select test.expect_error($$select public.save_round('50000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000001', 1, 'swiss', (select matches from test.pairings))$$, 'strangers cannot pair your event');
select test.expect_error($$select public.add_late_player('50000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000009', 'Zed', true)$$, 'strangers cannot add players');

call test.act_as('00000000-0000-0000-0000-0000000000aa');
select public.save_round('50000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000001', 1, 'swiss', (select matches from test.pairings));
select public.save_round('50000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000001', 1, 'swiss', (select matches from test.pairings));
select test.check((select count(*) from public.matches where event_id = '50000000-0000-0000-0000-000000000001') = 2, 'sending a round twice saves it once');
select test.check((select is_bye from public.matches where id = '53000000-0000-0000-0000-000000000002'), 'no opponent means a bye');
select test.expect_error($$select public.save_round('50000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000002', 1, 'swiss', '[]')$$, 'round 1 exists already');
select test.expect_error($$select public.save_round('50000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000002', 2, 'swiss', '[]')$$, 'round 1 has no results yet');

-- Joining and dropping during a round, then undoing that round.
select public.add_late_player('50000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000004', ' Gil ', true);
select public.add_late_player('50000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000004', ' Gil ', true);
select test.check((select joined_round from public.event_players where player_id = '51000000-0000-0000-0000-000000000004') = 2, 'a late player starts in the next round');
select test.check((select display_name from public.players where id = '51000000-0000-0000-0000-000000000004') = 'Gil', 'names are tidied');
update public.event_players set dropped_after_round = 1 where player_id = '51000000-0000-0000-0000-000000000003';

call test.act_as('00000000-0000-0000-0000-0000000000bb');
select test.expect_error($$select public.undo_round('52000000-0000-0000-0000-000000000001')$$, 'strangers cannot undo pairings');
call test.act_as('00000000-0000-0000-0000-0000000000aa');
select public.undo_round('52000000-0000-0000-0000-000000000001');
select public.undo_round('52000000-0000-0000-0000-000000000001');
select test.check((select count(*) from public.matches where event_id = '50000000-0000-0000-0000-000000000001') = 0, 'undoing removes the matches');
select test.check((select joined_round from public.event_players where player_id = '51000000-0000-0000-0000-000000000004') = 1, 'the late player is now on time');
select test.check((select dropped_after_round from public.event_players where player_id = '51000000-0000-0000-0000-000000000003') = 0, 'the dropped player stays out of the new pairings');
select test.check((select count(*) from public.event_players where event_id = '50000000-0000-0000-0000-000000000001' and dropped_after_round is null) = 3, 'nobody else is dropped');

-- Players reporting their own match.
select public.save_round('50000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000003', 1, 'swiss', (select matches from test.pairings));
select test.expect_error($$select public.report_result('53000000-0000-0000-0000-000000000001', 2, 0)$$, 'only the players in a match report it');
call test.act_as('00000000-0000-0000-0000-0000000000cc');
select test.expect_error($$select public.report_result('53000000-0000-0000-0000-000000000002', 2, 0)$$, 'not someone else''s match');
select test.expect_error($$select public.report_result('53000000-0000-0000-0000-000000000001', 2, 2)$$, 'impossible score');
select test.expect_error($$select public.report_result('53000000-0000-0000-0000-000000000001', 2, null)$$, 'half a score');
select public.report_result('53000000-0000-0000-0000-000000000001', 1, 1);
select public.report_result('53000000-0000-0000-0000-000000000001', 2, 1);
select test.check((select player1_games = 2 and player2_games = 1 and not confirmed
  and reported_by = '00000000-0000-0000-0000-0000000000cc'
  from public.matches where id = '53000000-0000-0000-0000-000000000001'), 'the report waits for the organizer');
update public.matches set confirmed = true where id = '53000000-0000-0000-0000-000000000001';
select test.check((select not confirmed from public.matches where id = '53000000-0000-0000-0000-000000000001'), 'players cannot confirm');

call test.act_as('00000000-0000-0000-0000-0000000000aa');
select test.expect_error($$select public.undo_round('52000000-0000-0000-0000-000000000003')$$, 'a reported round cannot be undone');
select test.expect_error($$select public.save_round('50000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000004', 2, 'swiss', '[]')$$, 'a report must be confirmed first');
update public.matches set confirmed = true where id = '53000000-0000-0000-0000-000000000001';
call test.act_as('00000000-0000-0000-0000-0000000000cc');
select test.expect_error($$select public.report_result('53000000-0000-0000-0000-000000000001', 2, 0)$$, 'a confirmed result is final for players');

-- Top cut: no draws, and nobody joins any more.
call test.act_as('00000000-0000-0000-0000-0000000000aa');
select public.save_round('50000000-0000-0000-0000-000000000001', '52000000-0000-0000-0000-000000000005', 2, 'top_cut',
  '[{"id":"53000000-0000-0000-0000-000000000005","table_number":1,"player1_id":"51000000-0000-0000-0000-000000000001","player2_id":"51000000-0000-0000-0000-000000000003"}]');
select test.expect_error($$select public.undo_round('52000000-0000-0000-0000-000000000003')$$, 'only the latest round can be undone');
select test.expect_error($$select public.add_late_player('50000000-0000-0000-0000-000000000001', '51000000-0000-0000-0000-000000000009', 'Zed', true)$$, 'no joining the top cut');
call test.act_as('00000000-0000-0000-0000-0000000000cc');
select test.expect_error($$select public.report_result('53000000-0000-0000-0000-000000000005', 1, 1)$$, 'no draws in the top cut');

-- A finished event is closed to all of this.
call test.act_as('00000000-0000-0000-0000-0000000000aa');
update public.events set status = 'finished' where id = '50000000-0000-0000-0000-000000000001';
select test.expect_error($$select public.undo_round('52000000-0000-0000-0000-000000000005')$$, 'no undo after the end');
call test.act_as('00000000-0000-0000-0000-0000000000cc');
select test.expect_error($$select public.report_result('53000000-0000-0000-0000-000000000005', 2, 0)$$, 'no reports after the end');

-- Without late entries, people can still join before round 1.
call test.act_as('00000000-0000-0000-0000-0000000000aa');
select public.start_event(test.event_json('50000000-0000-0000-0000-000000000002', '{"late_entries":false,"planned_rounds":1}'), '[
  {"id":"51000000-0000-0000-0000-000000000001","is_new":false},{"id":"51000000-0000-0000-0000-000000000002","is_new":false}]');
select public.add_late_player('50000000-0000-0000-0000-000000000002', '51000000-0000-0000-0000-000000000003', '', false);
select public.save_round('50000000-0000-0000-0000-000000000002', '52000000-0000-0000-0000-000000000006', 1, 'swiss', '[]');
select test.expect_error($$select public.add_late_player('50000000-0000-0000-0000-000000000002', '51000000-0000-0000-0000-000000000004', '', false)$$, 'late entries are off');

call test.act_as(null);
select test.expect_error($$select public.undo_round('52000000-0000-0000-0000-000000000006')$$, 'signed-out visitors cannot undo');
select test.expect_error($$select public.report_result('53000000-0000-0000-0000-000000000005', 2, 0)$$, 'signed-out visitors cannot report');
reset role;
