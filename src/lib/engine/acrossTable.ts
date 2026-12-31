import type { PairingOutcome } from './pairing'
import { shuffled, type RandomSource } from './random'
import type { Pairing, PlayerId } from './types'

/**
 * Round 1 after a draft: everyone plays the person sitting opposite them. Pass
 * the active players in seat order. With an odd number, someone at random gets
 * the bye and the rest close the gap.
 */
export function pairAcrossTable(seats: PlayerId[], random: RandomSource = Math.random): PairingOutcome {
  if (seats.length < 2) return { ok: false, reason: 'not_enough_players' }
  const bye = seats.length % 2 === 1 ? shuffled(seats, random)[0] : null
  const seated = seats.filter((id) => id !== bye)
  const half = seated.length / 2
  const pairings: Pairing[] = seated
    .slice(0, half)
    .map((player1, i) => ({ table: i + 1, player1, player2: seated[i + half] }))
  if (bye !== null) pairings.push({ table: null, player1: bye, player2: null })
  return { ok: true, round: 1, pairings }
}
