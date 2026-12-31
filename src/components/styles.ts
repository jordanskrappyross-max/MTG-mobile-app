/** Shared looks, so buttons and boxes match from screen to screen. */
const button =
  'flex min-h-12 items-center justify-center rounded-2xl px-4 py-3 text-lg font-semibold disabled:opacity-60'
export const primaryButton = `${button} bg-indigo-600 text-white active:bg-indigo-700`
export const plainButton = `${button} bg-slate-700 text-slate-100 active:bg-slate-600`
export const dangerButton = `${button} bg-rose-700 text-white active:bg-rose-800`
export const textInput =
  'min-h-12 w-full min-w-0 rounded-2xl bg-slate-700 px-4 py-3 text-lg text-slate-100 placeholder:text-slate-400'
export const card = 'rounded-2xl bg-slate-800/60 p-4'
export const errorBox = 'rounded-xl bg-rose-950 p-3 text-rose-200'
