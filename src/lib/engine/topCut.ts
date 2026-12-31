import { isMatchFinished } from './results'
import type { Standing } from './standings'
import type { Match, Pairing, PlayerId } from './types'

/** Bracket order: neighbours' winners meet next, and seeds 1 and 2 only meet in the final. */
const BRACKETS = {
  4: [[1, 4], [2, 3]],
  8: [[1, 8], [4, 5], [2, 7], [3, 6]],
} as const

export type TopCutStart = { ok: true; pairings: Pairing[] } | { ok: false; reason: 'not_enough_players' }

export type TopCutProgress =
  | { status: 'round_not_finished' }
  | { status: 'next_round'; pairings: Pairing[] }
  | { status: 'finished'; champion: PlayerId }

/** First top-cut round, seeded by the final Swiss standings. Dropped players are skipped. */
export function startTopCut(standings: Standing[], size: 4 | 8): TopCutStart {
  const seeds = standings.filter((s) => !s.dropped).map((s) => s.playerId)
  if (seeds.length < size) return { ok: false, reason: 'not_enough_players' }
  return {
    ok: true,
    pairings: BRACKETS[size].map(([high, low], i) => ({
      table: i + 1,
      player1: seeds[high - 1],
      player2: seeds[low - 1],
    })),
  }
}

/** What happens after the latest top-cut round. Pass top-cut matches only, with their tables. */
export function nextTopCutRound(matches: Match[]): TopCutProgress {
  const latest = Math.max(...matches.map((m) => m.round))
  const current = matches.filter((m) => m.round === latest).sort((a, b) => (a.table ?? 0) - (b.table ?? 0))
  if (current.length === 0) throw new Error('The top cut has not started')
  if (!current.every(isMatchFinished)) return { status: 'round_not_finished' }

  const winners = current.map(winnerOf)
  if (winners.length === 1) return { status: 'finished', champion: winners[0] }
  const pairings: Pairing[] = []
  for (let i = 0; i < winners.length; i += 2) {
    pairings.push({ table: i / 2 + 1, player1: winners[i], player2: winners[i + 1] })
  }
  return { status: 'next_round', pairings }
}

function winnerOf({ player1, player2, result }: Match): PlayerId {
  if (player2 === null) return player1
  if (!result || result.player1Games === result.player2Games) throw new Error("A top-cut match can't end in a draw")
  return result.player1Games > result.player2Games ? player1 : player2
}
