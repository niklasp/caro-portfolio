import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { KONTAKT, type Projekt } from '../data/projects'

// Seiten mit Pfeil „zurück“ in der Navigation (dorthin, woher man kam)
const TEXTSEITEN = ['/about', '/kontakt', '/impressum']

// Kopfzeile: links nur der Name (Carolins Wunsch — der Untertitel doppelte die Kategorien), Navigation rechts.
export function Kopf({ hell = false }: { hell?: boolean }) {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const zurueck = () => (window.history.length > 1 ? navigate(-1) : navigate('/'))
  return (
    <header className={hell ? 'kopf hell' : 'kopf'}>
      <Link to="/" className="name">
        {KONTAKT.name}
      </Link>
      <nav>
        {TEXTSEITEN.includes(pathname) && (
          <button onClick={zurueck} aria-label="Zurück" style={{ fontSize: 15, lineHeight: 1 }}>
            ←
          </button>
        )}
        <NavLink to="/about" className={({ isActive }) => (isActive ? 'aktiv' : '')}>
          About
        </NavLink>
        <NavLink to="/kontakt" className={({ isActive }) => (isActive ? 'aktiv' : '')}>
          Kontakt
        </NavLink>
        {/* Impressum und Datenschutz: das Gesetz will sie von jeder Seite aus erreichbar. */}
        <NavLink to="/impressum" className={({ isActive }) => (isActive ? 'aktiv' : '')}>
          Impressum
        </NavLink>
      </nav>
    </header>
  )
}

// Fußzeile im Stil der Bildunterschriften: Rolle — Jahr — Produktion, Haus.
export function Fuss({
  projekt,
  hell = false,
  fallback,
  rechts,
}: {
  projekt?: Projekt | null
  hell?: boolean
  fallback?: [string, string, string]
  // ersetzt den rechten Teil (Titel und Ort) — die Drehbühne stellt dort in der Projektansicht ihr Blättern hin
  rechts?: string
}) {
  return (
    <footer className={hell ? 'fuss hell' : 'fuss'}>
      <span>{projekt ? projekt.rolle : (fallback?.[0] ?? '')}</span>
      <span>{projekt ? projekt.jahr : (fallback?.[1] ?? '')}</span>
      <span>{rechts ?? (projekt ? `${projekt.titel}, ${projekt.ort}` : (fallback?.[2] ?? ''))}</span>
    </footer>
  )
}
