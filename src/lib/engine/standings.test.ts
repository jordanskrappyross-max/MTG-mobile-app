import { describe, expect, it } from 'vitest'
import { computeStandings, type EventPlayer, type Match } from './index'
import { bye, match } from './testHelpers'

const players = (...ids: string[]): EventPlayer[] => ids.map((id) => ({ id }))
const row = (all: EventPlayer[], matches: Match[], id: string) =>
  computeStandings(all, matches).find((s) => s.playerId === id)!

describe('match points and record', () => {
  it('gives 3 for a win, 1 for a draw and 0 for a loss', () => {
    const all = players('a', 'b', 'c', 'd')
    const matches = [match(1, 'a', 'b', '2-1'), match(1, 'c', 'd', '1-1')]
    expect(row(all, matches, 'a')).toMatchObject({ matchPoints: 3, wins: 1, losses: 0, draws: 0 })
    expect(row(all, matches, 'b')).toMatchObject({ matchPoints: 0, wins: 0, losses: 1, draws: 0 })
    expect(row(all, matches, 'c')).toMatchObject({ matchPoints: 1, wins: 0, losses: 0, draws: 1 })
  })

  it('ignores matches with no result yet', () => {
    const all = players('a', 'b')
    expect(row(all, [match(1, 'a', 'b', null)], 'a')).toMatchObject({ matchPoints: 0, matchesPlayed: 0 })
  })

  it('lists everyone, all tied, before any match is played', () => {
    const table = computeStandings(players('b', 'a'), [])
    expect(table.map((s) => s.rank)).toEqual([1, 1])
    expect(table[0].opponentMatchWinPct).toBe(0.33)
  })

  it('changes when an old result is edited', () => {
    const all = players('a', 'b')
    expect(computeStandings(all, [match(1, 'a', 'b', '2-0')])[0].playerId).toBe('a')
    expect(computeStandings(all, [match(1, 'a', 'b', '0-2')])[0].playerId).toBe('b')
  })

  it('rejects matches naming someone who is not in the event', () => {
    expect(() => computeStandings(players('a'), [match(1, 'a', 'x', '2-0')])).toThrow(/x/)
  })
})

describe('percentages', () => {
  // a: 2-0 b, 2-1 c   b: 0-2 a, 2-1 d   c: 2-0 d, 1-2 a   d: 0-2 c, 1-2 b
  const all = players('a', 'b', 'c', 'd')
  const matches = [
    match(1, 'a', 'b', '2-0'),
    match(1, 'c', 'd', '2-0'),
    match(2, 'a', 'c', '2-1'),
    match(2, 'b', 'd', '2-1'),
  ]

  it('works out all three tiebreakers by hand-checked numbers', () => {
    const a = row(all, matches, 'a')
    expect(a.opponentMatchWinPct).toBeCloseTo(0.5) // b 50%, c 50%
    expect(a.gameWinPct).toBeCloseTo(4 / 5)
    expect(a.opponentGameWinPct).toBeCloseTo((2 / 5 + 3 / 5) / 2)
    const c = row(all, matches, 'c')
    expect(c.opponentMatchWinPct).toBeCloseTo((1 + 0.33) / 2) // d is 0-2, raised to 33%
    expect(c.gameWinPct).toBeCloseTo(3 / 5)
    expect(c.opponentGameWinPct).toBeCloseTo((4 / 5 + 0.33) / 2) // d won 1 of 5 games
  })

  it('never shows a game-win percentage under 33%', () => {
    expect(row(all, matches, 'd').gameWinPct).toBe(0.33)
  })

  it('breaks the b/c tie on game wins, after equal opponents match-win', () => {
    expect(row(all, matches, 'b').opponentMatchWinPct).toBe(row(all, matches, 'c').opponentMatchWinPct)
    expect(computeStandings(all, matches).map((s) => s.playerId)).toEqual(['a', 'c', 'b', 'd'])
    expect(computeStandings(all, matches).map((s) => s.rank)).toEqual([1, 2, 3, 4])
  })

  it('counts a drawn game as a third of a win', () => {
    const drawn: Match = { ...match(1, 'a', 'b', '2-0'), result: { player1Games: 2, player2Games: 0, drawnGames: 1 } }
    expect(row(players('a', 'b'), [drawn], 'a').gameWinPct).toBeCloseTo(7 / 9)
  })

  it('treats an unplayed 0-0 draw as a match draw with no games', () => {
    const a = row(players('a', 'b'), [match(1, 'a', 'b', '0-0')], 'a')
    expect(a).toMatchObject({ matchPoints: 1, gameWinPct: 0.33 })
  })

  it('puts opponents match-win ahead of game-win', () => {
    // a and c both 1-1. a has far better games; c met the stronger opponents.
    const all = players('a', 'c', 'w', 'x', 'y', 'z')
    const m = [
      match(1, 'a', 'x', '2-0'),
      match(1, 'c', 'w', '1-2'),
      match(1, 'y', 'z', '2-0'),
      match(2, 'a', 'y', '1-2'),
      match(2, 'c', 'z', '2-1'),
      match(2, 'w', 'x', '2-0'),
      match(3, 'y', 'x', '0-2'),
      match(3, 'z', 'w', '0-2'),
    ]
    const a = row(all, m, 'a')
    const c = row(all, m, 'c')
    expect(a.gameWinPct).toBeGreaterThan(c.gameWinPct)
    expect(c.opponentMatchWinPct).toBeGreaterThan(a.opponentMatchWinPct)
    expect(c.rank).toBeLessThan(a.rank)
  })

  it('gives complete ties the same rank and a stable order', () => {
    const all = players('d', 'b', 'c', 'a')
    const m = [match(1, 'a', 'b', '2-0'), match(1, 'c', 'd', '2-0')]
    const table = computeStandings(all, m)
    expect(table.map((s) => s.rank)).toEqual([1, 1, 3, 3])
    expect(computeStandings([...all].reverse(), m)).toEqual(table)
  })
})

