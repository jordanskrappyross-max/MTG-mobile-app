import Screen from '../components/Screen'
import { strings } from '../strings'

const t = strings.privacy

/** Public page. Google requires a link to it before sign-in can be opened to everyone. */
export default function Privacy() {
  return (
    <Screen title={t.title}>
      <p className="text-slate-400">{t.updated}</p>
      <p className="mt-4">{t.intro}</p>
      {t.sections.map((section) => (
        <section key={section.heading} className="mt-6">
          <h2 className="text-xl font-bold">{section.heading}</h2>
          {section.body.map((paragraph) => (
            <p key={paragraph} className="mt-2 text-slate-300">
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </Screen>
  )
}
