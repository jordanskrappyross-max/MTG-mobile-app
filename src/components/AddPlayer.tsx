import { useState, type FormEvent } from 'react'
import { NAME_MAX, sameName, type DraftPlayer } from '../lib/eventDraft'
import { strings } from '../strings'
import { card, plainButton, primaryButton, textInput } from './styles'

const t = strings.picker

/** Tap a usual player, or type a new name. Warns when the name already exists. */
export default function AddPlayer({
  available,
  taken,
  disabled = false,
  emptyText,
  onPick,
  onCreate,
}: {
  /** People who can be tapped, in the order to show them. */
  available: DraftPlayer[]
  /** People who are already playing. */
  taken: { id: string; name: string }[]
  disabled?: boolean
  /** Shown when there is nobody to tap. */
  emptyText: string
  onPick: (player: DraftPlayer) => void
  onCreate: (player: DraftPlayer) => void
}) {
  const [name, setName] = useState('')
  const [matching, setMatching] = useState<{ name: string; player: DraftPlayer | null } | null>(null)

  function reset() {
    setName('')
    setMatching(null)
  }

  function create() {
    onCreate({ id: crypto.randomUUID(), name: name.trim(), isNew: true })
    reset()
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (!name.trim() || disabled) return
    // Someone not playing yet comes first: they're the one worth offering.
    const player = available.find((p) => sameName(p.name, name))
    const match = player ?? taken.find((p) => sameName(p.name, name))
    if (match) setMatching({ name: match.name, player: player ?? null })
    else create()
  }

  return (
    <>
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
          <button type="submit" disabled={!name.trim() || disabled} className={primaryButton}>
            {t.add}
          </button>
        </div>
        {matching && (
          <div role="alert" className="flex flex-col gap-2">
            <p className="text-amber-300">
              {matching.player ? t.alreadyExists(matching.name) : t.alreadyPlaying(matching.name)}
            </p>
            {matching.player && (
              <button
                type="button"
                disabled={disabled}
                className={primaryButton}
                onClick={() => {
                  onPick(matching.player!)
                  reset()
                }}
              >
                {t.samePerson(matching.name)}
              </button>
            )}
            <button type="button" disabled={disabled} className={plainButton} onClick={create}>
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
          <p className="text-slate-400">{emptyText}</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {available.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  aria-label={t.pick(p.name)}
                  disabled={disabled}
                  onClick={() => onPick(p)}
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
    </>
  )
}
