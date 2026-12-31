-- Upkeep MTG: running rounds (phase 5).
--
-- Only adds functions; no tables or data change when this file runs. All but
-- `report_result` run with the caller's own permissions ("security invoker"), so
-- the row-level security rules from phase 2 still decide what is allowed.
-- Running this file twice is safe.

-- Saves a new round and all its pairings in one go, so a dropped connection can
-- never leave half a round behind. The app picks the round id, so sending the same
-- round twice saves it once.
--
-- p_matches: [{"id", "table_number", "player1_id", "player2_id"}, ...]
--            player2_id is null for a bye.
create or replace function public.save_round(
  p_event_id uuid, p_round_id uuid, p_number int, p_phase public.round_phase, p_matches jsonb
)
returns void
language plpgsql
set search_path = ''
as $$
begin
  -- Locking the event makes two phones pairing at once take turns.
  perform 1 from public.events e
    where e.id = p_event_id and e.organizer_id = auth.uid() and e.status = 'running'
    for update;
  if not found then
    raise exception 'Only the organizer can pair a round, while the event is running.';
  end if;
  if exists (select 1 from public.rounds r where r.id = p_round_id and r.event_id = p_event_id) then
    return;
  end if;
  if p_number <> (select coalesce(max(r.number), 0) + 1 from public.rounds r where r.event_id = p_event_id) then
    raise exception 'Another round was already paired.';
  end if;
  if exists (select 1 from public.matches m where m.event_id = p_event_id and not m.is_bye and not m.confirmed) then
    raise exception 'A result from the current round is missing.';
  end if;

  insert into public.rounds (id, event_id, number, phase) values (p_round_id, p_event_id, p_number, p_phase);
  insert into public.matches (id, round_id, event_id, table_number, player1_id, player2_id, is_bye)
    select m.id, p_round_id, p_event_id, m.table_number, m.player1_id, m.player2_id, m.player2_id is null
    from jsonb_to_recordset(p_matches) as m (id uuid, table_number smallint, player1_id uuid, player2_id uuid);
end;
$$;

-- Takes back the latest pairings, as long as no result has been entered or
-- reported. Late entries and drops from during that round move back with it.
create or replace function public.undo_round(p_round_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_event_id uuid;
  v_number smallint;
begin
  select r.event_id, r.number into v_event_id, v_number from public.rounds r where r.id = p_round_id;
  if not found then
    return; -- Already undone.
  end if;
  perform 1 from public.events e
    where e.id = v_event_id and e.organizer_id = auth.uid() and e.status = 'running'
    for update;
  if not found then
    raise exception 'Only the organizer can undo pairings, while the event is running.';
  end if;
  if exists (select 1 from public.rounds r where r.event_id = v_event_id and r.number > v_number) then
    raise exception 'Only the latest round can be undone.';
  end if;
  -- Locked first, so a player reporting at this very moment can't be missed.
  perform 1 from public.matches m where m.round_id = p_round_id for update;
  if exists (select 1 from public.matches m where m.round_id = p_round_id and m.player1_games is not null) then
    raise exception 'This round already has a result.';
  end if;

  delete from public.rounds where id = p_round_id;
  update public.event_players set joined_round = v_number
    where event_id = v_event_id and joined_round > v_number;
  update public.event_players set dropped_after_round = v_number - 1
    where event_id = v_event_id and dropped_after_round >= v_number;
end;
$$;

-- Adds someone to an event that is already running. They are paired from the next
-- round on. The app picks the id of a new player, so sending this twice adds them
-- once.
create or replace function public.add_late_player(p_event_id uuid, p_player_id uuid, p_name text, p_is_new boolean)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_late_entries boolean;
  v_round int;
begin
  select e.late_entries into v_late_entries from public.events e
    where e.id = p_event_id and e.organizer_id = auth.uid() and e.status = 'running'
    for update;
  if not found then
    raise exception 'Only the organizer can add players, while the event is running.';
  end if;
  if exists (select 1 from public.event_players ep where ep.event_id = p_event_id and ep.player_id = p_player_id) then
    return;
  end if;
  select coalesce(max(r.number), 0) into v_round from public.rounds r where r.event_id = p_event_id;
  if v_round > 0 and not v_late_entries then
    raise exception 'This event does not allow late entries.';
  end if;
  if exists (select 1 from public.rounds r where r.event_id = p_event_id and r.phase = 'top_cut') then
    raise exception 'Nobody can join once the top cut has started.';
  end if;

  if p_is_new then
    insert into public.players (id, display_name) values (p_player_id, trim(p_name));
  end if;
  insert into public.event_players (event_id, player_id, joined_round) values (p_event_id, p_player_id, v_round + 1);
end;
$$;

-- Lets a linked player send in the result of their own match. It doesn't count
-- until the organizer confirms it. This one runs with raised permissions, because
-- players can't edit matches directly, so it checks everything itself.
create or replace function public.report_result(p_match_id uuid, p_player1_games int, p_player2_games int)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_match record;
  v_score text := p_player1_games || '-' || p_player2_games;
begin
  select m.confirmed, e.best_of, r.phase into v_match
    from public.matches m
    join public.rounds r on r.id = m.round_id
    join public.events e on e.id = m.event_id
    where m.id = p_match_id and not m.is_bye and e.status = 'running' and e.self_reporting
      and exists (
        select 1 from public.players p
        where p.id in (m.player1_id, m.player2_id) and p.user_id = auth.uid()
      )
    for update of m;
  if not found then
    raise exception 'You can only report your own match, while the event is running.';
  end if;
  if v_match.confirmed then
    raise exception 'The organizer already confirmed this result.';
  end if;
  if v_score is null
    or not v_score = any (case when v_match.best_of = 1
      then array['1-0', '0-1', '0-0']
      else array['2-0', '2-1', '1-2', '0-2', '1-1', '0-0'] end)
    or (v_match.phase = 'top_cut' and p_player1_games = p_player2_games)
  then
    raise exception 'That score is not possible.';
  end if;

  update public.matches
    set player1_games = p_player1_games, player2_games = p_player2_games, drawn_games = 0,
        reported_by = auth.uid(), reported_at = now()
    where id = p_match_id;
end;
$$;

revoke execute on function
  public.save_round(uuid, uuid, int, public.round_phase, jsonb), public.undo_round(uuid),
  public.add_late_player(uuid, uuid, text, boolean), public.report_result(uuid, int, int)
  from public, anon;
grant execute on function
  public.save_round(uuid, uuid, int, public.round_phase, jsonb), public.undo_round(uuid),
  public.add_late_player(uuid, uuid, text, boolean), public.report_result(uuid, int, int)
  to authenticated;
