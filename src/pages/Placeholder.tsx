import Screen from '../components/Screen'
import { strings } from '../strings'

export default function Placeholder({ title }: { title: string }) {
  return (
    <Screen title={title}>
      <p className="text-slate-400">{strings.comingSoon}</p>
    </Screen>
  )
}
