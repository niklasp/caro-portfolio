// Karte „Besucher" auf dem Admin-Dashboard: Besuche, Seitenaufrufe, die meistbesuchten Seiten,
// die Herkunft (von welcher Website jemand kam) und die Länder der letzten 30 Tage.
//
// Gezählt wird mit Cloudflare Web Analytics (ohne Cookies). Das Skript dafür setzt
// src/layouts/Seite.astro, nur auf carolinpflueger.de und nicht für Angemeldete. Die Zahlen holt
// diese Karte über Cloudflares GraphQL-API mit einem Token, das nur Analysedaten lesen darf
// (Worker-Secret CF_ANALYTICS_TOKEN). Ohne Token zeigt die Karte einen Hinweis statt Zahlen.
//
// Ein natives Plugin, eingetragen in astro.config.mjs; die Karte ist Block Kit, also ohne eigenes React.

import { definePlugin } from 'emdash'

const KONTO = '1ae0f9c1a70805b9d7ff3e56647605c3'
const SEITE = 'c2017cb2b57340a6803d38f57e6adc03' // Web-Analytics-Site carolinpflueger.de
const TAGE = 30
const MERKEN_MS = 10 * 60 * 1000 // so lange gelten abgefragte Zahlen, bevor neu gefragt wird

interface Gruppe {
  count: number
  sum: { visits: number }
  dimensions: { date?: string; requestPath?: string; countryName?: string; refererHost?: string }
}
interface Antwort {
  data?: { viewer?: { accounts?: Array<{ tage: Gruppe[]; seiten: Gruppe[]; laender: Gruppe[]; herkunft: Gruppe[] }> } }
  errors?: Array<{ message: string }> | null
}

const ABFRAGE = `query($konto: string, $seite: string, $von: Date, $bis: Date) {
  viewer { accounts(filter: { accountTag: $konto }) {
    tage: rumPageloadEventsAdaptiveGroups(limit: 40, filter: { siteTag: $seite, date_geq: $von, date_leq: $bis }, orderBy: [date_ASC]) {
      count sum { visits } dimensions { date }
    }
    seiten: rumPageloadEventsAdaptiveGroups(limit: 40, filter: { siteTag: $seite, date_geq: $von, date_leq: $bis }, orderBy: [count_DESC]) {
      count sum { visits } dimensions { requestPath }
    }
    laender: rumPageloadEventsAdaptiveGroups(limit: 8, filter: { siteTag: $seite, date_geq: $von, date_leq: $bis }, orderBy: [sum_visits_DESC]) {
      count sum { visits } dimensions { countryName }
    }
    herkunft: rumPageloadEventsAdaptiveGroups(limit: 40, filter: { siteTag: $seite, date_geq: $von, date_leq: $bis }, orderBy: [sum_visits_DESC]) {
      count sum { visits } dimensions { refererHost }
    }
  } }
}`

const tag = (d: Date) => d.toISOString().slice(0, 10)
const zahl = (n: number) => n.toLocaleString('de-DE')
const land = (() => {
  const namen = new Intl.DisplayNames(['de'], { type: 'region' })
  return (code: string) => {
    try {
      return namen.of(code) ?? code
    } catch {
      return code
    }
  }
})()

// Von welcher Website ein Besuch kam. Cloudflare nennt nur den Host der verweisenden Seite, nicht den
// einzelnen Beitrag. Ohne Host: Adresse getippt, Lesezeichen, oder ein Link aus Mail oder Messenger.
const DIENSTE: Array<[RegExp, string]> = [
  [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)facebook\.com$|(^|\.)fb\.(com|me)$/, 'Facebook'],
  [/(^|\.)google\.[a-z.]+$/, 'Google'],
  [/(^|\.)bing\.com$/, 'Bing'],
  [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'],
  [/(^|\.)ecosia\.org$/, 'Ecosia'],
  [/(^|\.)linkedin\.com$|^lnkd\.in$/, 'LinkedIn'],
  [/(^|\.)vimeo\.com$/, 'Vimeo'],
  [/(^|\.)youtube\.com$|^youtu\.be$/, 'YouTube'],
]
function herkunftVon(host: string): string {
  const h = host.trim().toLowerCase().replace(/^www\./, '')
  if (!h) return 'Direkt oder unbekannt'
  return DIENSTE.find(([muster]) => muster.test(h))?.[1] ?? h
}