describe('byes', () => {
  const all = players('a', 'b', 'c')
  const matches = [bye(1, 'a'), match(1, 'b', 'c', '2-0'), match(2, 'a', 'b', '0-2'), bye(2, 'c')]

  it('counts as a 2-0 win for the player who gets it', () => {
    expect(row(all, matches, 'a')).toMatchObject({ matchPoints: 3, wins: 1, losses: 1, byes: 1, gameWinPct: 0.5 })
  })

  it('leaves the bye out of the opponents percentages', () => {
    // a is 1-1 with the bye but 0-1 without it, so b sees 33%, not 50%.
    const b = row(all, matches, 'b')
    expect(b.opponentMatchWinPct).toBeCloseTo(0.33)
    expect(b.opponentGameWinPct).toBeCloseTo(0.33)
  })

  it('does not count the bye round as an opponent for its owner', () => {
    expect(row(all, matches, 'a').opponentMatchWinPct).toBeCloseTo(1) // just b, who is 2-0
  })
})

describe('late entries', () => {
  const all: EventPlayer[] = [...players('a', 'b', 'c'), { id: 'late', joinedRound: 3 }]
  const twoRounds = [match(1, 'a', 'b', '2-0'), bye(1, 'c'), match(2, 'a', 'c', '2-0'), bye(2, 'b')]

  it('gives an automatic 0-2 loss for each completed round that was missed', () => {
    expect(row(all, twoRounds, 'late')).toMatchObject({ matchPoints: 0, losses: 2, matchesPlayed: 2, autoLosses: 2 })
  })

  it('waits until a round is complete before giving the loss', () => {
    const running = [...twoRounds.slice(0, 2), match(2, 'a', 'c', null), bye(2, 'b')]
    expect(row(all, running, 'late').losses).toBe(1)
  })

  it('counts those losses in the opponents tiebreakers', () => {
    const m = [...twoRounds, match(3, 'late', 'b', '2-0'), match(3, 'a', 'c', '2-0')]
    const late = row(all, m, 'late')
    expect(late).toMatchObject({ matchPoints: 3, wins: 1, losses: 2 })
    expect(late.gameWinPct).toBeCloseTo(2 / 6)
    // b met a (3-0) and late (1-2)
    expect(row(all, m, 'b').opponentMatchWinPct).toBeCloseTo((1 + 1 / 3) / 2)
  })
})

describe('drops', () => {
  it('keeps a dropped player in the table and in tiebreakers, using only the rounds they played', () => {
    const all: EventPlayer[] = [{ id: 'a', droppedAfterRound: 1 }, ...players('b', 'c', 'd')]
    const m = [match(1, 'a', 'b', '2-0'), match(1, 'c', 'd', '2-0'), match(2, 'c', 'b', '2-0'), bye(2, 'd')]
    expect(row(all, m, 'a')).toMatchObject({ matchPoints: 3, matchesPlayed: 1, dropped: true })
    expect(row(all, m, 'b').opponentMatchWinPct).toBeCloseTo(1) // a stays 1-0, c is 2-0
    expect(row(all, m, 'b').dropped).toBe(false)
  })
})
