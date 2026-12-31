import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Switch } from '../components/controls'
import Screen from '../components/Screen'
import { card, plainButton } from '../components/styles'
import { beep, unlockSound, vibrate } from '../lib/beep'
import { setWarningBeep, warningBeepOn } from '../lib/storage'
import { isSupabaseConfigured } from '../lib/supabase'
import { strings } from '../strings'

export default function Settings() {
  const [warning, setWarning] = useState(warningBeepOn)
  return (
    <Screen title={strings.pages.settings}>
      <section aria-label={strings.timer.heading} className={`${card} mb-4 flex flex-col gap-4`}>
        <h2 className="text-lg font-bold">{strings.timer.heading}</h2>
        <Switch
          label={strings.settings.warningBeep}
          hint={strings.settings.warningBeepHint}
          checked={warning}
          onChange={(on) => {
            setWarning(on)
            setWarningBeep(on)
          }}
        />
        <div>
          <button
            type="button"
            className={`${plainButton} w-full`}
            onClick={() => {
              unlockSound()
              beep(3)
              vibrate([300, 100, 300])
            }}
          >
            {strings.settings.testBeep}
          </button>
          <p className="mt-1 text-sm text-slate-400">{strings.settings.testBeepHint}</p>
        </div>
      </section>
      <dl className="divide-y divide-slate-800 rounded-2xl bg-slate-800/60">
        <div className="flex items-center justify-between gap-4 p-4">
          <dt className="text-slate-300">{strings.settings.databaseLabel}</dt>
          <dd className={isSupabaseConfigured ? 'text-emerald-400' : 'text-amber-400'}>
            {isSupabaseConfigured ? strings.settings.databaseConnected : strings.settings.databaseMissing}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-4 p-4">
          <dt className="text-slate-300">{strings.settings.versionLabel}</dt>
          <dd className="text-slate-400">{__APP_VERSION__}</dd>
        </div>
      </dl>
      <Link
        to="/privacy"
        className="mt-4 flex min-h-12 items-center rounded-2xl bg-slate-800/60 p-4 text-slate-100 active:bg-slate-700"
      >
        {strings.privacy.title}
      </Link>
    </Screen>
  )
}
