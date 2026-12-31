import { Link } from 'react-router-dom'
import Screen from '../components/Screen'
import { isSupabaseConfigured } from '../lib/supabase'
import { strings } from '../strings'

export default function Settings() {
  return (
    <Screen title={strings.pages.settings}>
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
