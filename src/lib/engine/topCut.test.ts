import { describe, expect, it } from 'vitest'
import { computeStandings, nextTopCutRound, startTopCut, type Match, type Pairing, type Standing } from './index'
import { makePlayers, match } from './testHelpers'

/** Standings with p01 first, p02 second, and so on. */
const ranked = (count: number, dropped: string[] = []): Standing[] =>
  makePlayers(count).map((p, i) => ({
    ...computeStandings([p], [])[0],
    rank: i + 1,
    dropped: dropped.includes(p.id),
  }))
const pairs = (pairings: Pairing[]) => pairings.map((p) => `${p.player1} ${p.player2}`)
const play = (round: number, pairings: Pairing[], scores: string[]): Match[] =>
  pairings.map((p, i) => ({ ...match(round, p.player1, p.player2!, scores[i]), table: p.table }))

function started(standings: Standing[], size: 4 | 8): Pairing[] {
  const cut = startTopCut(standings, size)
  if (!cut.ok) throw new Error(cut.reason)
  return cut.pairings
}

describe('startTopCut', () => {
  it('seeds 1 v 8, 4 v 5, 2 v 7, 3 v 6, so seeds 1 and 2 can only meet in the final', () => {
    expect(pairs(started(ranked(10), 8))).toEqual(['p01 p08', 'p04 p05', 'p02 p07', 'p03 p06'])
  })

  it('seeds a top 4 as 1 v 4 and 2 v 3', () => {
    expect(pairs(started(ranked(6), 4))).toEqual(['p01 p04', 'p02 p03'])
  })

  it('skips dropped players and moves the next one up', () => {
    expect(pairs(started(ranked(6, ['p02']), 4))).toEqual(['p01 p05', 'p03 p04'])
  })

  it('refuses when too few players are left', () => {
    expect(startTopCut(ranked(8, ['p03']), 8)).toEqual({ ok: false, reason: 'not_enough_players' })
  })
})

describe('nextTopCutRound', () => {
  const quarters = play(4, started(ranked(8), 8), ['2-0', '1-2', '2-1', '0-2'])

  it('sends winners through the bracket to a champion', () => {
    const semis = nextTopCutRound(quarters)
    if (semis.status !== 'next_round') throw new Error(semis.status)
    expect(pairs(semis.pairings)).toEqual(['p01 p05', 'p02 p06'])
    const semiMatches = play(5, semis.pairings, ['0-2', '2-1'])
    const final = nextTopCutRound([...quarters, ...semiMatches])
    if (final.status !== 'next_round') throw new Error(final.status)
    expect(pairs(final.pairings)).toEqual(['p05 p02'])
    const finalMatch = play(6, final.pairings, ['1-2'])
    expect(nextTopCutRound([...quarters, ...semiMatches, ...finalMatch])).toEqual({ status: 'finished', champion: 'p02' })
  })

  it('follows table numbers, whatever order the matches are loaded in', () => {
    const semis = nextTopCutRound([...quarters].reverse())
    expect(semis.status === 'next_round' && pairs(semis.pairings)).toEqual(['p01 p05', 'p02 p06'])
  })

  it('waits for every result', () => {
    expect(nextTopCutRound([...quarters.slice(1), { ...quarters[0], result: null }])).toEqual({ status: 'round_not_finished' })
  })

  it('refuses a drawn match', () => {
    expect(() => nextTopCutRound(play(4, started(ranked(4), 4), ['1-1', '2-0']))).toThrow(/draw/)
  })
})