let gemerkt: { zeit: number; bloecke: unknown[] } | null = null

async function token(): Promise<string | undefined> {
  const { env } = await import('cloudflare:workers')
  return (env as { CF_ANALYTICS_TOKEN?: string }).CF_ANALYTICS_TOKEN
}

async function karte(titelVon: (pfad: string) => string): Promise<unknown[]> {
  const schluessel = await token()
  if (!schluessel) {
    return [{ type: 'banner', title: 'Noch nicht eingerichtet', description: 'Der Zugang zu den Besucherzahlen fehlt (CF_ANALYTICS_TOKEN).', variant: 'alert' }]
  }

  const heute = new Date()
  const von = new Date(heute.getTime() - (TAGE - 1) * 86400000)
  const r = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${schluessel}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query: ABFRAGE, variables: { konto: KONTO, seite: SEITE, von: tag(von), bis: tag(heute) } }),
  })
  const antwort = (await r.json().catch(() => ({}))) as Antwort
  const daten = antwort.data?.viewer?.accounts?.[0]
  if (!r.ok || antwort.errors?.length || !daten) {
    const grund = antwort.errors?.map((e) => e.message).join('; ') || `HTTP ${r.status}`
    return [{ type: 'banner', title: 'Zahlen gerade nicht abrufbar', description: grund, variant: 'error' }]
  }

  // Jeder der 30 Tage, auch die ohne Besuch
  const proTag = new Map(daten.tage.map((g) => [g.dimensions.date ?? '', g]))
  const reihe = Array.from({ length: TAGE }, (_, i) => {
    const d = tag(new Date(von.getTime() + i * 86400000))
    const g = proTag.get(d)
    return { d, besuche: g?.sum.visits ?? 0, aufrufe: g?.count ?? 0 }
  })
  const summe = (von: number, bis: number, k: 'besuche' | 'aufrufe') => reihe.slice(von, bis).reduce((s, t) => s + t[k], 0)
  const woche = { besuche: summe(TAGE - 7, TAGE, 'besuche'), aufrufe: summe(TAGE - 7, TAGE, 'aufrufe') }
  const vorwoche = { besuche: summe(TAGE - 14, TAGE - 7, 'besuche'), aufrufe: summe(TAGE - 14, TAGE - 7, 'aufrufe') }
  const richtung = (jetzt: number, vorher: number) => (jetzt > vorher ? 'up' : jetzt < vorher ? 'down' : 'neutral')

  // Seiten zusammenfassen: / und /drehbuehne sind dieselbe Bühne, Projekte unter ihrem Titel
  const seiten = new Map<string, number>()
  for (const g of daten.seiten) {
    const name = titelVon(g.dimensions.requestPath ?? '/')
    seiten.set(name, (seiten.get(name) ?? 0) + g.count)
  }
  const meist = [...seiten].sort((a, b) => b[1] - a[1]).slice(0, 10)
  const laender = daten.laender.filter((g) => g.sum.visits > 0)

  // Herkunft zusammenfassen (l.instagram.com und instagram.com sind beide Instagram). Ein Besuch beginnt
  // bei Cloudflare mit einem Aufruf von außerhalb, die eigene Adresse hat also nie Besuche und fällt weg.
  const quellen = new Map<string, number>()
  for (const g of daten.herkunft) {
    if (g.sum.visits <= 0) continue
    const name = herkunftVon(g.dimensions.refererHost ?? '')
    quellen.set(name, (quellen.get(name) ?? 0) + g.sum.visits)
  }
  const herkunft = [...quellen].sort((a, b) => b[1] - a[1]).slice(0, 10)

  return [
    {
      type: 'stats',
      items: [
        { label: 'Besuche · 7 Tage', value: zahl(woche.besuche), description: `Woche davor: ${zahl(vorwoche.besuche)}`, trend: richtung(woche.besuche, vorwoche.besuche) },
        { label: 'Seitenaufrufe · 7 Tage', value: zahl(woche.aufrufe), description: `Woche davor: ${zahl(vorwoche.aufrufe)}`, trend: richtung(woche.aufrufe, vorwoche.aufrufe) },
        { label: 'Besuche · 30 Tage', value: zahl(summe(0, TAGE, 'besuche')) },
        { label: 'Seitenaufrufe · 30 Tage', value: zahl(summe(0, TAGE, 'aufrufe')) },
      ],
    },
    {
      type: 'chart',
      config: {
        chart_type: 'timeseries',
        style: 'bar',
        height: 180,
        series: [{ name: 'Besuche', data: reihe.map((t) => [Date.parse(`${t.d}T12:00:00Z`), t.besuche]) }],
      },
    },
    {
      type: 'columns',
      columns: [
        [
          {
            type: 'table',
            page_action_id: 'besucher_seiten',
            columns: [
              { key: 'seite', label: 'Meistbesucht' },
              { key: 'aufrufe', label: 'Aufrufe', format: 'number' },
            ],
            rows: meist.map(([seite, aufrufe]) => ({ seite, aufrufe })),
            empty_text: 'Noch keine Aufrufe',
          },
        ],
        [
          {
            type: 'table',
            page_action_id: 'besucher_herkunft',
            columns: [
              { key: 'quelle', label: 'Herkunft' },
              { key: 'besuche', label: 'Besuche', format: 'number' },
            ],
            rows: herkunft.map(([quelle, besuche]) => ({ quelle, besuche })),
            empty_text: 'Noch keine Besuche',
          },
        ],
        [
          {
            type: 'table',
            page_action_id: 'besucher_laender',
            columns: [
              { key: 'land', label: 'Land' },
              { key: 'besuche', label: 'Besuche', format: 'number' },
            ],
            rows: laender.map((g) => ({ land: land(g.dimensions.countryName ?? ''), besuche: g.sum.visits })),
            empty_text: 'Noch keine Besuche',
          },
        ],
      ],
    },
    {
      type: 'context',
      text: `Letzte ${TAGE} Tage, gezählt ohne Cookies von Cloudflare Web Analytics. Ein Besuch beginnt, wenn jemand von außerhalb auf die Seite kommt; eigene Besuche im angemeldeten Zustand zählen nicht. Herkunft ist die Website, von der jemand kam; „Direkt oder unbekannt“ heißt: Adresse getippt, Lesezeichen oder ein Link aus Mail oder Messenger. Cloudflare zählt nur einen Teil der Aufrufe und rechnet hoch, die Zahlen sind deshalb gerundet. Stand ${heute.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Berlin' })} Uhr.`,
    },
  ]
}

