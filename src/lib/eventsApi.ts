import { createContext, useContext } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { DraftPlayer, KnownFormat, KnownPlayer, StartEventRequest } from './eventDraft'
import type { EventEntrant, EventMatch, EventRound, EventState, NewRound } from './eventProgress'
import type { MatchResult } from './engine'
import type { RoundTimer } from './roundTimer'
import { supabase } from './supabase'

export interface EventHeading {
  id: string
  /** Null means the automatic name, from the format and date. */
  name: string | null
  formatName: string | null
  createdAt: Date
}

export interface SetupData {
  players: KnownPlayer[]
  formats: KnownFormat[]
  /** Null when this person hasn't run an event yet. */
  lastPlayerCount: number | null
  running: EventHeading[]
  /** The last few that ended, newest first. */
  finished: EventHeading[]
}

export interface EventDetails extends EventHeading, EventState {
  organizerId: string
  timerMinutes: number
  bestOf: 1 | 3
  tableNumbers: boolean
  draftSeating: boolean
  selfReporting: boolean
}

/** Everything the event screens need from the database. Methods throw if a request fails. */
export interface EventsApi {
  loadSetup(userId: string): Promise<SetupData>
  startEvent(request: StartEventRequest): Promise<void>
  /** Null when there's no such event. */
  loadEvent(eventId: string): Promise<EventDetails | null>
  deleteEvent(eventId: string): Promise<void>
  /** Can't be undone: a finished event never reopens. */
  finishEvent(eventId: string): Promise<void>
  saveRound(eventId: string, round: NewRound): Promise<void>
  undoRound(roundId: string): Promise<void>
  /** The organizer's own entry, which counts right away. Null clears the result. */
  setResult(matchId: string, result: MatchResult | null): Promise<void>
  /** Confirms exactly the scores that were on screen, in case a player just changed theirs. */
  confirmReports(matches: EventMatch[]): Promise<void>
  /** A linked player's own report, which waits for the organizer. */
  reportResult(matchId: string, result: MatchResult): Promise<void>
  /** `afterRound` is the last round they play. Null brings them back. */
  setDropped(eventId: string, playerId: string, afterRound: number | null): Promise<void>
  addLatePlayer(eventId: string, player: DraftPlayer): Promise<void>
  /** Shares the round's timer with everyone. Saving the same one twice is harmless. */
  setTimer(roundId: string, timer: RoundTimer): Promise<void>
  /** The usual round length, for this round and later ones. */
  setTimerMinutes(eventId: string, minutes: number): Promise<void>
  /** The database's clock, in milliseconds. */
  serverTime(): Promise<number>
  /**
   * Calls `onChange` whenever anything in the event changes on any phone, and each
   * time the live connection is made (something may have been missed before that).
   * Gives back a function that stops it.
   */
  watchEvent(eventId: string, onChange: () => void): () => void
  /** Everyone this person might want to add to an event. */
  loadPlayers(): Promise<KnownPlayer[]>
}

interface EventRow {
  id: string
  name: string | null
  created_at: string
  formats: { name: string } | null
}

const heading = (row: EventRow): EventHeading => ({
  id: row.id,
  name: row.name,
  formatName: row.formats?.name ?? null,
  createdAt: new Date(row.created_at),
})

interface EventDetailsRow extends EventRow {
  organizer_id: string
  status: EventState['status']
  planned_rounds: number
  top_cut_size: 0 | 4 | 8
  round_timer_minutes: number
  best_of: 1 | 3
  table_numbers: boolean
  draft_seating: boolean
  cross_pair_round_one: boolean
  self_reporting: boolean
  late_entries: boolean
  event_players: {
    draft_seat: number | null
    joined_round: number
    dropped_after_round: number | null
    players: { id: string; display_name: string; user_id: string | null }
  }[]
  rounds: {
    id: string
    number: number
    phase: EventRound['phase']
    timer_ends_at: string | null
    timer_remaining_seconds?: number | null
    matches: MatchRow[]
  }[]
}

interface MatchRow {
  id: string
  table_number: number | null
  player1_id: string
  player2_id: string | null
  player1_games: number | null
  player2_games: number | null
  drawn_games: number | null
  confirmed: boolean
}

