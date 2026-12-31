import { useState } from 'react'
import type { MatchResult } from '../../lib/engine'
import { editNotice, latestRound, possibleScores, type EventMatch, type EventRound } from '../../lib/eventProgress'
import { strings } from '../../strings'
import { card, plainButton, primaryButton } from '../styles'
import type { EventView } from './eventView'

const t = strings.event

/** One pairing, with its score and the buttons this person is allowed to use. */
export default function MatchCard({ view, round, match }: { view: EventView; round: EventRound; match: EventMatch }) {
  const { api, event, userId, isOrganizer, busy, save, nameOf } = view
  const [picking, setPicking] = useState(false)
  const name1 = nameOf(match.player1)

  if (match.player2 === null) {
    return (
      <li className={card}>
        <p className="break-words text-lg font-bold">{name1}</p>
        <p className="text-slate-400">{t.bye}</p>
      </li>
    )
  }

  const name2 = nameOf(match.player2)
  const { score, confirmed } = match
  const reported = score !== null && !confirmed
  const isMine = event.players.some((p) => p.userId === userId && (p.id === match.player1 || p.id === match.player2))
  const canReport = !isOrganizer && isMine && event.selfReporting && event.status === 'running' && !confirmed
  const isLatest = round.id === latestRound(event)?.id
  const notice = isOrganizer ? editNotice(event, round) : 'none'

  async function choose(result: MatchResult | null) {
    const saved = await save(() => (isOrganizer ? api.setResult(match.id, result) : api.reportResult(match.id, result!)))
    if (saved) setPicking(false)
  }

  return (
    <li className={`${card} flex flex-col gap-3`}>
      {event.tableNumbers && match.table !== null && <p className="text-sm font-semibold text-indigo-300">{t.table(match.table)}</p>}
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-lg">
        <p className="min-w-0 break-words font-bold">{name1}</p>
        <p className={score ? `text-2xl font-bold tabular-nums ${reported ? 'text-amber-300' : ''}` : 'text-slate-500'}>
          {score ? t.score(score.player1Games, score.player2Games) : t.versus}
        </p>
        <p className="min-w-0 break-words text-right font-bold">{name2}</p>
      </div>
      {reported && <p className="text-amber-300">{isOrganizer ? t.reportedOrganizer : t.reportedWaiting}</p>}
      {!score && !isOrganizer && !canReport && <p className="text-slate-400">{t.noResultYet}</p>}

      {picking ? (
        <div role="group" aria-label={t.pickScore(name1, name2)} className="flex flex-col gap-2">
          {notice === 'next_round_paired' && <p className="text-slate-300">{t.editPairedNotice}</p>}
          {notice === 'next_round_has_results' && (
            <p role="alert" className="rounded-xl bg-amber-950 p-3 text-amber-200">
              {t.editLateWarning}
            </p>
          )}
          <ScoreButtons view={view} round={round} name1={name1} name2={name2} chosen={score} onChoose={choose} />
          <div className="flex gap-2">
            <button type="button" className={`${plainButton} flex-1`} disabled={busy} onClick={() => setPicking(false)}>
              {t.cancel}
            </button>
            {isOrganizer && score && isLatest && event.status === 'running' && (
              <button type="button" className={`${plainButton} flex-1`} disabled={busy} onClick={() => choose(null)}>
                {t.clearResult}
              </button>
            )}
          </div>
        </div>
      ) : (
        (isOrganizer || canReport) && (
          <div className="flex gap-2">
            {isOrganizer && reported && (
              <button
                type="button"
                aria-label={t.confirmFor(name1, name2)}
                className={`${primaryButton} flex-1`}
                disabled={busy}
                onClick={() => save(() => api.confirmReports([match]))}
              >
                {t.confirm}
              </button>
            )}
            <button
              type="button"
              aria-label={score ? t.changeResultFor(name1, name2) : isOrganizer ? t.enterResultFor(name1, name2) : undefined}
              className={`${score ? plainButton : primaryButton} flex-1`}
              disabled={busy}
              onClick={() => setPicking(true)}
            >
              {score ? t.changeResult : isOrganizer ? t.enterResult : t.reportResult}
            </button>
          </div>
        )
      )}
    </li>
  )
}

function ScoreButtons({
  view,
  round,
  name1,
  name2,
  chosen,
  onChoose,
}: {
  view: EventView
  round: EventRound
  name1: string
  name2: string
  chosen: MatchResult | null
  onChoose: (result: MatchResult) => void
}) {
  const scores = possibleScores(view.event.bestOf, round.phase)
  return (
    <div className={`grid gap-2 ${scores.length % 3 === 0 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {scores.map((s) => {
        const { player1Games: a, player2Games: b } = s
        const current = chosen?.player1Games === a && chosen.player2Games === b
        return (
          <button
            key={`${a}-${b}`}
            type="button"
            aria-pressed={current}
            disabled={view.busy}
            onClick={() => onChoose(s)}
            className={`flex min-h-16 min-w-0 flex-col items-center justify-center rounded-2xl px-1 disabled:opacity-60 ${
              current ? 'bg-indigo-600 active:bg-indigo-700' : 'bg-slate-700 active:bg-slate-600'
            }`}
          >
            <span className="text-xl font-bold tabular-nums">{t.score(a, b)}</span>{' '}
            <span className="max-w-full truncate text-sm text-slate-300">
              {a === b ? t.draw : t.winsWith(a > b ? name1 : name2)}
            </span>
          </button>
        )
      })}
    </div>
  )
}
