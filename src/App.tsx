import { Route, Routes } from 'react-router-dom'
import Launch from './pages/Launch'
import EventPage from './pages/EventPage'
import EventSetup from './pages/EventSetup'
import EventsHome from './pages/EventsHome'
import Placeholder from './pages/Placeholder'
import PlayerPicker from './pages/PlayerPicker'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import Privacy from './pages/Privacy'
import NotFound from './pages/NotFound'
import { strings } from './strings'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Launch />} />
      <Route path="/events" element={<EventSetup />}>
        <Route index element={<EventsHome />} />
        <Route path="players" element={<PlayerPicker />} />
      </Route>
      <Route path="/events/:eventId" element={<EventPage />} />
      <Route path="/life" element={<Placeholder title={strings.pages.lifeTracker} />} />
      <Route path="/cards" element={<Placeholder title={strings.pages.cards} />} />
      <Route path="/profile" element={<Profile />} />
      <Route path="/settings" element={<Settings />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="*" element={<NotFound />} />
    </Routes>
  )
}
