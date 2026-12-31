import { inTopCut, isRoundDone, standingsOf } from '../../lib/eventProgress'
import { strings } from '../../strings'
import { card } from '../styles'
import type { EventView } from './eventView'

const t = strings.event

/** Worked out from the match results every time, so an edited result fixes everything. */
export default function StandingsTab({ view }: { view: EventView }) {
  const { event, nameOf } = view
  const lastSwiss = event.rounds.filter((r) => r.phase === 'swiss').at(-1)
  if (!lastSwiss) return <p className="text-slate-400">{t.standingsEmpty}</p>

  return (
    <div className="flex flex-col gap-4">
      <p className="text-slate-300">
        {inTopCut(event) ? t.standingsSwiss : isRoundDone(lastSwiss) ? t.standingsAfter(lastSwiss.number) : t.standingsRunning}
      </p>
      <div className={card}>
        <table className="w-full table-fixed text-left">
          <thead className="text-sm text-slate-400">
            <tr>
              <th scope="col" className="w-9 pb-2 font-normal">
                <span aria-hidden="true">#</span>
                <span className="sr-only">{t.rank}</span>
              </th>
              <th scope="col" className="pb-2 font-normal">
                {t.player}
              </th>
              <th scope="col" className="w-14 pb-2 text-right font-normal">
                {t.points}
              </th>
              <th scope="col" className="w-18 pb-2 text-right font-normal">
                {t.record}
              </th>
            </tr>
          </thead>
          {standingsOf(event).map((s) => (
            <tbody key={s.playerId} className="border-t border-slate-700/60">
              <tr className="align-top text-lg">
                <td className="pt-2 text-slate-400 tabular-nums">{s.rank}</td>
                <th scope="row" className="pt-2 font-semibold break-words">
                  {nameOf(s.playerId)}
                  {s.dropped && <span className="ml-2 text-sm font-normal text-slate-400">{t.dropped}</span>}
                </th>
                <td className="pt-2 text-right font-bold tabular-nums">{s.matchPoints}</td>
                <td className="pt-2 text-right tabular-nums">{t.recordValue(s.wins, s.losses, s.draws)}</td>
              </tr>
              <tr>
                <td />
                <td colSpan={3} className="pb-2 text-xs text-slate-400 tabular-nums">
                  {t.tiebreakers(s.opponentMatchWinPct, s.gameWinPct, s.opponentGameWinPct)}
                </td>
              </tr>
            </tbody>
          ))}
        </table>
      </div>
      <p className="text-sm text-slate-400">{t.recordHint}</p>
    </div>
  )
}
