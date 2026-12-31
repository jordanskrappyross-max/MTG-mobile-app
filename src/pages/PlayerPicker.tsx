import { useNavigate } from 'react-router-dom'
import AddPlayer from '../components/AddPlayer'
import Screen from '../components/Screen'
import { primaryButton } from '../components/styles'
import { MAX_PLAYERS, byUsage, type DraftPlayer } from '../lib/eventDraft'
import { useEventSetup } from '../lib/eventSetup'
import { strings } from '../strings'

const t = strings.picker

/** Tap usual players to pick them, or type a new name. Changes are kept as you tap. */
export default function PlayerPicker() {
  const { data, draft, update } = useEventSetup()
  const navigate = useNavigate()

  const known: DraftPlayer[] = [
    ...draft.newPlayers,
    ...byUsage(data.players).map((p) => ({ id: p.id, name: p.name, isNew: false })),
  ]
  const isPicked = (id: string) => draft.players.some((p) => p.id === id)
  const available = known.filter((p) => !isPicked(p.id))
  const full = draft.players.length >= MAX_PLAYERS

  return (
    <Screen title={t.title} backTo="/events">
      <div className="flex flex-col gap-6">
        <section aria-labelledby="playing">
          <h2 id="playing" className="mb-2 text-lg font-bold">
            {t.playingTonight(draft.players.length)}
          </h2>
          {draft.players.length === 0 ? (
            <p className="text-slate-400">{t.nobodyYet}</p>
          ) : (
            <ul className="flex flex-wrap gap-2">
              {draft.players.map((p) => (
                <li key={p.id} className="max-w-full">
                  <button
                    type="button"
                    aria-label={t.remove(p.name)}
                    onClick={() => update({ players: draft.players.filter((x) => x.id !== p.id) })}
                    className="flex min-h-12 max-w-full items-center gap-2 rounded-2xl bg-indigo-600 px-4 font-semibold active:bg-indigo-700"
                  >
                    <span className="truncate">{p.name}</span>
                    <span aria-hidden="true">✕</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <AddPlayer
          available={available}
          taken={draft.players}
          disabled={full}
          emptyText={known.length === 0 ? t.noPlayersYet : t.everyonePicked}
          onPick={(player) => update({ players: [...draft.players, player] })}
          onCreate={(player) =>
            update({ newPlayers: [...draft.newPlayers, player], players: [...draft.players, player] })
          }
        />
      </div>

      <div className="sticky bottom-0 -mx-4 mt-6 bg-slate-900 px-4 py-3">
        <button type="button" className={`${primaryButton} w-full`} onClick={() => navigate('/events')}>
          {t.save}
        </button>
      </div>
    </Screen>
  )
}
