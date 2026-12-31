import {
  computeStandings,
  nextTopCutRound,
  pairAcrossTable,
  pairNextRound,
  startTopCut,
  type EventPlayer,
  type Match,
  type MatchResult,
  type Pairing,
  type PairingFailure,
  type PlayerId,
  type RandomSource,
  type Standing,
} from './engine'
import type { RoundTimer } from './roundTimer'

export type RoundPhase = 'swiss' | 'top_cut'

export interface EventMatch extends Pairing {
  id: string
  /** What was entered or reported. It only counts once it's confirmed. */
  score: MatchResult | null
  confirmed: boolean
}

export interface EventRound {
  id: string
  /** Counts up through the whole event, so the top cut carries on after the Swiss rounds. */
  number: number
  phase: RoundPhase
  timer: RoundTimer
  matches: EventMatch[]
}

export interface EventEntrant extends EventPlayer {
  name: string
  /** The linked account, if any. */
  userId: string | null
  draftSeat: number | null
  joinedRound: number
  droppedAfterRound: number | null
}

/** The parts of an event that decide what happens next. */
export interface EventState {
  status: 'setup' | 'running' | 'finished'
  plannedRounds: number
  topCutSize: 0 | 4 | 8
  acrossTable: boolean
  lateEntries: boolean
  players: EventEntrant[]
  /** In order, round 1 first. */
  rounds: EventRound[]
}

/** A round that is ready to be saved. Ids are chosen here so that saving twice is harmless. */
export interface NewRound {
  id: string
  number: number
  phase: RoundPhase
  matches: (Pairing & { id: string })[]
}

export type NextStep =
  /** Results from the current round are still missing or unconfirmed. */
  | { kind: 'results' }
  | { kind: 'round'; round: NewRound }
  /** The next round can't be paired. `topCut` is there if the event can skip ahead to it. */
  | { kind: 'blocked'; reason: PairingFailure | 'top_cut_too_small'; topCut: NewRound | null }
  /** Every round has been played. */
  | { kind: 'done' }

export const latestRound = (event: EventState): EventRound | undefined => event.rounds.at(-1)

const isBye = (match: EventMatch) => match.player2 === null
const isDone = (match: EventMatch) => isBye(match) || match.confirmed

export const isRoundDone = (round: EventRound) => round.matches.every(isDone)

/** True once anyone has entered or reported a result in this round. */
export const hasResults = (round: EventRound) => round.matches.some((m) => m.score !== null)

/** Reported by a player and waiting for the organizer. */
export const reportedMatches = (round: EventRound) => round.matches.filter((m) => m.score !== null && !m.confirmed)

export const inTopCut = (event: EventState) => latestRound(event)?.phase === 'top_cut'

/** Only confirmed results reach the engine. */
function engineMatches(event: EventState, phase: RoundPhase): Match[] {
  return event.rounds
    .filter((r) => r.phase === phase)
    .flatMap((r) =>
      r.matches.map((m) => ({
        round: r.number,
        table: m.table,
        player1: m.player1,
        player2: m.player2,
        result: m.confirmed ? m.score : null,
      })),
    )
}

/** Swiss standings from the confirmed results so far. The top cut doesn't change them. */
export function standingsOf(event: EventState): Standing[] {
  return computeStandings(event.players, engineMatches(event, 'swiss'))
}

