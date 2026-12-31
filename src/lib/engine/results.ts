import type { Match, MatchResult } from './types'

const VALID_SCORES = {
  1: ['1-0', '0-1', '0-0'],
  3: ['2-0', '2-1', '1-2', '0-2', '1-1', '0-0'],
} as const

/** Whether a score can be entered. Pass `allowDraw: false` for the top cut. */
export function isValidResult(result: MatchResult, options: { bestOf: 1 | 3; allowDraw: boolean }): boolean {
  const { player1Games, player2Games } = result
  if (!options.allowDraw && player1Games === player2Games) return false
  const scores: readonly string[] = VALID_SCORES[options.bestOf]
  return scores.includes(`${player1Games}-${player2Games}`)
}

/** Byes need no result, so they always count as finished. */
export function isMatchFinished(match: Match): boolean {
  return match.player2 === null || match.result !== null
}

/** Round numbers that exist and have every result in. */
export function finishedRounds(matches: Match[]): Set<number> {
  const rounds = new Set(matches.map((m) => m.round))
  for (const m of matches) if (!isMatchFinished(m)) rounds.delete(m.round)
  return rounds
}
