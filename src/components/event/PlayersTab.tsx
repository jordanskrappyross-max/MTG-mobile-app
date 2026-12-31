import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MAX_PLAYERS, byUsage, type KnownPlayer } from '../../lib/eventDraft'
import { canAddPlayers, canChangeDrops, canUndrop, latestRound, type EventEntrant } from '../../lib/eventProgress'
import { strings } from '../../strings'
import AddPlayer from '../AddPlayer'
import { card, plainButton } from '../styles'
import ConfirmButton from './ConfirmButton'
import type { EventView } from './eventView'

const t = strings.event

/** Who is in the event, with drops, late entries and deleting for the organizer. */
export default function PlayersTab({ view }: { view: EventView }) {
  const { api, event, isOrganizer, busy, save } = view
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const players = [...event.players].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  const canAdd = isOrganizer && canAddPlayers(event) && players.length < MAX_PLAYERS

  return (
    <div className="flex flex-col gap-5">
      <section aria-labelledby="players" className={card}>
        <h2 id="players" className="text-lg font-bold">
          {t.playerCount(players.length)}
        </h2>
        {isOrganizer && canChangeDrops(event) && <p className="text-sm text-slate-400">{t.dropHint}</p>}
        <ul className="mt-2 divide-y divide-slate-700/60">
          {players.map((p) => (
            <PlayerRow key={p.id} view={view} player={p} />
          ))}
        </ul>
      </section>

      {canAdd && !adding && (
        <button type="button" className={plainButton} onClick={() => setAdding(true)}>
          {t.addPlayer}
        </button>
      )}
      {canAdd && adding && <LateEntry view={view} onDone={() => setAdding(false)} />}

      {isOrganizer && (
        <ConfirmButton
          label={t.delete}
          question={t.deleteQuestion}
          confirmLabel={t.deleteConfirm}
          cancelLabel={t.deleteCancel}
          danger
          busy={busy}
          onConfirm={() =>
            save(async () => {
              await api.deleteEvent(event.id)
              navigate('/events', { replace: true })
            })
          }
        />
      )}
    </div>
  )
}

function PlayerRow({ view, player }: { view: EventView; player: EventEntrant }) {
  const { api, event, isOrganizer, busy, save } = view
  const isIn = player.droppedAfterRound === null
  const action = !isOrganizer
    ? null
    : isIn && canChangeDrops(event)
      ? { label: t.drop, fullLabel: t.dropPlayer(player.name), afterRound: latestRound(event)?.number ?? 0 }
      : canUndrop(event, player)
        ? { label: t.undrop, fullLabel: t.undropPlayer(player.name), afterRound: null }
        : null
  return (
    <li className="flex min-h-14 items-center justify-between gap-3 py-1">
      <div className="min-w-0">
        <p className={`break-words text-lg ${isIn ? '' : 'text-slate-400'}`}>{player.name}</p>
        {player.joinedRound > 1 && <p className="text-sm text-slate-400">{t.joinedLate(player.joinedRound)}</p>}
        {player.droppedAfterRound !== null && <p className="text-sm text-amber-300">{t.droppedAfter(player.droppedAfterRound)}</p>}
      </div>
      {action && (
        <button
          type="button"
          aria-label={action.fullLabel}
          disabled={busy}
          onClick={() => save(() => api.setDropped(event.id, player.id, action.afterRound))}
          className="min-h-12 shrink-0 rounded-xl bg-slate-700 px-4 font-semibold active:bg-slate-600 disabled:opacity-60"
        >
          {action.label}
        </button>
      )}
    </li>
  )
}

function LateEntry({ view, onDone }: { view: EventView; onDone: () => void }) {
  const { api, event, busy, save } = view
  const [known, setKnown] = useState<KnownPlayer[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    api.loadPlayers().then(
      (loaded) => active && setKnown(loaded),
      () => active && setFailed(true),
    )
    return () => {
      active = false
    }
  }, [api])

  const inEvent = new Set(event.players.map((p) => p.id))
  const available = byUsage(known ?? [])
    .filter((p) => !inEvent.has(p.id))
    .map((p) => ({ id: p.id, name: p.name, isNew: false }))
  const add = async (player: (typeof available)[number]) => {
    if (await save(() => api.addLatePlayer(event.id, player))) onDone()
  }
  const nextRound = event.rounds.length + 1

  return (
    <section aria-labelledby="add-player" className="flex flex-col gap-4">
      <div>
        <h2 id="add-player" className="text-lg font-bold">
          {t.addPlayer}
        </h2>
        <p className="text-slate-400">{nextRound === 1 ? t.addPlayerHint : t.addLateHint(nextRound)}</p>
      </div>
      <AddPlayer
        available={available}
        taken={event.players}
        // Waiting for the list matters: it's what warns about a name that already exists.
        disabled={busy || (!known && !failed)}
        emptyText={failed ? t.playersFailed : known ? strings.picker.everyonePicked : strings.events.loading}
        onPick={add}
        onCreate={add}
      />
      <button type="button" className={plainButton} disabled={busy} onClick={onDone}>
        {t.cancel}
      </button>
    </section>
  )
}