// Rounds ask for every column, so events still open if the phase 6 database update
// (which adds a timer column) hasn't been run yet.
const EVENT_DETAILS = `
  id, name, created_at, organizer_id, status, planned_rounds, top_cut_size, round_timer_minutes, best_of,
  table_numbers, draft_seating, cross_pair_round_one, self_reporting, late_entries,
  formats(name),
  event_players(draft_seat, joined_round, dropped_after_round, players(id, display_name, user_id)),
  rounds(*, matches(
    id, table_number, player1_id, player2_id, player1_games, player2_games, drawn_games, confirmed
  ))`

const toMatch = (row: MatchRow): EventMatch => ({
  id: row.id,
  table: row.table_number,
  player1: row.player1_id,
  player2: row.player2_id,
  score:
    row.player1_games === null || row.player2_games === null
      ? null
      : { player1Games: row.player1_games, player2Games: row.player2_games, drawnGames: row.drawn_games ?? 0 },
  confirmed: row.confirmed,
})

/** Byes have no table, so they go last. */
const byTable = (a: EventMatch, b: EventMatch) => (a.table ?? Infinity) - (b.table ?? Infinity)

type UsageRow = { id: string; total_events: number; recent_events: number }
const usage = (row: UsageRow) => ({ id: row.id, totalEvents: row.total_events, recentEvents: row.recent_events })

