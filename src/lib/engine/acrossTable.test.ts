import { describe, expect, it } from 'vitest'
import { pairAcrossTable } from './index'
import { seededRandom } from './testHelpers'

describe('pairing across the draft table', () => {
  it('pairs each seat with the one opposite', () => {
    expect(pairAcrossTable(['a', 'b', 'c', 'd', 'e', 'f'])).toEqual({
      ok: true,
      round: 1,
      pairings: [
        { table: 1, player1: 'a', player2: 'd' },
        { table: 2, player1: 'b', player2: 'e' },
        { table: 3, player1: 'c', player2: 'f' },
      ],
    })
  })

  it('gives one random bye to an odd table, and seats everyone once', () => {
    const byes = new Set<string>()
    for (let seed = 0; seed < 50; seed++) {
      const outcome = pairAcrossTable(['a', 'b', 'c', 'd', 'e'], seededRandom(seed))
      if (!outcome.ok) throw new Error(outcome.reason)
      const bye = outcome.pairings.filter((p) => p.player2 === null)
      expect(bye).toHaveLength(1)
      byes.add(bye[0].player1)
      expect(outcome.pairings.flatMap((p) => [p.player1, p.player2]).filter(Boolean).sort()).toEqual(['a', 'b', 'c', 'd', 'e'])
    }
    expect(byes.size).toBe(5)
  })

  it('needs two players', () => {
    expect(pairAcrossTable(['a'])).toEqual({ ok: false, reason: 'not_enough_players' })
  })
})