export function createPlugin() {
  return definePlugin({
    id: 'besucher',
    version: '1.0.0',
    capabilities: ['content:read'],
    admin: {
      widgets: [{ id: 'besucher', title: 'Besucher', size: 'full' }],
    },
    routes: {
      admin: {
        permission: 'content:read',
        handler: async (ctx) => {
          if (!ctx.ui) return { blocks: [] }
          if (gemerkt && Date.now() - gemerkt.zeit < MERKEN_MS) return { blocks: gemerkt.bloecke }

          // Projekttitel für die Pfade /drehbuehne/<slug>
          const titel = new Map<string, string>()
          try {
            const liste = await ctx.content?.list('projekte', { limit: 100 })
            for (const p of liste?.items ?? []) if (p.slug) titel.set(p.slug, String(p.data.title ?? p.slug))
          } catch {
            // ohne Titel stehen die Adressen da
          }
          const titelVon = (pfad: string) => {
            const p = pfad.replace(/\/+$/, '') || '/'
            if (p === '/' || p === '/drehbuehne') return 'Bühne (Startseite)'
            if (p === '/about') return 'About'
            const slug = p.match(/^\/drehbuehne\/([^/]+)$/)?.[1]
            return slug ? (titel.get(slug) ?? slug) : p
          }

          const bloecke = await karte(titelVon)
          if (bloecke[0] && (bloecke[0] as { type: string }).type !== 'banner') gemerkt = { zeit: Date.now(), bloecke }
          return { blocks: bloecke }
        },
      },
    },
  })
}
