import { createContext, useContext } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { KnownFormat, KnownPlayer, StartEventRequest } from './eventDraft'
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
}

export interface EventDetails extends EventHeading {
  organizerId: string
  plannedRounds: number
  topCutSize: number
  timerMinutes: number
  bestOf: number
  draftSeating: boolean
  players: { id: string; name: string; draftSeat: number | null }[]
}

/** Everything the event screens need from the database. Methods throw if a request fails. */
export interface EventsApi {
  loadSetup(userId: string): Promise<SetupData>
  startEvent(request: StartEventRequest): Promise<void>
  /** Null when there's no such event. */
  loadEvent(eventId: string): Promise<EventDetails | null>
  deleteEvent(eventId: string): Promise<void>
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

export function createEventsApi(db: SupabaseClient): EventsApi {
  return {
    async loadSetup(userId) {
      const [players, formats, last, running] = await Promise.all([
        db.rpc('my_player_list').throwOnError(),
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
      ])
      type UsageRow = { id: string; total_events: number; recent_events: number }
      const usage = (row: UsageRow) => ({ id: row.id, totalEvents: row.total_events, recentEvents: row.recent_events })
      const lastRow = (last.data as unknown as { event_players: { count: number }[] }[])[0]
      return {
        players: (players.data as (UsageRow & { display_name: string })[]).map((p) => ({ ...usage(p), name: p.display_name })),
        formats: (formats.data as (UsageRow & { name: string; kind: string })[]).map((f) => ({
          ...usage(f),
          name: f.name,
          kind: f.kind === 'constructed' ? 'constructed' : 'limited',
        })),
        lastPlayerCount: lastRow?.event_players[0]?.count ?? null,
        running: (running.data as unknown as EventRow[]).map(heading),
      }
    },

    async startEvent({ event, players }) {
      await db.rpc('start_event', { p_event: event, p_players: players }).throwOnError()
    },

    async loadEvent(eventId) {
      const { data } = await db
        .from('events')
        .select(
          'id, name, created_at, organizer_id, planned_rounds, top_cut_size, round_timer_minutes, best_of, draft_seating, formats(name), event_players(draft_seat, players(id, display_name))',
        )
        .eq('id', eventId)
        .maybeSingle()
        .throwOnError()
      if (!data) return null
      const row = data as unknown as EventRow & {
        organizer_id: string
        planned_rounds: number
        top_cut_size: number
        round_timer_minutes: number
        best_of: number
        draft_seating: boolean
        event_players: { draft_seat: number | null; players: { id: string; display_name: string } }[]
      }
      return {
        ...heading(row),
        organizerId: row.organizer_id,
        plannedRounds: row.planned_rounds,
        topCutSize: row.top_cut_size,
        timerMinutes: row.round_timer_minutes,
        bestOf: row.best_of,
        draftSeating: row.draft_seating,
        players: row.event_players.map((ep) => ({
          id: ep.players.id,
          name: ep.players.display_name,
          draftSeat: ep.draft_seat,
        })),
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
