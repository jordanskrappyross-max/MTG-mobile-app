import { finishedRounds } from './results'
import type { EventPlayer, Match, PlayerId } from './types'

/** The official floor for every percentage: 0.33 exactly, not one third. */
const MIN_PCT = 0.33

export interface Standing {
  playerId: PlayerId
  /** Players tied on points and on every tiebreaker share a rank. */
  rank: number
  matchPoints: number
  /** Includes byes (as wins) and late-entry losses. */
  wins: number
  losses: number
  draws: number
  matchesPlayed: number
  byes: number
  /** Automatic 0-2 losses for rounds missed before a late entry. */
  autoLosses: number
  opponentMatchWinPct: number
  gameWinPct: number
  opponentGameWinPct: number
  dropped: boolean
}

interface Tally {
  wins: number
  losses: number
  draws: number
  gamesWon: number
  gamesLost: number
  gamesDrawn: number
  byes: number
  autoLosses: number
  opponents: PlayerId[]
}

function addMatch(tally: Tally, won: number, lost: number, drawn: number) {
  if (won > lost) tally.wins++
  else if (won < lost) tally.losses++
  else tally.draws++
  tally.gamesWon += won
  tally.gamesLost += lost
  tally.gamesDrawn += drawn
}

/** Points earned out of points possible, at 3 for a win and 1 for a draw. */
function winPct(wins: number, losses: number, draws: number): number {
  const played = wins + losses + draws
  return played === 0 ? MIN_PCT : Math.max(MIN_PCT, (3 * wins + draws) / (3 * played))
}

const average = (values: number[]) =>
  values.length === 0 ? MIN_PCT : values.reduce((sum, v) => sum + v, 0) / values.length

/** Stops tiny decimal rounding errors from breaking a true tie. */
const rounded = (value: number) => Math.round(value * 1e9)

/**
 * Works out the Swiss standings from scratch, best player first. Pass Swiss
 * matches only: top-cut matches don't affect standings.
 */
export function computeStandings(players: EventPlayer[], matches: Match[]): Standing[] {
  const tallies = new Map<PlayerId, Tally>()
  for (const { id } of players) {
    if (tallies.has(id)) throw new Error(`Player ${id} is listed twice`)
    tallies.set(id, {
      wins: 0, losses: 0, draws: 0, gamesWon: 0, gamesLost: 0, gamesDrawn: 0, byes: 0, autoLosses: 0, opponents: [],
    })
  }
  const tallyOf = (id: PlayerId): Tally => {
    const tally = tallies.get(id)
    if (!tally) throw new Error(`Player ${id} is in a match but not in the event`)
    return tally
  }

  for (const { player1, player2, result } of matches) {
    const first = tallyOf(player1)
    if (player2 === null) {
      addMatch(first, 2, 0, 0)
      first.byes++
      continue
    }
    const second = tallyOf(player2)
    if (!result) continue
    const drawn = result.drawnGames ?? 0
    addMatch(first, result.player1Games, result.player2Games, drawn)
    addMatch(second, result.player2Games, result.player1Games, drawn)
    first.opponents.push(player2)
    second.opponents.push(player1)
  }

  const finished = finishedRounds(matches)
  for (const player of players) {
    const tally = tallyOf(player.id)
    for (const round of finished) {
      if (round >= (player.joinedRound ?? 1)) continue
      addMatch(tally, 0, 2, 0)
      tally.autoLosses++
    }
  }

  // How a player counts in their opponents' tiebreakers: their byes are left out.
  const asOpponent = new Map(
    [...tallies].map(([id, t]) => [
      id,
      {
        match: winPct(t.wins - t.byes, t.losses, t.draws),
        game: winPct(t.gamesWon - 2 * t.byes, t.gamesLost, t.gamesDrawn),
      },
    ]),
  )

  const table = players.map((player): Standing => {
    const t = tallyOf(player.id)
    return {
      playerId: player.id,
      rank: 0,
      matchPoints: 3 * t.wins + t.draws,
      wins: t.wins,
      losses: t.losses,
      draws: t.draws,
      matchesPlayed: t.wins + t.losses + t.draws,
      byes: t.byes,
      autoLosses: t.autoLosses,
      opponentMatchWinPct: average(t.opponents.map((id) => asOpponent.get(id)!.match)),
      gameWinPct: winPct(t.gamesWon, t.gamesLost, t.gamesDrawn),
      opponentGameWinPct: average(t.opponents.map((id) => asOpponent.get(id)!.game)),
      dropped: player.droppedAfterRound != null,
    }
  })

  // Complete ties are ordered by id. Real ids are random, so this is a fair draw
  // that comes out the same on every phone.
  table.sort((a, b) => compareStandings(a, b) || (a.playerId < b.playerId ? -1 : 1))
  table.forEach((row, i) => {
    row.rank = i > 0 && compareStandings(table[i - 1], row) === 0 ? table[i - 1].rank : i + 1
  })
  return table
}

/** Negative when `a` ranks above `b`, 0 when they're tied on everything. */
function compareStandings(a: Standing, b: Standing): number {
  return (
    b.matchPoints - a.matchPoints ||
    rounded(b.opponentMatchWinPct) - rounded(a.opponentMatchWinPct) ||
    rounded(b.gameWinPct) - rounded(a.gameWinPct) ||
    rounded(b.opponentGameWinPct) - rounded(a.opponentGameWinPct)
  )
}
