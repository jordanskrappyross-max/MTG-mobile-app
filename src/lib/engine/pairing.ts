import { minCostPerfectMatching } from './matching'
import { isMatchFinished } from './results'
import { computeStandings, type Standing } from './standings'
import type { EventPlayer, Match, Pairing, PlayerId } from './types'

export type PairingFailure =
  | 'not_enough_players'
  /** A result from the current round is still missing. */
  | 'round_not_finished'
  /** An event can't have more rounds than players minus one. */
  | 'round_limit_reached'
  /** Every possible arrangement would repeat an opponent. */
  | 'only_rematches_left'
  /** Someone has to sit out, but every active player already has. */
  | 'everyone_had_a_bye'

export type PairingOutcome =
  | { ok: true; round: number; pairings: Pairing[] }
  | { ok: false; reason: PairingFailure }

/** Returns a number from 0 up to (not including) 1, like Math.random. */
export type RandomSource = () => number

/** The most Swiss rounds an event of this size can have. */
export function maxSwissRounds(playerCount: number): number {
  return Math.max(0, playerCount - 1)
}

/**
 * Pairs the next Swiss round. `players` is everyone who has been in the event,
 * including drops; `matches` is every Swiss match so far.
 *
 * - No rematches, ever.
 * - An odd player count gives a bye to the lowest-ranked player who hasn't had
 *   one. If that would force a rematch, the next one up gets it instead.
 * - Players meet others on equal points wherever possible (see `pairPool`).
 */
export function pairNextRound(
  players: EventPlayer[],
  matches: Match[],
  random: RandomSource = Math.random,
): PairingOutcome {
  const round = matches.reduce((last, m) => Math.max(last, m.round), 0) + 1
  const standings = computeStandings(players, matches)
  if (!matches.every(isMatchFinished)) return { ok: false, reason: 'round_not_finished' }

  const activeIds = new Set(players.filter((p) => isActive(p, round)).map((p) => p.id))
  if (activeIds.size < 2) return { ok: false, reason: 'not_enough_players' }
  if (round > maxSwissRounds(players.length)) return { ok: false, reason: 'round_limit_reached' }

  const active = standings.filter((s) => activeIds.has(s.playerId))
  const played = opponentsMet(matches)
  if (active.length % 2 === 0) {
    const pairings = pairPool(active, played, random)
    return pairings ? { ok: true, round, pairings } : { ok: false, reason: 'only_rematches_left' }
  }

  const candidates = shuffled(active, random)
    .filter((s) => s.byes === 0)
    .sort((a, b) => b.rank - a.rank)
  if (candidates.length === 0) return { ok: false, reason: 'everyone_had_a_bye' }
  for (const { playerId } of candidates) {
    const pairings = pairPool(active.filter((s) => s.playerId !== playerId), played, random)
    if (pairings) {
      return { ok: true, round, pairings: [...pairings, { table: null, player1: playerId, player2: null }] }
    }
  }
  return { ok: false, reason: 'only_rematches_left' }
}

function isActive(player: EventPlayer, round: number): boolean {
  return (player.joinedRound ?? 1) <= round && (player.droppedAfterRound == null || player.droppedAfterRound >= round)
}

function opponentsMet(matches: Match[]): Map<PlayerId, Set<PlayerId>> {
  const met = new Map<PlayerId, Set<PlayerId>>()
  const add = (a: PlayerId, b: PlayerId) => met.set(a, (met.get(a) ?? new Set()).add(b))
  for (const { player1, player2 } of matches) {
    if (player2 === null) continue
    add(player1, player2)
    add(player2, player1)
  }
  return met
}

const RANDOM_STEPS = 1024

/**
 * Pairs an even number of players, given in standings order. Returns null if
 * it can't be done without a rematch.
 *
 * Out of every legal arrangement it picks, in order of importance:
 * 1. the fewest steps up or down between point groups in total. Moving down two
 *    groups is two steps;
 * 2. short moves over long ones, so an odd player out meets the next group down
 *    rather than the bottom of the table;
 * 3. at random.
 */
function pairPool(pool: Standing[], met: Map<PlayerId, Set<PlayerId>>, random: RandomSource): Pairing[] | null {
  const seats = shuffled(pool, random)
  const groups = [...new Set(pool.map((s) => s.matchPoints))].sort((a, b) => b - a)
  const groupOf = seats.map((s) => groups.indexOf(s.matchPoints))

  // Each rule is worth more than everything below it could ever add up to.
  const maxGap = Math.max(0, groups.length - 1)
  const tables = seats.length / 2
  const lengthWeight = tables * RANDOM_STEPS + 1
  const stepWeight = lengthWeight * (tables * maxGap * maxGap + 1)

  const partner = minCostPerfectMatching(seats.length, (i, j) => {
    if (met.get(seats[i].playerId)?.has(seats[j].playerId)) return null
    const gap = Math.abs(groupOf[i] - groupOf[j])
    return gap * stepWeight + gap * gap * lengthWeight + Math.floor(random() * RANDOM_STEPS)
  })
  if (!partner) return null

  const opponentOf = new Map(seats.map((s, i) => [s.playerId, seats[partner[i]].playerId]))
  const pairings: Pairing[] = []
  const seated = new Set<PlayerId>()
  // Walking down the standings puts the best-placed players at the top tables.
  for (const { playerId } of pool) {
    if (seated.has(playerId)) continue
    const player2 = opponentOf.get(playerId)!
    seated.add(player2)
    pairings.push({ table: pairings.length + 1, player1: playerId, player2 })
  }
  return pairings
}

function shuffled<T>(items: T[], random: RandomSource): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}
