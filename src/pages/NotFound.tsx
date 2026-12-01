import { Link } from 'react-router-dom'
import Screen from '../components/Screen'
import { strings } from '../strings'

export default function NotFound() {
  return (
    <Screen title={strings.notFound.title}>
      <Link to="/" className="text-sky-400 underline">
        {strings.notFound.goHome}
      </Link>
    </Screen>
  )
}
