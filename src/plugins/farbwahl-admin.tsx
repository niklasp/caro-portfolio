// Der Editor des Plugins „Farbwahl" (farbwahl.ts): Farbfläche zum Anklicken, daneben der Wert als
// Text. Das Feld speichert `#rrggbb` oder nichts — leer heißt überall „Standard". Beschriftung und
// Textfeld sind die des Admins (Kumo), damit das Feld aussieht wie seine Nachbarn.
import { useEffect, useState } from 'react'
import { Input } from '@cloudflare/kumo/components/input'
import { Label } from '@cloudflare/kumo/components/label'

interface FeldProps {
  value: unknown
  onChange: (wert: unknown) => void
  label: string
  id: string
  required?: boolean
}

const HEX = /^#[0-9a-f]{6}$/i
// „6266BF" → #6266bf; die Kurzform „fa0" → #ffaa00; alles andere bleibt, wie es getippt wurde
const mitRaute = (s: string) => s.trim().replace(/^#?/, '#').toLowerCase()
const ausgeschrieben = (s: string) => mitRaute(s).replace(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/, '#$1$1$2$2$3$3')

function FarbFeld({ value, onChange, label, id, required }: FeldProps) {
  const gespeichert = typeof value === 'string' ? value : ''
  // Was im Textfeld steht — beim Tippen auch Unfertiges, das noch nicht gespeichert wird
  const [text, setText] = useState(gespeichert)
  // Von außen geändert (Farbwähler, Laden, Verwerfen): das Textfeld zieht nach. Beim Tippen nicht.
  useEffect(() => {
    setText((t) => (mitRaute(t) === gespeichert.toLowerCase() ? t : gespeichert))
  }, [gespeichert])

  const gueltig = HEX.test(gespeichert)
  const setze = (farbe: string) => onChange(farbe === '' ? null : farbe)
  // Gespeichert wird erst eine vollständige Farbe; leer löscht sie.
  const tippe = (roh: string) => {
    setText(roh)
    if (roh.trim() === '') setze('')
    else if (HEX.test(mitRaute(roh))) setze(mitRaute(roh))
  }
  // Beim Verlassen: Kurzform ausschreiben, Unfertiges zurück auf den gespeicherten Wert
  const verlasse = () => {
    const farbe = ausgeschrieben(text)
    if (text.trim() !== '' && HEX.test(farbe)) {
      setze(farbe)
      setText(farbe)
    } else setText(gespeichert)
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <Label htmlFor={id} showOptional={!required}>
        {label}
      </Label>
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 10 }}>
        {/* Die Farbfläche: ein Klick öffnet den Farbwähler des Browsers */}
        <span
          style={{
            position: 'relative',
            width: 52,
            flex: 'none',
            borderRadius: 8,
            border: '1px solid color-mix(in srgb, currentColor 30%, transparent)',
            background: gueltig
              ? gespeichert
              : 'repeating-conic-gradient(color-mix(in srgb, currentColor 18%, transparent) 0 25%, transparent 0 50%) 0 0 / 12px 12px',
            overflow: 'hidden',
          }}
        >
          <input
            type="color"
            aria-label={`${label}: Farbe wählen`}
            value={gueltig ? gespeichert.toLowerCase() : '#888888'}
            onChange={(e) => setze(e.target.value)}
            style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0, cursor: 'pointer', border: 0, padding: 0 }}
          />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <Input
            id={id}
            value={text}
            placeholder="leer = Standard"
            spellCheck={false}
            autoComplete="off"
            onChange={(e) => tippe(e.target.value)}
            onBlur={verlasse}
          />
        </div>
      </div>
    </div>
  )
}

export const fields = {
  farbe: FarbFeld,
}
