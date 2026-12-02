// Farbwahl: ein Farbwähler für Farbfelder im Admin. EmDash kennt keinen Feldtyp „Farbe"; die Farben
// stehen als Text `#rrggbb` im Feld. Dieses Plugin ersetzt nur den Editor solcher Felder: ein Feld
// bekommt ihn mit `"widget": "farbwahl:farbe"` (seed/seed.json). Gespeichert bleibt derselbe Text.
// Der Editor selbst ist React und steht in farbwahl-admin.tsx.
import { definePlugin } from 'emdash'

// Muss gleich lauten wie `adminEntry` in astro.config.mjs (Pfad ab dem Projektordner).
const ADMIN = '/src/plugins/farbwahl-admin.tsx'

export function createPlugin() {
  return definePlugin({
    id: 'farbwahl',
    version: '1.0.0',
    admin: {
      entry: ADMIN,
      fieldWidgets: [{ name: 'farbe', label: 'Farbwähler', fieldTypes: ['string'] }],
    },
  })
}
