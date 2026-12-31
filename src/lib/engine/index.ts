/**
 * The tournament engine: Swiss pairings, byes, standings and top cut.
 * Plain TypeScript with no React or Supabase. Nothing here is stored; standings
 * are worked out from the match results every time.
 */
export { pairAcrossTable } from './acrossTable'
export { maxSwissRounds, pairNextRound } from './pairing'
export type { PairingFailure, PairingOutcome } from './pairing'
export { shuffled } from './random'
export type { RandomSource } from './random'
export { finishedRounds, isMatchFinished, isValidResult } from './results'
export { computeStandings } from './standings'
export type { Standing } from './standings'
export { nextTopCutRound, startTopCut } from './topCut'
export type { TopCutProgress, TopCutStart } from './topCut'
export type { EventPlayer, Match, MatchResult, Pairing, PlayerId } from './types'
