import type { EventPlayer, Match, MatchResult, Pairing, PlayerId } from './index'

/** A repeatable random source, so a failing test fails the same way every time. */
export function seededRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function makePlayers(count: number): EventPlayer[] {
  return Array.from({ length: count }, (_, i) => ({ id: `p${String(i + 1).padStart(2, '0')}` }))
}

/** `score` is written the way it's tapped in, e.g. "2-1". Null means no result yet. */
export function match(round: number, player1: PlayerId, player2: PlayerId, score: string | null): Match {
  let result: MatchResult | null = null
  if (score) {
    const [player1Games, player2Games] = score.split('-').map(Number)
    result = { player1Games, player2Games }
  }
  return { round, table: null, player1, player2, result }
}

export function bye(round: number, player: PlayerId): Match {
  return { round, table: null, player1: player, player2: null, result: null }
}

const SCORES = ['2-0', '2-1', '1-2', '0-2', '1-1', '0-0']

/** Turns new pairings into played matches with random results. */
export function playRound(round: number, pairings: Pairing[], random: () => number): Match[] {
  return pairings.map((p) =>
    p.player2 === null
      ? { ...p, round, result: null }
      : { ...match(round, p.player1, p.player2, SCORES[Math.floor(random() * SCORES.length)]), table: p.table },
  )
}

export const pairKey = (a: PlayerId, b: PlayerId) => [a, b].sort().join(' ')
