import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import Screen from '../components/Screen'
import { card, plainButton, primaryButton, textInput } from '../components/styles'
import { MAX_PLAYERS, NAME_MAX, byUsage, sameName, type DraftPlayer } from '../lib/eventDraft'
import { useEventSetup } from '../lib/eventSetup'
import { strings } from '../strings'

const t = strings.picker

/** Tap usual players to pick them, or type a new name. Changes are kept as you tap. */
export default function PlayerPicker() {
  const { data, draft, update } = useEventSetup()
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [matching, setMatching] = useState<DraftPlayer | null>(null)

  const known: DraftPlayer[] = [
    ...draft.newPlayers,
    ...byUsage(data.players).map((p) => ({ id: p.id, name: p.name, isNew: false })),
  ]
  const isPicked = (id: string) => draft.players.some((p) => p.id === id)
  const available = known.filter((p) => !isPicked(p.id))
  const full = draft.players.length >= MAX_PLAYERS

  function finishAdding(changes: Parameters<typeof update>[0]) {
    update(changes)
    setName('')
    setMatching(null)
  }

  function addNew() {
    const player: DraftPlayer = { id: crypto.randomUUID(), name: name.trim(), isNew: true }
    finishAdding({ newPlayers: [...draft.newPlayers, player], players: [...draft.players, player] })
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || full) return
    // Someone not picked yet comes first: they're the one worth offering.
    const match = [...available, ...draft.players].find((p) => sameName(p.name, name))
    if (match) setMatching(match)
    else addNew()
  }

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

        <form onSubmit={submit} className={`${card} flex flex-col gap-3`}>
          <label htmlFor="new-player" className="text-slate-300">
            {t.newPlayer}
          </label>
          <div className="flex gap-2">
            <input
              id="new-player"
              autoComplete="off"
              autoCapitalize="words"
              enterKeyHint="done"
              maxLength={NAME_MAX.player}
              placeholder={t.newPlayerPlaceholder}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setMatching(null)
              }}
              className={textInput}
            />
            <button type="submit" disabled={!name.trim() || full} className={primaryButton}>
              {t.add}
            </button>
          </div>
          {matching && (
            <div role="alert" className="flex flex-col gap-2">
              <p className="text-amber-300">
                {isPicked(matching.id) ? t.alreadyPlaying(matching.name) : t.alreadyExists(matching.name)}
              </p>
              {!isPicked(matching.id) && (
                <button
                  type="button"
                  className={primaryButton}
                  onClick={() => finishAdding({ players: [...draft.players, matching] })}
                >
                  {t.samePerson(matching.name)}
                </button>
              )}
              <button type="button" className={plainButton} onClick={addNew}>
                {t.differentPerson}
              </button>
            </div>
          )}
        </form>

        <section aria-labelledby="usual">
          <h2 id="usual" className="mb-2 text-lg font-bold">
            {t.usualPlayers}
          </h2>
          {available.length === 0 ? (
            <p className="text-slate-400">{known.length === 0 ? t.noPlayersYet : t.everyonePicked}</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {available.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    aria-label={t.pick(p.name)}
                    disabled={full}
                    onClick={() => update({ players: [...draft.players, p] })}
                    className="flex min-h-12 w-full items-center justify-between gap-3 rounded-2xl bg-slate-800 px-4 text-left text-lg active:bg-slate-700 disabled:opacity-60"
                  >
                    <span className="truncate">{p.name}</span>
                    <span aria-hidden="true" className="text-slate-400">
                      +
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="sticky bottom-0 -mx-4 mt-6 bg-slate-900 px-4 py-3">
        <button type="button" className={`${primaryButton} w-full`} onClick={() => navigate('/events')}>
          {t.save}
        </button>
      </div>
    </Screen>
  )
}
