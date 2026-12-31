import { maxSwissRounds, shuffled, type RandomSource } from './engine'

/** The two halves of the toggle on Events home. "Limited" includes cubes. */
export type EventKind = 'limited' | 'constructed'
export type TopCutSize = 0 | 4 | 8

/** How often something was used in this person's events. */
export interface Usage {
  totalEvents: number
  /** Events in the last 90 days. They are also part of totalEvents. */
  recentEvents: number
}

export interface KnownPlayer extends Usage {
  id: string
  name: string
}

export interface KnownFormat extends Usage {
  id: string
  name: string
  kind: EventKind
}

export interface DraftPlayer {
  id: string
  name: string
  /** Typed in just now, so not in the database until the event starts. */
  isNew: boolean
}

export interface DraftFormat {
  id: string
  name: string
  kind: EventKind
}

/** Everything chosen so far for an event that hasn't started. Kept on the device. */
export interface EventDraft {
  /** Chosen up front so that pressing Start twice can't make two events. */
  eventId: string
  kind: EventKind
  /** The chosen format for each half of the toggle, so switching back keeps it. */
  formatIds: Record<EventKind, string | null>
  /** Formats added here but not saved yet. */
  newFormats: DraftFormat[]
  /** Who is playing, in the order they were picked. */
  players: DraftPlayer[]
  /** Names typed in for this event, including any that were tapped off again. */
  newPlayers: DraftPlayer[]
  /** Null until changed, which means "same as the last event". */
  playerCount: number | null
  rounds: number
  topCut: TopCutSize
  timerMinutes: number
  tableNumbers: boolean
  draftSeating: boolean
  acrossTable: boolean
  /** Null means the automatic name. */
  name: string | null
  bestOf: 1 | 3
  selfReporting: boolean
  lateEntries: boolean
  openDecklists: boolean
}

export const MIN_PLAYERS = 2
export const MAX_PLAYERS = 64
export const DEFAULT_PLAYERS = 8
export const MAX_ROUNDS = 20
export const TIMER_PRESETS = [45, 50, 55]
export const MAX_TIMER_MINUTES = 180
export const NAME_MAX = { player: 40, format: 60, event: 80 }

export function newDraft(): EventDraft {
  return {
    eventId: crypto.randomUUID(),
    kind: 'limited',
    formatIds: { limited: null, constructed: null },
    newFormats: [],
    players: [],
    newPlayers: [],
    playerCount: null,
    rounds: 3,
    topCut: 0,
    timerMinutes: 50,
    tableNumbers: false,
    draftSeating: false,
    acrossTable: false,
    name: null,
    bestOf: 3,
    selfReporting: true,
    lateEntries: true,
    openDecklists: false,
  }
}

const RECENT_WEIGHT = 0.5

/** Most used first, with a bonus for recent use. Ties are alphabetical. */
export function byUsage<T extends Usage & { name: string }>(items: T[]): T[] {
  const score = (u: Usage) => u.totalEvents + RECENT_WEIGHT * u.recentEvents
  return [...items].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))
}

/** Two names count as the same if they differ only in capitals or spacing. */
export function sameName(a: string, b: string): boolean {
  const tidy = (s: string) => s.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()
  return tidy(a) === tidy(b)
}

/**
 * The choices that will really be used. Some depend on each other (rounds are
 * capped by the player count, draft seating is for Limited only), so the draft
 * keeps what was asked for and this works out what is possible right now.
 */
export function effectiveSetup(draft: EventDraft, lastPlayerCount: number | null) {
  const playerCount = clamp(
    Math.max(draft.players.length, draft.playerCount ?? lastPlayerCount ?? DEFAULT_PLAYERS),
    MIN_PLAYERS,
    MAX_PLAYERS,
  )
  const maxRounds = Math.min(maxSwissRounds(playerCount), MAX_ROUNDS)
  const draftSeating = draft.kind === 'limited' && draft.draftSeating
  return {
    playerCount,
    maxRounds,
    rounds: clamp(draft.rounds, 1, maxRounds),
    topCut: draft.topCut <= playerCount ? draft.topCut : (0 as const),
    draftSeating,
    acrossTable: draftSeating && draft.acrossTable,
  }
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

/** What gets sent to the database function `start_event`. */
export interface StartEventRequest {
  event: Record<string, unknown> & { id: string }
  players: {
    id: string
    name: string
    is_new: boolean
    is_placeholder: boolean
    draft_seat: number | null
  }[]
}

export function buildStartRequest(
  draft: EventDraft,
  lastPlayerCount: number | null,
  openSeatName: (seat: number) => string,
  random: RandomSource = Math.random,
): StartEventRequest {
  const setup = effectiveSetup(draft, lastPlayerCount)
  const formatId = draft.formatIds[draft.kind]
  const newFormat = draft.newFormats.find((f) => f.id === formatId)

  const players = Array.from({ length: setup.playerCount }, (_, i) => {
    const picked = draft.players[i]
    return picked
      ? { id: picked.id, name: picked.name, is_new: picked.isNew, is_placeholder: false }
      : { id: crypto.randomUUID(), name: openSeatName(i + 1), is_new: true, is_placeholder: true }
  })
  const seats = setup.draftSeating ? shuffled(players.map((_, i) => i + 1), random) : null

  return {
    event: {
      id: draft.eventId,
      format_id: newFormat ? null : formatId,
      new_format: newFormat ? { name: newFormat.name, kind: newFormat.kind } : null,
      name: draft.name?.trim() || null,
      best_of: draft.bestOf,
      planned_rounds: setup.rounds,
      top_cut_size: setup.topCut,
      round_timer_minutes: draft.timerMinutes,
      table_numbers: draft.tableNumbers,
      draft_seating: setup.draftSeating,
      cross_pair_round_one: setup.acrossTable,
      self_reporting: draft.selfReporting,
      late_entries: draft.lateEntries,
      open_decklists: draft.openDecklists,
    },
    players: players.map((p, i) => ({ ...p, draft_seat: seats ? seats[i] : null })),
  }
}

// The version is part of the key: a changed draft shape simply starts fresh.
const STORAGE_KEY = 'upkeep.eventDraft.v1'

/** Picks up where the organizer left off, even if the phone closed the app. */
export function loadDraft(): EventDraft {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved) return { ...newDraft(), ...(JSON.parse(saved) as EventDraft) }
  } catch {
    // Storage is blocked or damaged: start fresh.
  }
  return newDraft()
}

export function saveDraft(draft: EventDraft): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(draft))
  } catch {
    // Storage is blocked or full. The draft still works until the app closes.
  }
}

export function clearDraft(): void {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Nothing was saved, so there is nothing to clear.
  }
}
