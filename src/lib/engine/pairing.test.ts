import { describe, expect, it } from 'vitest'
import {
  computeStandings,
  maxSwissRounds,
  pairNextRound,
  type EventPlayer,
  type Match,
  type Pairing,
  type PairingOutcome,
} from './index'
import { bye, makePlayers, match, pairKey, playRound, seededRandom } from './testHelpers'

function paired(outcome: PairingOutcome): Pairing[] {
  if (!outcome.ok) throw new Error(`Expected pairings, got ${outcome.reason}`)
  return outcome.pairings
}
const keys = (pairings: Pairing[]) => pairings.map((p) => (p.player2 ? pairKey(p.player1, p.player2) : p.player1)).sort()
const byeOf = (pairings: Pairing[]) => pairings.find((p) => p.player2 === null)?.player1

describe('maxSwissRounds', () => {
  it('is one less than the number of players', () => {
    expect([0, 1, 2, 4, 7, 8].map(maxSwissRounds)).toEqual([0, 0, 1, 3, 6, 7])
  })
})

describe('round 1', () => {
  it('pairs everyone once, with table numbers from 1', () => {
    const pairings = paired(pairNextRound(makePlayers(8), [], seededRandom(1)))
    expect(pairings.map((p) => p.table)).toEqual([1, 2, 3, 4])
    expect(new Set(pairings.flatMap((p) => [p.player1, p.player2])).size).toBe(8)
  })

  it('gives one bye, with no table, when the count is odd', () => {
    const pairings = paired(pairNextRound(makePlayers(7), [], seededRandom(1)))
    expect(pairings).toHaveLength(4)
    expect(pairings.filter((p) => p.player2 === null)).toEqual([{ table: null, player1: expect.any(String), player2: null }])
    expect(pairings.at(-1)!.player2).toBeNull()
  })

  it('is evenly random, for both opponents and byes', () => {
    const random = seededRandom(7)
    const opponents: Record<string, number> = {}
    const byes: Record<string, number> = {}
    for (let i = 0; i < 3000; i++) {
      const even = paired(pairNextRound(makePlayers(4), [], random))
      const first = even.find((p) => p.player1 === 'p01' || p.player2 === 'p01')!
      const other = first.player1 === 'p01' ? first.player2! : first.player1
      opponents[other] = (opponents[other] ?? 0) + 1
      const odd = byeOf(paired(pairNextRound(makePlayers(3), [], random)))!
      byes[odd] = (byes[odd] ?? 0) + 1
    }
    for (const counts of [opponents, byes]) {
      expect(Object.keys(counts)).toHaveLength(3)
      for (const n of Object.values(counts)) expect(Math.abs(n - 1000)).toBeLessThan(150)
    }
  })

  it('leaves out people who drop before the start or join later', () => {
    const players: EventPlayer[] = [...makePlayers(4), { id: 'gone', droppedAfterRound: 0 }, { id: 'later', joinedRound: 2 }]
    const ids = paired(pairNextRound(players, [], seededRandom(1))).flatMap((p) => [p.player1, p.player2])
    expect(ids.sort()).toEqual(['p01', 'p02', 'p03', 'p04'])
  })
})

describe('when pairing is not possible', () => {
  it('needs at least two active players', () => {
    expect(pairNextRound(makePlayers(1), [])).toEqual({ ok: false, reason: 'not_enough_players' })
  })

  it('waits until every result of the current round is in', () => {
    const m = [match(1, 'p01', 'p02', '2-0'), match(1, 'p03', 'p04', null)]
    expect(pairNextRound(makePlayers(4), m)).toEqual({ ok: false, reason: 'round_not_finished' })
  })

  it('blocks more rounds than players minus one', () => {
    expect(pairNextRound(makePlayers(2), [match(1, 'p01', 'p02', '2-0')])).toEqual({ ok: false, reason: 'round_limit_reached' })
  })

  it('stops instead of pairing a rematch', () => {
    // Six players, three rounds: what's left to play is two separate triangles.
    const [a, b, c, d, e, f] = makePlayers(6).map((p) => p.id)
    const m = [
      ...[[a, d], [b, e], [c, f]].map(([x, y]) => match(1, x, y, '2-0')),
      ...[[a, e], [b, f], [c, d]].map(([x, y]) => match(2, x, y, '2-0')),
      ...[[a, f], [b, d], [c, e]].map(([x, y]) => match(3, x, y, '2-0')),
    ]
    expect(pairNextRound(makePlayers(6), m)).toEqual({ ok: false, reason: 'only_rematches_left' })
  })

  it('stops when drops leave an odd group that have all had byes', () => {
    const players: EventPlayer[] = [...makePlayers(3), { id: 'x', droppedAfterRound: 3 }, { id: 'y', droppedAfterRound: 3 }]
    const m = [
      bye(1, 'p01'), match(1, 'p02', 'x', '2-0'), match(1, 'p03', 'y', '2-0'),
      bye(2, 'p02'), match(2, 'p01', 'y', '2-0'), match(2, 'p03', 'x', '2-0'),
      bye(3, 'p03'), match(3, 'p01', 'x', '2-0'), match(3, 'p02', 'y', '2-0'),
    ]
    expect(pairNextRound(players, m)).toEqual({ ok: false, reason: 'everyone_had_a_bye' })
  })
})

