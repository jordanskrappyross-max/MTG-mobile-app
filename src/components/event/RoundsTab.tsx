import { useEffect, useMemo, useRef, useState } from 'react'
import {
  canUndoPairings,
  inTopCut,
  latestRound,
  nextStep,
  reportedMatches,
  type EventRound,
  type NewRound,
} from '../../lib/eventProgress'
import { strings } from '../../strings'
import { card, plainButton, primaryButton } from '../styles'
import ConfirmButton from './ConfirmButton'
import { roundTitle, type EventView } from './eventView'
import MatchCard from './MatchCard'

const t = strings.event

/** The pairings, one round at a time, and the button that moves the event along. */
export default function RoundsTab({ view, onShowStandings }: { view: EventView; onShowStandings: () => void }) {
  const { event } = view
  const latest = latestRound(event)
  // Null follows the latest round, so a new round shows up by itself.
  const [chosen, setChosen] = useState<number | null>(null)
  const index = Math.min(chosen ?? Infinity, event.rounds.length - 1)
  const round = event.rounds[index]

  const top = useRef<HTMLDivElement>(null)
  const shownRound = useRef(latest?.id)
  useEffect(() => {
    if (shownRound.current === latest?.id) return
    shownRound.current = latest?.id
    top.current?.scrollIntoView?.({ block: 'center' })
  }, [latest?.id])

  if (!round) {
    return (
      <div className="flex flex-col gap-5">
        <NextStepCard view={view} onShowStandings={onShowStandings} />
        {event.draftSeating && <DraftSeats view={view} />}
      </div>
    )
  }

  const arrow = 'min-h-12 min-w-12 shrink-0 rounded-xl bg-slate-700 text-xl active:bg-slate-600 disabled:invisible'
  const show = (i: number) => setChosen(i === event.rounds.length - 1 ? null : i)
  return (
    <div className="flex flex-col gap-4">
      <div ref={top} className="flex items-center justify-between gap-2">
        <button type="button" aria-label={t.previousRound} disabled={index === 0} onClick={() => show(index - 1)} className={arrow}>
          ◀
        </button>
        <h2 className="text-xl font-bold">{roundTitle(event, round)}</h2>
        <button
          type="button"
          aria-label={t.nextRound}
          disabled={index === event.rounds.length - 1}
          onClick={() => show(index + 1)}
          className={arrow}
        >
          ▶
        </button>
      </div>
      <Matches key={round.id} view={view} round={round} />
      {round.id === latest?.id && event.status === 'running' && <NextStepCard view={view} onShowStandings={onShowStandings} />}
    </div>
  )
}

function Matches({ view, round }: { view: EventView; round: EventRound }) {
  const { api, event, isOrganizer, busy, save } = view
  const reported = reportedMatches(round)
  return (
    <>
      {isOrganizer && reported.length > 1 && (
        <button type="button" className={primaryButton} disabled={busy} onClick={() => save(() => api.confirmReports(reported))}>
          {t.confirmAll(reported.length)}
        </button>
      )}
      <ul aria-label={roundTitle(event, round)} className="flex flex-col gap-3">
        {round.matches.map((m) => (
          <MatchCard key={m.id} view={view} round={round} match={m} />
        ))}
      </ul>
      {isOrganizer && canUndoPairings(event, round) && (
        <ConfirmButton
          label={t.undo}
          question={t.undoQuestion}
          confirmLabel={t.undoConfirm}
          busy={busy}
          onConfirm={() => save(() => api.undoRound(round.id))}
        />
      )}
    </>
  )
}

function NextStepCard({ view, onShowStandings }: { view: EventView; onShowStandings: () => void }) {
  const { api, event, isOrganizer, busy, save } = view
  // Worked out once per version of the event, so pressing the button again after
  // a bad connection sends the very same pairings.
  const step = useMemo(() => nextStep(event), [event])
  const latest = latestRound(event)

  if (step.kind === 'results') {
    const left = latest!.matches.filter((m) => m.player2 !== null && !m.confirmed).length
    return <p className="text-center text-slate-400">{t.resultsLeft(left)}</p>
  }

  const standings = latest && (
    <button type="button" className={plainButton} onClick={onShowStandings}>
      {t.showStandings}
    </button>
  )
  if (!isOrganizer) {
    return (
      <section className={`${card} flex flex-col gap-3`}>
        <p>{step.kind === 'done' ? t.allRoundsDone : latest ? t.waitingForOrganizer : t.waitingForFirstRound}</p>
        {standings}
      </section>
    )
  }

  const saveButton = (round: NewRound) => (
    <button type="button" className={`${primaryButton} min-h-16`} disabled={busy} onClick={() => save(() => api.saveRound(event.id, round))}>
      {round.phase === 'swiss'
        ? t.pairRound(round.number)
        : inTopCut(event)
          ? t.pairTopCut(round.matches.length)
          : t.startTopCut(event.topCutSize)}
    </button>
  )
  const topCutLeft = step.kind === 'blocked' ? step.topCut : null
  const finished = step.kind === 'done' || (step.kind === 'blocked' && !topCutLeft)
  return (
    <section className={`${card} flex flex-col gap-3`}>
      {step.kind === 'round' && latest && <p>{t.roundDone}</p>}
      {step.kind === 'blocked' && <p className="text-amber-300">{t.blocked[step.reason]}</p>}
      {step.kind === 'done' && <p>{t.allRoundsDone}</p>}
      {step.kind === 'round' && saveButton(step.round)}
      {topCutLeft && saveButton(topCutLeft)}
      {standings}
      {latest && (finished || !inTopCut(event)) && (
        <ConfirmButton
          label={step.kind === 'done' ? t.end : t.endEarly}
          question={t.endQuestion}
          confirmLabel={t.endConfirm}
          main={finished}
          busy={busy}
          onConfirm={() => save(() => api.finishEvent(event.id))}
        />
      )}
    </section>
  )
}

function DraftSeats({ view }: { view: EventView }) {
  const seats = view.event.players
    .filter((p) => p.draftSeat !== null)
    .sort((a, b) => a.draftSeat! - b.draftSeat!)
  return (
    <section aria-labelledby="seats" className={card}>
      <h2 id="seats" className="text-lg font-bold">
        {t.seatsHeading}
      </h2>
      <p className="text-sm text-slate-400">{t.seatsHint}</p>
      <ol className="mt-2 divide-y divide-slate-700/60">
        {seats.map((p) => (
          <li key={p.id} className="flex gap-3 py-2 text-lg">
            <span className="w-6 shrink-0 text-right text-slate-500">{p.draftSeat}</span>
            <span className="min-w-0 break-words">{p.name}</span>
          </li>
        ))}
      </ol>
    </section>
  )
}
