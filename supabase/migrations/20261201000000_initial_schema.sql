-- Upkeep MTG: initial data model with row-level security (phase 2).
--
-- Read this first:
-- * Every table has row-level security (RLS) turned on. Nothing is readable or
--   writable unless a policy below allows it.
-- * "Signed in" means the Supabase `authenticated` role. Anonymous sign-ins
--   (used later so anyone can organize without an account) also count as signed in.
-- * Standings and records are NOT stored. They are recalculated from `matches`.
-- * Deck info is hidden until the event is finished. That rule is enforced by the
--   `decks` policies below, plus triggers on `events` so an organizer can't
--   "finish" an event to peek and then reopen it.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.format_kind as enum ('constructed', 'limited', 'cube', 'commander');
create type public.event_type as enum ('swiss', 'commander');
create type public.event_status as enum ('setup', 'running', 'finished');
create type public.round_phase as enum ('swiss', 'top_cut');
create type public.round_status as enum ('paired', 'finished');
create type public.mtg_color as enum ('W', 'U', 'B', 'R', 'G', 'C');

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

-- A playgroup. Lets the app support more groups or organizers later.
create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 80),
  created_by uuid not null default auth.uid() references auth.users (id) on delete restrict,
  created_at timestamptz not null default now()
);

-- A player is just a name until someone links an account (user_id) to it.
create table public.players (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups (id) on delete set null,
  display_name text not null check (length(trim(display_name)) between 1 and 40),
  user_id uuid unique references auth.users (id) on delete set null,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index players_group_id_idx on public.players (group_id);
create index players_created_by_idx on public.players (created_by);

-- Formats. Built-in ones have is_custom = false; "+ Add format" makes custom ones.
create table public.formats (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 60),
  kind public.format_kind not null,
  is_custom boolean not null default true,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create unique index formats_name_unique on public.formats (kind, lower(trim(name)));

create table public.events (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups (id) on delete set null,
  organizer_id uuid not null default auth.uid() references auth.users (id) on delete restrict,
  format_id uuid references public.formats (id) on delete set null,
  name text check (name is null or length(trim(name)) between 1 and 80),
  event_type public.event_type not null default 'swiss',
  best_of smallint not null default 3 check (best_of in (1, 3)),
  planned_rounds smallint not null default 3 check (planned_rounds between 1 and 20),
  top_cut_size smallint not null default 0 check (top_cut_size in (0, 4, 8)),
  round_timer_minutes smallint not null default 50 check (round_timer_minutes between 1 and 180),
  table_numbers boolean not null default false,
  draft_seating boolean not null default false,
  cross_pair_round_one boolean not null default false,
  self_reporting boolean not null default true,
  late_entries boolean not null default true,
  open_decklists boolean not null default false,
  status public.event_status not null default 'setup',
  created_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz
);
create index events_organizer_id_idx on public.events (organizer_id);
create index events_format_id_idx on public.events (format_id);

-- Who played in an event. Final place is not stored: it comes from the standings.
-- Player references use "restrict", so deleting a player can never erase history.
create table public.event_players (
  event_id uuid not null references public.events (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete restrict,
  joined_round smallint not null default 1 check (joined_round >= 1), -- above 1 = late entry
  dropped_after_round smallint check (dropped_after_round >= 0),
  draft_seat smallint check (draft_seat >= 1),
  created_at timestamptz not null default now(),
  primary key (event_id, player_id)
);
create index event_players_player_id_idx on public.event_players (player_id);

create table public.rounds (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  number smallint not null check (number >= 1),
  phase public.round_phase not null default 'swiss',
  status public.round_status not null default 'paired',
  timer_ends_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, number)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  round_id uuid not null references public.rounds (id) on delete cascade,
  event_id uuid not null references public.events (id) on delete cascade,
  table_number smallint check (table_number >= 1),
  player1_id uuid not null references public.players (id) on delete restrict,
  player2_id uuid references public.players (id) on delete restrict, -- null for a bye
  is_bye boolean not null default false,
  player1_games smallint check (player1_games between 0 and 3),
  player2_games smallint check (player2_games between 0 and 3),
  drawn_games smallint check (drawn_games between 0 and 3),
  reported_by uuid references auth.users (id) on delete set null,
  reported_at timestamptz,
  confirmed boolean not null default false,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  check (player1_id is distinct from player2_id),
  check (is_bye = (player2_id is null))
);
create index matches_round_id_idx on public.matches (round_id);
create index matches_event_id_idx on public.matches (event_id);
create index matches_player1_id_idx on public.matches (player1_id);
create index matches_player2_id_idx on public.matches (player2_id);

-- Deck info for a Swiss event. Hidden from everyone but the submitter until the
-- event is finished (or the event was set up with open decklists).
create table public.decks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  player_id uuid not null references public.players (id) on delete restrict,
  name text check (name is null or length(trim(name)) between 1 and 80),
  colors public.mtg_color[] not null default '{}',
  photo_paths text[] not null default '{}',
  list_url text check (list_url is null or list_url ~* '^https?://'),
  commander_names text[] not null default '{}',
  bracket smallint check (bracket between 1 and 5),
  submitted_by uuid not null default auth.uid() references auth.users (id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, player_id)
);
create index decks_player_id_idx on public.decks (player_id);