describe('later rounds', () => {
  it('pairs equal points together and lists the top tables first', () => {
    const m = [match(1, 'p01', 'p02', '2-0'), match(1, 'p03', 'p04', '2-0')]
    expect(keys(paired(pairNextRound(makePlayers(4), m)))).toEqual(['p01 p03', 'p02 p04'])
    expect(paired(pairNextRound(makePlayers(4), m))[0]).toEqual({ table: 1, player1: 'p01', player2: 'p03' })
  })

  it('pairs an odd group down one step at a time, never first against last', () => {
    // After two rounds: three players on 6, four on 3, three on 0.
    const m = [
      ...[['p01', 'p08'], ['p02', 'p09'], ['p03', 'p04'], ['p05', 'p10'], ['p06', 'p07']].map(([x, y]) => match(1, x, y, '2-0')),
      ...[['p01', 'p05'], ['p02', 'p06'], ['p03', 'p07'], ['p04', 'p08'], ['p09', 'p10']].map(([x, y]) => match(2, x, y, '2-0')),
    ]
    const points = new Map(computeStandings(makePlayers(10), m).map((s) => [s.playerId, s.matchPoints]))
    expect([...points.values()].sort()).toEqual([0, 0, 0, 3, 3, 3, 3, 6, 6, 6])
    for (let seed = 0; seed < 50; seed++) {
      const gaps = paired(pairNextRound(makePlayers(10), m, seededRandom(seed))).map(
        (p) => points.get(p.player1)! - points.get(p.player2!)!,
      )
      expect(gaps.sort()).toEqual([0, 0, 0, 3, 3])
    }
  })

  it('gives the bye to the lowest-ranked player who has not had one', () => {
    const m = [match(1, 'p01', 'p02', '2-0'), match(1, 'p03', 'p04', '2-1'), bye(1, 'p05')]
    // p02 lost 0-2 and p04 lost 1-2, so p02 is last.
    expect(byeOf(paired(pairNextRound(makePlayers(5), m)))).toBe('p02')
    const next = [...m, bye(2, 'p02'), match(2, 'p01', 'p03', '2-0'), match(2, 'p05', 'p04', '2-0')]
    expect(byeOf(paired(pairNextRound(makePlayers(5), next)))).toBe('p04')
  })

  it('moves the bye up a place when that is the only way to avoid a rematch', () => {
    // If p03 (last) sat out, p01 and p02 would have to play again.
    const players: EventPlayer[] = [...makePlayers(3), { id: 'x', droppedAfterRound: 1 }]
    const m = [match(1, 'p01', 'p02', '2-1'), match(1, 'x', 'p03', '2-0')]
    expect(byeOf(paired(pairNextRound(players, m)))).toBe('p02')
  })

  it('never pairs a dropped player again', () => {
    const players = makePlayers(6).map((p) => (p.id === 'p01' ? { ...p, droppedAfterRound: 1 } : p))
    const m = [match(1, 'p01', 'p02', '2-0'), match(1, 'p03', 'p04', '2-0'), match(1, 'p05', 'p06', '2-0')]
    const pairings = paired(pairNextRound(players, m))
    expect(pairings.flatMap((p) => [p.player1, p.player2])).not.toContain('p01')
    expect(byeOf(pairings)).toBeDefined()
  })

  it('pairs a late entry from the round they join, among the players without points', () => {
    const players: EventPlayer[] = [...makePlayers(4), { id: 'p05', joinedRound: 2 }, { id: 'p06', joinedRound: 2 }]
    const m = [match(1, 'p01', 'p02', '2-0'), match(1, 'p03', 'p04', '2-0')]
    const pairings = paired(pairNextRound(players, m))
    expect(keys(pairings)).toContain('p01 p03')
    expect(pairings.flatMap((p) => [p.player1, p.player2])).toEqual(expect.arrayContaining(['p05', 'p06']))
  })
})