/** Works out what the organizer can do now, including the actual pairings for the next round. */
export function nextStep(event: EventState, random: RandomSource = Math.random): NextStep {
  const latest = latestRound(event)
  if (latest && !isRoundDone(latest)) return { kind: 'results' }
  const number = (latest?.number ?? 0) + 1
  const newRound = (phase: RoundPhase, pairings: Pairing[]): NewRound => ({
    id: crypto.randomUUID(),
    number,
    phase,
    matches: pairings.map((p) => ({ ...p, id: crypto.randomUUID() })),
  })

  if (latest?.phase === 'top_cut') {
    const progress = nextTopCutRound(engineMatches(event, 'top_cut'))
    return progress.status === 'next_round'
      ? { kind: 'round', round: newRound('top_cut', progress.pairings) }
      : { kind: 'done' }
  }

  const cut = event.topCutSize !== 0 && latest ? startTopCut(standingsOf(event), event.topCutSize) : null
  const topCut = cut?.ok ? newRound('top_cut', cut.pairings) : null

  if (event.rounds.length < event.plannedRounds) {
    const outcome =
      !latest && event.acrossTable
        ? pairAcrossTable(seatOrder(event), random)
        : pairNextRound(event.players, engineMatches(event, 'swiss'), random)
    return outcome.ok
      ? { kind: 'round', round: newRound('swiss', outcome.pairings) }
      : { kind: 'blocked', reason: outcome.reason, topCut }
  }
  if (event.topCutSize === 0) return { kind: 'done' }
  return topCut ? { kind: 'round', round: topCut } : { kind: 'blocked', reason: 'top_cut_too_small', topCut: null }
}

/** Who is starting round 1, around the table. Anyone added after the draft sits at the end. */
function seatOrder(event: EventState): PlayerId[] {
  return event.players
    .filter((p) => p.droppedAfterRound === null)
    .sort((a, b) => (a.draftSeat ?? Infinity) - (b.draftSeat ?? Infinity) || (a.id < b.id ? -1 : 1))
    .map((p) => p.id)
}

/**
 * Who won: the winner of the final, or first place if there was no top cut. More
 * than one if they're tied on everything. Empty when nobody has won yet.
 */
export function winnersOf(event: EventState): PlayerId[] {
  const latest = latestRound(event)
  if (!latest || !isRoundDone(latest)) return []
  if (latest.phase === 'top_cut') {
    const progress = nextTopCutRound(engineMatches(event, 'top_cut'))
    return progress.status === 'finished' ? [progress.champion] : []
  }
  if (event.status !== 'finished') return []
  return standingsOf(event).filter((s) => s.rank === 1).map((s) => s.playerId)
}

/**
 * What to tell the organizer before they change a result. A later round is
 * never re-paired by an edit, so say so once there is one.
 */
export function editNotice(event: EventState, round: EventRound): 'none' | 'next_round_paired' | 'next_round_has_results' {
  const later = event.rounds.filter((r) => r.number > round.number)
  if (later.some(hasResults)) return 'next_round_has_results'
  return later.length > 0 ? 'next_round_paired' : 'none'
}

export const canUndoPairings = (event: EventState, round: EventRound) =>
  event.status === 'running' && round.id === latestRound(event)?.id && !hasResults(round)

/** Whether someone added now would still get to play. */
export const canAddPlayers = (event: EventState) =>
  event.status === 'running' &&
  event.rounds.length < event.plannedRounds &&
  !inTopCut(event) &&
  (event.rounds.length === 0 || event.lateEntries)

export const canChangeDrops = (event: EventState) => event.status === 'running' && !inTopCut(event)

/** A drop can be taken back until a round has been paired without them. */
export const canUndrop = (event: EventState, player: EventEntrant) =>
  canChangeDrops(event) &&
  player.droppedAfterRound !== null &&
  player.droppedAfterRound >= (latestRound(event)?.number ?? 0)

/** The scores that can be tapped, best for player 1 first. */
export function possibleScores(bestOf: 1 | 3, phase: RoundPhase): MatchResult[] {
  const scores: [number, number][] =
    bestOf === 1 ? [[1, 0], [0, 1], [0, 0]] : [[2, 0], [2, 1], [1, 1], [0, 2], [1, 2], [0, 0]]
  return scores
    .filter(([a, b]) => phase === 'swiss' || a !== b)
    .map(([player1Games, player2Games]) => ({ player1Games, player2Games }))
}
