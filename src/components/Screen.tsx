import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { strings } from '../strings'

/** Standard inner screen: a back button, a title, and the content. */
export default function Screen({
  title,
  backTo = '/',
  children,
}: {
  title: string
  /** Where the back button goes. */
  backTo?: string
  children: ReactNode
}) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
      <header className="mb-6 flex items-center gap-3">
        <Link
          to={backTo}
          className="shrink-0 rounded-xl bg-slate-800 px-4 py-3 text-base font-medium text-slate-100 active:bg-slate-700"
        >
          ← {strings.nav.back}
        </Link>
        <h1 className="min-w-0 break-words text-2xl font-bold">{title}</h1>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  )
}
