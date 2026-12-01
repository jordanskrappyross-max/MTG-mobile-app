import { Link } from 'react-router-dom'
import { strings } from '../strings'

const mainButtons = [
  { to: '/events', label: strings.launch.events, hint: strings.launch.eventsHint, icon: '🏆', color: 'bg-indigo-600 active:bg-indigo-700' },
  { to: '/life', label: strings.launch.lifeTracker, hint: strings.launch.lifeTrackerHint, icon: '❤️', color: 'bg-rose-600 active:bg-rose-700' },
  { to: '/cards', label: strings.launch.cards, hint: strings.launch.cardsHint, icon: '🃏', color: 'bg-emerald-600 active:bg-emerald-700' },
]

export default function Launch() {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="flex items-center justify-between">
        <Link
          to="/profile"
          className="rounded-xl bg-slate-800 px-4 py-3 text-base font-medium active:bg-slate-700"
        >
          👤 {strings.nav.profile}
        </Link>
        <Link
          to="/settings"
          className="rounded-xl bg-slate-800 px-4 py-3 text-base font-medium active:bg-slate-700"
        >
          ⚙️ {strings.nav.settings}
        </Link>
      </header>

      <div className="my-8 text-center">
        <img src="/icons/hourglass.svg" alt="" className="mx-auto mb-3 h-16 w-16" />
        <h1 className="text-3xl font-bold">{strings.appName}</h1>
        <p className="mt-1 text-slate-400">{strings.appTagline}</p>
      </div>

      {/* A "Resume" banner for an in-progress event or game will go here (later phase). */}

      <nav className="flex flex-1 flex-col gap-4">
        {mainButtons.map((b) => (
          <Link
            key={b.to}
            to={b.to}
            className={`flex flex-1 items-center gap-4 rounded-3xl px-6 py-6 text-white shadow-lg ${b.color} max-h-40 min-h-28`}
          >
            <span className="text-5xl" aria-hidden="true">
              {b.icon}
            </span>
            <span className="flex flex-col">
              <span className="text-3xl font-bold">{b.label}</span>
              <span className="text-base text-white/80">{b.hint}</span>
            </span>
          </Link>
        ))}
      </nav>
    </div>
  )
}
