export type PlayerId = string

/** Someone in an event. Field names mirror the `event_players` table. */
export interface EventPlayer {
  id: PlayerId
  /** First round they can be paired in. Above 1 means a late entry. Default 1. */
  joinedRound?: number
  /** Last round they played before dropping (0 = never started). Empty means still in. */
  droppedAfterRound?: number | null
}

export interface MatchResult {
  player1Games: number
  player2Games: number
  /** Individual games that ended in a draw. Rare, so it defaults to 0. */
  drawnGames?: number
}

export interface Pairing {
  /**
   * 1 is the top table; null for a bye. In the top cut this is also the bracket
   * position, so always save it, even when table numbers are hidden on screen.
   */
  table: number | null
  player1: PlayerId
  /** Null means player1 has a bye. */
  player2: PlayerId | null
}

export interface Match extends Pairing {
  round: number
  /** Null until a result is entered. Ignored for byes, which always count as a 2-0 win. */
  result: MatchResult | null
}