export function createEventsApi(db: SupabaseClient): EventsApi {
  async function loadPlayers(): Promise<KnownPlayer[]> {
    const { data } = await db.rpc('my_player_list').throwOnError()
    return (data as (UsageRow & { display_name: string })[]).map((p) => ({ ...usage(p), name: p.display_name }))
  }

  return {
    loadPlayers,

    async loadSetup(userId) {
      const [players, formats, last, running, finished] = await Promise.all([
        loadPlayers(),
        db.rpc('my_format_list').throwOnError(),
        db
          .from('events')
          .select('id, event_players(count)')
          .eq('organizer_id', userId)
          .order('created_at', { ascending: false })
          .limit(1)
          .throwOnError(),
        db
          .from('events')
          .select('id, name, created_at, formats(name)')
          .eq('organizer_id', userId)
          .eq('status', 'running')
          .order('created_at', { ascending: false })
          .throwOnError(),
        db
          .from('events')
          .select('id, name, created_at, formats(name)')
          .eq('organizer_id', userId)
          .eq('status', 'finished')
          .order('finished_at', { ascending: false })
          .limit(5)
          .throwOnError(),
      ])
      const lastRow = (last.data as unknown as { event_players: { count: number }[] }[])[0]
      return {
        players,
        formats: (formats.data as (UsageRow & { name: string; kind: string })[]).map((f) => ({
          ...usage(f),
          name: f.name,
          kind: f.kind === 'constructed' ? 'constructed' : 'limited',
        })),
        lastPlayerCount: lastRow?.event_players[0]?.count ?? null,
        running: (running.data as unknown as EventRow[]).map(heading),
        finished: (finished.data as unknown as EventRow[]).map(heading),
      }
    },

    async startEvent({ event, players }) {
      await db.rpc('start_event', { p_event: event, p_players: players }).throwOnError()
    },

    async loadEvent(eventId) {
      const { data } = await db.from('events').select(EVENT_DETAILS).eq('id', eventId).maybeSingle().throwOnError()
      if (!data) return null
      const row = data as unknown as EventDetailsRow
      return {
        ...heading(row),
        organizerId: row.organizer_id,
        status: row.status,
        plannedRounds: row.planned_rounds,
        topCutSize: row.top_cut_size,
        timerMinutes: row.round_timer_minutes,
        bestOf: row.best_of,
        tableNumbers: row.table_numbers,
        draftSeating: row.draft_seating,
        acrossTable: row.cross_pair_round_one,
        selfReporting: row.self_reporting,
        lateEntries: row.late_entries,
        players: row.event_players.map(
          (ep): EventEntrant => ({
            id: ep.players.id,
            name: ep.players.display_name,
            userId: ep.players.user_id,
            draftSeat: ep.draft_seat,
            joinedRound: ep.joined_round,
            droppedAfterRound: ep.dropped_after_round,
          }),
        ),
        rounds: row.rounds
          .map((r) => ({
            id: r.id,
            number: r.number,
            phase: r.phase,
            timer: {
              endsAt: r.timer_ends_at === null ? null : Date.parse(r.timer_ends_at),
              remaining: r.timer_remaining_seconds ?? null,
            },
            matches: r.matches.map(toMatch).sort(byTable),
          }))
          .sort((a, b) => a.number - b.number),
      }
    },

    // Below, `.single()` makes an update that changed nothing (not allowed, or
    // already gone) fail instead of looking like it worked.

    async finishEvent(eventId) {
      await db.from('events').update({ status: 'finished' }).eq('id', eventId).select('id').single().throwOnError()
    },

    async saveRound(eventId, round) {
      await db
        .rpc('save_round', {
          p_event_id: eventId,
          p_round_id: round.id,
          p_number: round.number,
          p_phase: round.phase,
          p_matches: round.matches.map((m) => ({
            id: m.id,
            table_number: m.table,
            player1_id: m.player1,
            player2_id: m.player2,
          })),
        })
        .throwOnError()
    },

    async undoRound(roundId) {
      await db.rpc('undo_round', { p_round_id: roundId }).throwOnError()
    },

    async setResult(matchId, result) {
      const changes = result
        ? {
            player1_games: result.player1Games,
            player2_games: result.player2Games,
            drawn_games: result.drawnGames ?? 0,
            confirmed: true,
            confirmed_at: new Date().toISOString(),
          }
        : {
            player1_games: null,
            player2_games: null,
            drawn_games: null,
            confirmed: false,
            confirmed_at: null,
            reported_by: null,
            reported_at: null,
          }
      await db.from('matches').update(changes).eq('id', matchId).select('id').single().throwOnError()
    },

    async confirmReports(matches) {
      const confirmed_at = new Date().toISOString()
      await Promise.all(
        matches.map((m) =>
          db
            .from('matches')
            .update({ confirmed: true, confirmed_at })
            .match({ id: m.id, player1_games: m.score?.player1Games, player2_games: m.score?.player2Games })
            .select('id')
            .single()
            .throwOnError(),
        ),
      )
    },

    async reportResult(matchId, result) {
      await db
        .rpc('report_result', {
          p_match_id: matchId,
          p_player1_games: result.player1Games,
          p_player2_games: result.player2Games,
        })
        .throwOnError()
    },

    async setDropped(eventId, playerId, afterRound) {
      await db
        .from('event_players')
        .update({ dropped_after_round: afterRound })
        .match({ event_id: eventId, player_id: playerId })
        .select('player_id')
        .single()
        .throwOnError()
    },

    async addLatePlayer(eventId, player) {
      await db
        .rpc('add_late_player', {
          p_event_id: eventId,
          p_player_id: player.id,
          p_name: player.name,
          p_is_new: player.isNew,
        })
        .throwOnError()
    },

    async setTimer(roundId, timer) {
      await db
        .from('rounds')
        .update({
          timer_ends_at: timer.endsAt === null ? null : new Date(timer.endsAt).toISOString(),
          timer_remaining_seconds: timer.remaining,
        })
        .eq('id', roundId)
        .select('id')
        .single()
        .throwOnError()
    },

    async setTimerMinutes(eventId, minutes) {
      await db.from('events').update({ round_timer_minutes: minutes }).eq('id', eventId).select('id').single().throwOnError()
    },

    async serverTime() {
      const { data } = await db.rpc('server_time').throwOnError()
      return Date.parse(data as string)
    },

    watchEvent(eventId, onChange) {
      const inEvent = (table: string) => ({ event: '*' as const, schema: 'public', table, filter: `event_id=eq.${eventId}` })
      // The name must be new each time: reopening a channel that is still closing fails.
      const channel = db
        .channel(`event:${eventId}:${crypto.randomUUID()}`)
        .on('postgres_changes', inEvent('rounds'), onChange)
        .on('postgres_changes', inEvent('matches'), onChange)
        .on('postgres_changes', inEvent('event_players'), onChange)
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'events', filter: `id=eq.${eventId}` }, onChange)
        // Removed rows only carry their own id, so they can't be filtered by event.
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'rounds' }, onChange)
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'events' }, (change) => {
          if (change.old.id === eventId) onChange()
        })
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') onChange()
        })
      return () => {
        void db.removeChannel(channel)
      }
    },

    async deleteEvent(eventId) {
      await db.rpc('delete_event', { p_event_id: eventId }).throwOnError()
    },
  }
}

/** Null when the online database isn't set up. Tests pass a fake. */
export const EventsApiContext = createContext<EventsApi | null>(supabase && createEventsApi(supabase))

export function useEventsApi(): EventsApi | null {
  return useContext(EventsApiContext)
}
