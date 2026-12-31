import { vi } from 'vitest'
import type { MatchResult } from '../lib/engine'
import type { StartEventRequest } from '../lib/eventDraft'
import type { EventEntrant, EventMatch } from '../lib/eventProgress'
import { NOT_STARTED, type RoundTimer } from '../lib/roundTimer'
import type { EventDetails, EventsApi, SetupData } from '../lib/eventsApi'

export const entrant = (id: string, name: string, changes: Partial<EventEntrant> = {}): EventEntrant => ({
  id,
  name,
  userId: null,
  draftSeat: null,
  joinedRound: 1,
  droppedAfterRound: null,
  ...changes,
})

/** An event organized by user "u1". */
export const makeDetails = (changes: Partial<EventDetails> = {}): EventDetails => ({
  id: 'ev1',
  name: null,
  formatName: null,
  createdAt: new Date(2026, 10, 20),
  organizerId: 'u1',
  status: 'running',
  plannedRounds: 3,
  topCutSize: 0,
  timerMinutes: 50,
  bestOf: 3,
  tableNumbers: false,
  draftSeating: false,
  acrossTable: false,
  selfReporting: true,
  lateEntries: true,
  players: [],
  rounds: [],
  ...changes,
})

const emptySetup: SetupData = { players: [], formats: [], lastPlayerCount: null, running: [], finished: [] }

/** Remembers one event in memory, the way the database would. */
export function fakeEventsApi(start: EventDetails, setup: SetupData = emptySetup) {
  let event = structuredClone(start)
  const change = (changes: Partial<EventDetails>) => {
    event = { ...event, ...changes }
  }
  const changeMatches = (matching: (m: EventMatch) => boolean, changes: Partial<EventMatch>) =>
    change({
      rounds: event.rounds.map((r) => ({ ...r, matches: r.matches.map((m) => (matching(m) ? { ...m, ...changes } : m)) })),
    })

  let changed: (() => void) | null = null

  return {
    loadSetup: vi.fn(async (_userId: string) => setup),
    loadPlayers: vi.fn(async () => setup.players),
    startEvent: vi.fn(async (_request: StartEventRequest) => {}),
    loadEvent: vi.fn(async (_eventId: string): Promise<EventDetails | null> => structuredClone(event)),
    deleteEvent: vi.fn(async (_eventId: string) => {}),
    finishEvent: vi.fn(async (_eventId: string) => change({ status: 'finished' })),
    saveRound: vi.fn<EventsApi['saveRound']>(async (_eventId, round) =>
      change({
        rounds: [
          ...event.rounds,
          { ...round, timer: NOT_STARTED, matches: round.matches.map((m) => ({ ...m, score: null, confirmed: false })) },
        ],
      }),
    ),
    undoRound: vi.fn(async (roundId: string) => change({ rounds: event.rounds.filter((r) => r.id !== roundId) })),
    setResult: vi.fn(async (matchId: string, score: MatchResult | null) =>
      changeMatches((m) => m.id === matchId, { score, confirmed: score !== null }),
    ),
    confirmReports: vi.fn(async (matches: EventMatch[]) =>
      changeMatches((m) => matches.some((x) => x.id === m.id), { confirmed: true }),
    ),
    reportResult: vi.fn(async (matchId: string, score: MatchResult) => changeMatches((m) => m.id === matchId, { score })),
    setDropped: vi.fn(async (_eventId: string, playerId: string, droppedAfterRound: number | null) =>
      change({ players: event.players.map((p) => (p.id === playerId ? { ...p, droppedAfterRound } : p)) }),
    ),
    addLatePlayer: vi.fn<EventsApi['addLatePlayer']>(async (_eventId, player) =>
      change({ players: [...event.players, entrant(player.id, player.name, { joinedRound: event.rounds.length + 1 })] }),
    ),
    setTimer: vi.fn(async (roundId: string, timer: RoundTimer) =>
      change({ rounds: event.rounds.map((r) => (r.id === roundId ? { ...r, timer } : r)) }),
    ),
    setTimerMinutes: vi.fn(async (_eventId: string, timerMinutes: number) => change({ timerMinutes })),
    serverTime: vi.fn(async () => Date.now()),
    watchEvent: vi.fn((_eventId: string, onChange: () => void) => {
      changed = onChange
      return () => {
        changed = null
      }
    }),
    /** A change made on another phone. */
    changeElsewhere(changes: Partial<EventDetails>) {
      change(changes)
      changed?.()
    },
  } satisfies EventsApi & { changeElsewhere: unknown }
}