describe('against every possible arrangement', () => {
  /** Tries every pairing by brute force: [steps between point groups, squared steps] of the best one. */
  function bestByBruteForce(ids: string[], group: Map<string, number>, played: Set<string>): [number, number] | null {
    if (ids.length === 0) return [0, 0]
    const [first, ...rest] = ids
    let best: [number, number] | null = null
    for (const other of rest) {
      if (played.has(pairKey(first, other))) continue
      const sub = bestByBruteForce(rest.filter((id) => id !== other), group, played)
      if (!sub) continue
      const gap = Math.abs(group.get(first)! - group.get(other)!)
      const total: [number, number] = [sub[0] + gap, sub[1] + gap * gap]
      if (!best || total[0] < best[0] || (total[0] === best[0] && total[1] < best[1])) best = total
    }
    return best
  }

  it('always finds the best legal pairing, with drops and late entries mixed in', () => {
    let rounds = 0
    let stops = 0
    for (let seed = 1; seed <= 250; seed++) {
      const random = seededRandom(seed)
      let players: EventPlayer[] = makePlayers(2 + Math.floor(random() * 8))
      let matches: Match[] = []
      for (let round = 1; round <= 9; round++) {
        if (round > 1 && random() < 0.2) players = [...players, { id: `late${round}`, joinedRound: round }]
        if (round > 1 && random() < 0.25) {
          const i = Math.floor(random() * players.length)
          players = players.map((p, j) => (j === i && p.droppedAfterRound == null ? { ...p, droppedAfterRound: round - 1 } : p))
        }
        const active = players.filter((p) => p.droppedAfterRound == null).map((p) => p.id)
        const table = computeStandings(players, matches)
        const played = new Set(matches.filter((m) => m.player2).map((m) => pairKey(m.player1, m.player2!)))
        const hadBye = new Set(matches.filter((m) => !m.player2).map((m) => m.player1))
        const solve = (ids: string[]) => {
          const levels = [...new Set(table.filter((s) => ids.includes(s.playerId)).map((s) => s.matchPoints))].sort((a, b) => b - a)
          const group = new Map(table.map((s) => [s.playerId, levels.indexOf(s.matchPoints)]))
          return { group, best: bestByBruteForce(ids, group, played) }
        }

        const outcome = pairNextRound(players, matches, random)
        if (!outcome.ok) {
          if (outcome.reason === 'only_rematches_left') {
            stops++
            const pools = active.length % 2 ? active.filter((id) => !hadBye.has(id)).map((b) => active.filter((id) => id !== b)) : [active]
            for (const pool of pools) expect(solve(pool).best).toBeNull()
          } else if (outcome.reason === 'not_enough_players') expect(active.length).toBeLessThan(2)
          else if (outcome.reason === 'round_limit_reached') expect(round).toBeGreaterThan(players.length - 1)
          else {
            expect(outcome.reason).toBe('everyone_had_a_bye')
            expect(active.every((id) => hadBye.has(id))).toBe(true)
          }
          break
        }
        rounds++
        const seated = outcome.pairings.flatMap((p) => (p.player2 ? [p.player1, p.player2] : [p.player1]))
        expect([...seated].sort()).toEqual([...active].sort())
        const sitting = byeOf(outcome.pairings)
        expect(sitting !== undefined).toBe(active.length % 2 === 1)
        if (sitting) {
          expect(hadBye.has(sitting)).toBe(false)
          const rank = new Map(table.map((s) => [s.playerId, s.rank]))
          for (const lower of active)
            if (rank.get(lower)! > rank.get(sitting)! && !hadBye.has(lower))
              expect(solve(active.filter((id) => id !== lower)).best).toBeNull()
        }
        const { group, best } = solve(active.filter((id) => id !== sitting))
        let steps = 0
        let squares = 0
        for (const p of outcome.pairings) {
          if (!p.player2) continue
          expect(played.has(pairKey(p.player1, p.player2))).toBe(false)
          const gap = Math.abs(group.get(p.player1)! - group.get(p.player2)!)
          steps += gap
          squares += gap * gap
        }
        expect([steps, squares]).toEqual(best)
        matches = [...matches, ...playRound(round, outcome.pairings, random)]
      }
    }
    expect(rounds).toBeGreaterThan(500)
    expect(stops).toBeGreaterThan(5)
  })

  it('always manages the default 3 rounds from 4 players up', () => {
    for (let count = 4; count <= 12; count++)
      for (let seed = 0; seed < 60; seed++) {
        const random = seededRandom(seed * 100 + count)
        let matches: Match[] = []
        for (let round = 1; round <= 3; round++)
          matches = [...matches, ...playRound(round, paired(pairNextRound(makePlayers(count), matches, random)), random)]
      }
  })

  it('handles a big event quickly', () => {
    const random = seededRandom(5)
    const players = makePlayers(65)
    let matches: Match[] = []
    const started = performance.now()
    for (let round = 1; round <= 8; round++)
      matches = [...matches, ...playRound(round, paired(pairNextRound(players, matches, random)), random)]
    expect(performance.now() - started).toBeLessThan(3000)
    const met = matches.filter((m) => m.player2).map((m) => pairKey(m.player1, m.player2!))
    expect(new Set(met).size).toBe(met.length)
  })
})