-- A Commander game (one table). Each game stands alone.
create table public.pods (
  id uuid primary key default gen_random_uuid(),
  group_id uuid references public.groups (id) on delete set null,
  created_by uuid not null default auth.uid() references auth.users (id) on delete restrict,
  starting_life smallint not null default 40 check (starting_life between 1 and 999),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  winner_player_id uuid references public.players (id) on delete set null,
  created_at timestamptz not null default now()
);

-- One seat in a Commander game. Commander names are always public, so they live
-- here and not in the hidden `decks` table.
create table public.pod_seats (
  pod_id uuid not null references public.pods (id) on delete cascade,
  seat smallint not null check (seat between 1 and 8),
  player_id uuid references public.players (id) on delete set null, -- null = open seat
  commander_names text[] not null default '{}',
  bracket smallint check (bracket between 1 and 5),
  list_url text check (list_url is null or list_url ~* '^https?://'),
  knockout_order smallint check (knockout_order >= 1), -- 1 = first player knocked out
  primary key (pod_id, seat),
  unique (pod_id, player_id)
);
create index pod_seats_player_id_idx on public.pod_seats (player_id);

-- Codes for linking an account to a player name. Redeeming one is done later
-- (phase 9) through a database function, never by editing `players` directly.
create table public.link_codes (
  code text primary key check (code ~ '^[A-Z0-9]{6}$'),
  player_id uuid not null references public.players (id) on delete cascade,
  created_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '7 days',
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index link_codes_player_id_idx on public.link_codes (player_id);

-- Phones that asked for pairing notifications.
create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

-- ---------------------------------------------------------------------------
-- Helper functions (used by the access rules)
-- ---------------------------------------------------------------------------

-- True when the signed-in user organizes this event.
create function public.is_event_organizer(p_event_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.events e
    where e.id = p_event_id and e.organizer_id = auth.uid()
  );
$$;

-- True when the signed-in user created this Commander game.
create function public.is_pod_creator(p_pod_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.pods p
    where p.id = p_pod_id and p.created_by = auth.uid()
  );
$$;

-- True when this player name is linked to the signed-in user.
create function public.is_my_player(p_player_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.players pl
    where pl.id = p_player_id and pl.user_id = auth.uid()
  );
$$;

-- Lists which players in an event have submitted a deck, without revealing the
-- deck itself. This powers the "Deck submitted ✓" badge for everyone else.
create function public.deck_submitted_player_ids(p_event_id uuid)
returns setof uuid
language sql stable security definer
set search_path = ''
as $$
  select d.player_id from public.decks d where d.event_id = p_event_id;
$$;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- Events only move forward: setup -> running -> finished. A finished event can't
-- be reopened, and "open decklists" can't be switched once the event has started.
-- Without this, an organizer could mark an event finished, read every deck, and
-- then put it back to running.
create function public.guard_event_changes()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.organizer_id is distinct from old.organizer_id then
    raise exception 'The organizer of an event cannot be changed.';
  end if;
  if old.status = 'finished' and new.status <> 'finished' then
    raise exception 'A finished event cannot be reopened.';
  end if;
  if old.status = 'running' and new.status = 'setup' then
    raise exception 'A started event cannot go back to setup.';
  end if;
  if new.open_decklists is distinct from old.open_decklists and old.status <> 'setup' then
    raise exception 'Open decklists can only be changed before the event starts.';
  end if;
  if new.status = 'running' and old.status = 'setup' and new.started_at is null then
    new.started_at := now();
  end if;
  if new.status = 'finished' and old.status <> 'finished' and new.finished_at is null then
    new.finished_at := now();
  end if;
  return new;
end;
$$;

create trigger events_guard_changes
before update on public.events
for each row execute function public.guard_event_changes();

-- New events always start in setup, so they can't be created already finished.
create function public.guard_event_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status <> 'setup' then
    raise exception 'New events must start in setup.';
  end if;
  return new;
end;
$$;

create trigger events_guard_insert
before insert on public.events
for each row execute function public.guard_event_insert();

-- Keep matches.event_id in step with the round it belongs to.
create function public.set_match_event_id()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  select r.event_id into new.event_id from public.rounds r where r.id = new.round_id;
  return new;
end;
$$;

create trigger matches_set_event_id
before insert or update of round_id, event_id on public.matches
for each row execute function public.set_match_event_id();

create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger decks_touch_updated_at
before update on public.decks
for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.groups enable row level security;
alter table public.players enable row level security;
alter table public.formats enable row level security;
alter table public.events enable row level security;
alter table public.event_players enable row level security;
alter table public.rounds enable row level security;
alter table public.matches enable row level security;
alter table public.decks enable row level security;
alter table public.pods enable row level security;
alter table public.pod_seats enable row level security;
alter table public.link_codes enable row level security;
alter table public.push_subscriptions enable row level security;

-- groups: anyone signed in can read; you manage the groups you made.
create policy "groups: signed in can read" on public.groups
  for select to authenticated using (true);
create policy "groups: create your own" on public.groups
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "groups: creator can edit" on public.groups
  for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy "groups: creator can delete" on public.groups
  for delete to authenticated using (created_by = (select auth.uid()));

-- players: anyone signed in can read (records are visible from anywhere).
-- A new player can only be linked to yourself; linking anyone else goes through
-- a link code (phase 9). The creator or the linked person can rename.
create policy "players: signed in can read" on public.players
  for select to authenticated using (true);
create policy "players: signed in can add" on public.players
  for insert to authenticated
  with check (created_by = (select auth.uid()) and (user_id is null or user_id = (select auth.uid())));
create policy "players: creator or linked person can edit" on public.players
  for update to authenticated
  using (created_by = (select auth.uid()) or user_id = (select auth.uid()))
  with check (created_by = (select auth.uid()) or user_id = (select auth.uid()));
create policy "players: creator can delete unlinked" on public.players
  for delete to authenticated
  using (created_by = (select auth.uid()) and user_id is null);

-- formats: everyone can read (even before signing in). Signed-in people can add
-- custom formats and edit the custom ones they made. Built-in ones are locked.
create policy "formats: everyone can read" on public.formats
  for select to anon, authenticated using (true);
create policy "formats: add custom" on public.formats
  for insert to authenticated
  with check (is_custom and created_by = (select auth.uid()));
create policy "formats: creator edits custom" on public.formats
  for update to authenticated
  using (is_custom and created_by = (select auth.uid()))
  with check (is_custom and created_by = (select auth.uid()));
create policy "formats: creator deletes custom" on public.formats
  for delete to authenticated
  using (is_custom and created_by = (select auth.uid()));

-- events: anyone signed in can read; only the organizer can change one.
create policy "events: signed in can read" on public.events
  for select to authenticated using (true);
create policy "events: organize your own" on public.events
  for insert to authenticated with check (organizer_id = (select auth.uid()));
create policy "events: organizer can edit" on public.events
  for update to authenticated
  using (organizer_id = (select auth.uid())) with check (organizer_id = (select auth.uid()));
create policy "events: organizer can delete" on public.events
  for delete to authenticated using (organizer_id = (select auth.uid()));

-- event_players, rounds, matches: anyone signed in can read; the organizer writes.
-- (Players reporting their own results comes in phase 5, through a function.)
create policy "event_players: signed in can read" on public.event_players
  for select to authenticated using (true);
create policy "event_players: organizer can add" on public.event_players
  for insert to authenticated with check (public.is_event_organizer(event_id));
create policy "event_players: organizer can edit" on public.event_players
  for update to authenticated
  using (public.is_event_organizer(event_id)) with check (public.is_event_organizer(event_id));
create policy "event_players: organizer can delete" on public.event_players
  for delete to authenticated using (public.is_event_organizer(event_id));

create policy "rounds: signed in can read" on public.rounds
  for select to authenticated using (true);
create policy "rounds: organizer can add" on public.rounds
  for insert to authenticated with check (public.is_event_organizer(event_id));
create policy "rounds: organizer can edit" on public.rounds
  for update to authenticated
  using (public.is_event_organizer(event_id)) with check (public.is_event_organizer(event_id));
create policy "rounds: organizer can delete" on public.rounds
  for delete to authenticated using (public.is_event_organizer(event_id));

create policy "matches: signed in can read" on public.matches
  for select to authenticated using (true);
create policy "matches: organizer can add" on public.matches
  for insert to authenticated with check (public.is_event_organizer(event_id));
create policy "matches: organizer can edit" on public.matches
  for update to authenticated
  using (public.is_event_organizer(event_id)) with check (public.is_event_organizer(event_id));
create policy "matches: organizer can delete" on public.matches
  for delete to authenticated using (public.is_event_organizer(event_id));

-- decks: the hidden-information rule.
-- Read: your own submissions always; everyone's once the event is finished, or
-- during the event if it was set up with open decklists.
create policy "decks: submitter, or everyone once revealed" on public.decks
  for select to authenticated
  using (
    submitted_by = (select auth.uid())
    or exists (
      select 1 from public.events e
      where e.id = decks.event_id and (e.status = 'finished' or e.open_decklists)
    )
  );
-- Write: a player adds their own deck (their player name is linked to them).
-- After the event ends, the organizer can add or fix anyone's.
create policy "decks: add your own, or organizer after the end" on public.decks
  for insert to authenticated
  with check (
    submitted_by = (select auth.uid())
    and (
      public.is_my_player(player_id)
      or exists (
        select 1 from public.events e
        where e.id = decks.event_id and e.status = 'finished' and e.organizer_id = (select auth.uid())
      )
    )
  );
create policy "decks: edit your own, or organizer after the end" on public.decks
  for update to authenticated
  using (
    public.is_my_player(player_id)
    or exists (
      select 1 from public.events e
      where e.id = decks.event_id and e.status = 'finished' and e.organizer_id = (select auth.uid())
    )
  )
  with check (
    public.is_my_player(player_id)
    or exists (
      select 1 from public.events e
      where e.id = decks.event_id and e.status = 'finished' and e.organizer_id = (select auth.uid())
    )
  );
create policy "decks: delete your own" on public.decks
  for delete to authenticated
  using (submitted_by = (select auth.uid()) and public.is_my_player(player_id));

-- pods and pod_seats: anyone signed in can read; the game's creator writes.
create policy "pods: signed in can read" on public.pods
  for select to authenticated using (true);
create policy "pods: create your own" on public.pods
  for insert to authenticated with check (created_by = (select auth.uid()));
create policy "pods: creator can edit" on public.pods
  for update to authenticated
  using (created_by = (select auth.uid())) with check (created_by = (select auth.uid()));
create policy "pods: creator can delete" on public.pods
  for delete to authenticated using (created_by = (select auth.uid()));

create policy "pod_seats: signed in can read" on public.pod_seats
  for select to authenticated using (true);
create policy "pod_seats: creator can add" on public.pod_seats
  for insert to authenticated with check (public.is_pod_creator(pod_id));
create policy "pod_seats: creator can edit" on public.pod_seats
  for update to authenticated
  using (public.is_pod_creator(pod_id)) with check (public.is_pod_creator(pod_id));
create policy "pod_seats: creator can delete" on public.pod_seats
  for delete to authenticated using (public.is_pod_creator(pod_id));

-- link_codes: only the person who made a code can see it, and you can only make
-- codes for unlinked player names you created.
create policy "link_codes: creator can read" on public.link_codes
  for select to authenticated using (created_by = (select auth.uid()));
create policy "link_codes: creator can make" on public.link_codes
  for insert to authenticated
  with check (
    created_by = (select auth.uid())
    and exists (
      select 1 from public.players pl
      where pl.id = link_codes.player_id
        and pl.created_by = (select auth.uid())
        and pl.user_id is null
    )
  );
create policy "link_codes: creator can delete" on public.link_codes
  for delete to authenticated using (created_by = (select auth.uid()));

-- push_subscriptions: only your own devices.
create policy "push_subscriptions: your own" on public.push_subscriptions
  for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Table permissions
-- ---------------------------------------------------------------------------
-- The policies above decide which rows. These grants decide which tables and
-- columns the app may touch at all.

revoke all on all tables in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon;

grant select on public.formats to anon;

grant select, insert, update, delete on
  public.groups, public.formats, public.events, public.event_players, public.rounds,
  public.matches, public.pods, public.pod_seats, public.push_subscriptions
  to authenticated;

-- decks: which event, which player, and who submitted can't be changed afterwards.
grant select, insert, delete on public.decks to authenticated;
grant update (name, colors, photo_paths, list_url, commander_names, bracket) on public.decks to authenticated;
grant select, insert, delete on public.link_codes to authenticated;

-- players: the app may never set or change who a player is linked to, except
-- linking a brand-new player to yourself (checked by the insert policy).
grant select, delete on public.players to authenticated;
grant insert (id, group_id, display_name, user_id) on public.players to authenticated;
grant update (group_id, display_name) on public.players to authenticated;

grant execute on function
  public.is_event_organizer(uuid), public.is_pod_creator(uuid), public.is_my_player(uuid),
  public.deck_submitted_player_ids(uuid)
  to authenticated;
