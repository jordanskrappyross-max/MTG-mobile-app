-- Upkeep MTG: choosing players and starting an event (phase 4).
--
-- Adds to the phase 2 tables without changing or removing any data. Every
-- function here runs with the caller's own permissions ("security invoker"), so
-- the row-level security rules from phase 2 still decide what is allowed.
-- Running this file twice is safe.

-- An open seat ("New player 5") is saved as a player so it can be paired and,
-- later, claimed. The flag keeps those seats out of the player picker.
alter table public.players add column if not exists is_placeholder boolean not null default false;
grant insert (is_placeholder) on public.players to authenticated;

-- The people to show in the player picker: names you added, yourself, and anyone
-- who has been in an event you organized or played in. Returns how often each has
-- played in those events; the app turns that into a ranking.
create or replace function public.my_player_list()
returns table (id uuid, display_name text, total_events bigint, recent_events bigint)
language sql stable
set search_path = ''
as $$
  with my_events as (
    select e.id, e.created_at from public.events e
    where e.organizer_id = auth.uid()
      or exists (
        select 1 from public.event_players ep
        join public.players me on me.id = ep.player_id
        where ep.event_id = e.id and me.user_id = auth.uid()
      )
  )
  select p.id, p.display_name,
    count(m.id),
    count(m.id) filter (where m.created_at > now() - interval '90 days')
  from public.players p
  left join public.event_players ep on ep.player_id = p.id
  left join my_events m on m.id = ep.event_id
  where not p.is_placeholder
  group by p.id
  having p.created_by = auth.uid() or p.user_id = auth.uid() or count(m.id) > 0;
$$;

-- The formats to show in the format list: the built-in ones, ones you added, and
-- ones used in your events, with how often each was used.
create or replace function public.my_format_list()
returns table (id uuid, name text, kind public.format_kind, total_events bigint, recent_events bigint)
language sql stable
set search_path = ''
as $$
  with my_events as (
    select e.format_id, e.created_at from public.events e
    where e.organizer_id = auth.uid()
      or exists (
        select 1 from public.event_players ep
        join public.players me on me.id = ep.player_id
        where ep.event_id = e.id and me.user_id = auth.uid()
      )
  )
  select f.id, f.name, f.kind,
    count(m.format_id),
    count(m.format_id) filter (where m.created_at > now() - interval '90 days')
  from public.formats f
  left join my_events m on m.format_id = f.id
  where f.kind <> 'commander'
  group by f.id
  having not f.is_custom or f.created_by = auth.uid() or count(m.format_id) > 0;
$$;

-- Starts an event: saves any new names, the event and its players in one go, so a
-- dropped connection can never leave half an event behind. The app picks the event
-- id, so sending the same start twice makes only one event.
--
-- p_event:   the columns of `events` the organizer chose, plus "id" and, for a
--            format that isn't saved yet, "new_format": {"name", "kind"}.
-- p_players: [{"id", "name", "is_new", "is_placeholder", "draft_seat"}, ...]
create or replace function public.start_event(p_event jsonb, p_players jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_event_id uuid := (p_event ->> 'id')::uuid;
  v_format_id uuid := (p_event ->> 'format_id')::uuid;
  v_new_format jsonb := nullif(p_event -> 'new_format', 'null'::jsonb);
  v_count int := jsonb_array_length(p_players);
begin
  if exists (select 1 from public.events e where e.id = v_event_id and e.organizer_id = auth.uid()) then
    return v_event_id;
  end if;
  if v_count < 2 then
    raise exception 'An event needs at least 2 players.';
  end if;
  if (p_event ->> 'planned_rounds')::int > v_count - 1 then
    raise exception 'An event cannot have more rounds than players minus one.';
  end if;
  if (p_event ->> 'top_cut_size')::int > v_count then
    raise exception 'The top cut cannot be bigger than the event.';
  end if;

  if v_new_format is not null then
    insert into public.formats (name, kind)
      values (trim(v_new_format ->> 'name'), (v_new_format ->> 'kind')::public.format_kind)
      on conflict do nothing;
    select f.id into strict v_format_id from public.formats f
      where f.kind = (v_new_format ->> 'kind')::public.format_kind
        and lower(trim(f.name)) = lower(trim(v_new_format ->> 'name'));
  end if;

  insert into public.events (
    id, format_id, name, best_of, planned_rounds, top_cut_size, round_timer_minutes, table_numbers,
    draft_seating, cross_pair_round_one, self_reporting, late_entries, open_decklists
  ) values (
    v_event_id,
    v_format_id,
    nullif(trim(p_event ->> 'name'), ''),
    (p_event ->> 'best_of')::smallint,
    (p_event ->> 'planned_rounds')::smallint,
    (p_event ->> 'top_cut_size')::smallint,
    (p_event ->> 'round_timer_minutes')::smallint,
    (p_event ->> 'table_numbers')::boolean,
    (p_event ->> 'draft_seating')::boolean,
    (p_event ->> 'cross_pair_round_one')::boolean,
    (p_event ->> 'self_reporting')::boolean,
    (p_event ->> 'late_entries')::boolean,
    (p_event ->> 'open_decklists')::boolean
  );

  insert into public.players (id, display_name, is_placeholder)
    select p.id, trim(p.name), p.is_placeholder
    from jsonb_to_recordset(p_players) as p (id uuid, name text, is_new boolean, is_placeholder boolean)
    where p.is_new;

  insert into public.event_players (event_id, player_id, draft_seat)
    select v_event_id, p.id, p.draft_seat
    from jsonb_to_recordset(p_players) as p (id uuid, draft_seat smallint);

  update public.events set status = 'running' where id = v_event_id;
  return v_event_id;
end;
$$;

-- Deletes an event you organize, along with its unclaimed open seats. Named
-- players stay.
create or replace function public.delete_event(p_event_id uuid)
returns void
language plpgsql
set search_path = ''
as $$
declare
  v_open_seats uuid[];
begin
  select array_agg(p.id) into v_open_seats
    from public.event_players ep join public.players p on p.id = ep.player_id
    where ep.event_id = p_event_id and p.is_placeholder and p.user_id is null;

  delete from public.events where id = p_event_id and organizer_id = auth.uid();
  if not found then
    raise exception 'Only the organizer can delete an event.';
  end if;

  delete from public.players where id = any (v_open_seats);
end;
$$;

revoke execute on function
  public.my_player_list(), public.my_format_list(), public.start_event(jsonb, jsonb), public.delete_event(uuid)
  from public, anon;
grant execute on function
  public.my_player_list(), public.my_format_list(), public.start_event(jsonb, jsonb), public.delete_event(uuid)
  to authenticated;
