import { getEmDashCollection, getEmDashEntry, getSiteSettings, getTaxonomyTerms } from 'emdash'
import type { MediaValue, PortableTextBlock } from 'emdash'
import type { Absatz, Aussehen, Bild, Daten, KategorieEintrag, Projekt, TextTeil } from '../data/projects'
import { lebenslaufAlsText, type AlterLebenslauf } from './lebenslaufText'
import { KONTAKT_FEST } from '../data/kontakt'
import {
  ANSICHTEN,
  AUFSTELLUNGEN,
  GRUND_ARTEN,
  GRUND_FLAECHEN,
  GRUND_RICHTUNGEN,
  LED_STILE,
  LEINWAENDE,
  LICHTER,
  MOTIVE,
  PASSUNGEN,
  STANDARD,
  grundCss,
  type DrehConfig,
} from '../ideas/drehWerte'

// Holt alles aus EmDash und bringt es in die Form, mit der die Drehbühne
// (React, three.js) arbeitet. Läuft bei jedem Seitenaufruf auf dem Server.

// Farben aus dem gedruckten Portfolio: die vollflächigen Rechtecke.
const FARBEN: Record<string, string> = {
  Blau: '#1512eb',
  Orange: '#e0873a',
  Magenta: '#ff00e6',
  Pink: '#ee5fc4',
}

// Fotos aus der Mediathek haben kein `src` — die Adresse ergibt sich aus dem Speicherschlüssel.
function bildAdresse(bild: MediaValue): string | undefined {
  if (bild.src) return bild.src
  if ((bild.provider ?? 'local') !== 'local') return bild.previewUrl
  const schluessel = typeof bild.meta?.storageKey === 'string' ? bild.meta.storageKey : bild.id
  return schluessel ? `/_emdash/api/media/file/${schluessel}` : undefined
}

// Jedes Foto wird auf der Bühne zur WebGL-Textur. Ein Kamera-Original mit 6000 px würde
// Ladezeit und Grafikspeicher sprengen — breitere Uploads liefert deshalb der Bilddienst
// verkleinert. Die Projektansicht zeigt Fotos höchstens 1100 px breit (mal 1,5 Pixeldichte).
const BREITE_MAX = 1600
const MEDIATHEK = '/_emdash/api/media/file/'

function alsBild(wert: unknown): Bild | undefined {
  if (!wert || typeof wert !== 'object') return undefined
  const bild = wert as MediaValue
  const original = bildAdresse(bild)
  if (!original) return undefined
  // Ohne bekannte Maße (sehr alte oder fremde Einträge) gilt ein Querformat 3:2.
  const w = bild.width && bild.width > 0 ? bild.width : 1500
  const h = bild.height && bild.height > 0 ? bild.height : 1000
  // Die Adresse trägt das Original in `href`: fällt der Bilddienst aus, lädt der Browser das (`originalVon`).
  const zuBreit = w > BREITE_MAX && original.startsWith(MEDIATHEK)
  const src = zuBreit ? `/_image?href=${encodeURIComponent(original)}&w=${BREITE_MAX}&f=webp` : original
  return { src, w, h, ar: w / h }
}

const text = (wert: unknown): string => (typeof wert === 'string' ? wert.trim() : '')
const schlicht = (t: string) => t.toLowerCase().replace(/[^a-zäöüß0-9]/g, '')

// EmDashs Bearbeitungsmodus (Schalter in der Leiste unten) findet Inhalte über das Attribut
// `data-emdash-ref`. Die Marke gibt es nur in diesem Modus — Besucher bekommen keine.
function marke(eintrag: { edit: object } | null | undefined): { ref?: string } {
  const ref: unknown = (eintrag?.edit as Record<string, unknown> | undefined)?.['data-emdash-ref']
  return typeof ref === 'string' ? { ref } : {}
}

// „seit 2021" → 2021; ohne Jahreszahl zählt das Erscheinungsjahr des Eintrags.
function jahrZahl(jahr: string, ersatz: Date | null | undefined): number {
  const treffer = jahr.match(/\d{4}/)
  if (treffer) return Number(treffer[0])
  return (ersatz ?? new Date()).getFullYear()
}

const KARTEN: Partial<Record<keyof DrehConfig, Record<string, string>>> = {
  ansicht: ANSICHTEN,
  leinwand: LEINWAENDE,
  leinwandMotiv: MOTIVE,
  leinwandPassung: PASSUNGEN,
  licht: LICHTER,
  objAufstellung: AUFSTELLUNGEN,
  laufSchrift: LED_STILE,
  grundArt: GRUND_ARTEN,
  grundRichtung: GRUND_RICHTUNGEN,
  grundProjekt: GRUND_FLAECHEN,
}
// Bilder kommen nicht als Text aus dem Eintrag, sondern als Mediathek-Bild.
const BILDER: Partial<Record<keyof DrehConfig, string>> = { leinwandBild: 'leinwand_bild', grundBild: 'grund_bild' }
const schlange = (s: string) => s.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)

// Der Eintrag „Bühne" trägt dieselben Werte wie das Stellwerk, nur mit
// lesbaren Auswahltexten. Was fehlt oder nicht passt, bleibt beim Standard.
function alsBuehne(daten: object | undefined): Partial<DrehConfig> {
  if (!daten) return {}
  const eintrag = daten as Record<string, unknown>
  const aus: Record<string, unknown> = {}
  for (const [schluessel, standard] of Object.entries(STANDARD) as [keyof DrehConfig, unknown][]) {
    if (schluessel in BILDER) continue
    const roh = eintrag[schlange(schluessel)]
    if (roh === undefined || roh === null) continue
    const karte = KARTEN[schluessel]
    if (karte) {
      if (typeof roh === 'string' && roh in karte) aus[schluessel] = karte[roh]
    } else if (typeof standard === 'number') {
      if (typeof roh === 'number' && Number.isFinite(roh)) aus[schluessel] = roh
    } else if (typeof standard === 'boolean') {
      aus[schluessel] = Boolean(roh)
    } else if (typeof roh === 'string') {
      const istFarbe = /^#[0-9a-f]{6}$/i.test(String(standard))
      if (!istFarbe || /^#[0-9a-f]{6}$/i.test(roh.trim())) aus[schluessel] = roh.trim()
    }
  }
  for (const [schluessel, feld] of Object.entries(BILDER)) {
    const bild = alsBild(eintrag[feld])
    if (bild) aus[schluessel] = bild.src
  }
  return aus as Partial<DrehConfig>
}

// Aussehen der Textseiten (About, Kontakt, Impressum): Auswahltexte der Felder → Pixel.
// Die Texte müssen so in seed/seed.json stehen.
const TEXT_GROESSEN: Record<string, number> = { Normal: 13, Größer: 15, Groß: 17, 'Sehr groß': 20 }
const TITEL_GROESSEN: Record<string, number> = { Größer: 18, Groß: 24, 'Sehr groß': 34 } // „Wie der Text": kein Eintrag
const farbwert = (wert: unknown): string | undefined => (typeof wert === 'string' && /^#[0-9a-f]{6}$/i.test(wert.trim()) ? wert.trim() : undefined)
// Helligkeit einer Farbe, 0 (schwarz) bis 255 (weiß)
const helligkeit = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
  return 0.299 * r + 0.587 * g + 0.114 * b
}

// Der Hintergrund ist derselbe Baukasten wie der der Bühne (Farbe, Farbverlauf, Bild). Ohne Farbe
// bleibt die Seite weiß. Ohne Textfarbe wird der Text auf dunklem Grund weiß, sonst schwarz.
function alsAussehen(daten: object | undefined): { aussehen?: Aussehen } {
  if (!daten) return {}
  const d = daten as Record<string, unknown>
  const art = GRUND_ARTEN[d.grund_art as keyof typeof GRUND_ARTEN] ?? 'farbe'
  const grund = farbwert(d.grund)
  const grund2 = farbwert(d.grund2) ?? grund
  const aus: Aussehen = {}
  if (grund && grund2) {
    const grundRichtung = GRUND_RICHTUNGEN[d.grund_richtung as keyof typeof GRUND_RICHTUNGEN] ?? STANDARD.grundRichtung
    aus.grund = grundCss({ grundArt: art, grund, grund2, grundRichtung })
  }
  const bild = art === 'bild' ? alsBild(d.grund_bild) : undefined
  if (bild) aus.grundBild = bild.src
  const text = farbwert(d.text_farbe)
  if (text) aus.text = text
  else if (grund && grund2 && !bild) {
    const mittel = art === 'verlauf' ? (helligkeit(grund) + helligkeit(grund2)) / 2 : helligkeit(grund)
    if (mittel <= 150) aus.text = '#ffffff'
  }
  const textPx = TEXT_GROESSEN[String(d.text_groesse)]
  if (textPx && textPx !== 13) aus.textPx = textPx
  // Überschriften bleiben größer als der Text, auch bei „Sehr groß" (20 px) mit „Größer" (18 px)
  const titelPx = TITEL_GROESSEN[String(d.titel_groesse)]
  if (titelPx) aus.titelPx = Math.max(titelPx, Math.round((textPx ?? 13) * 1.25))
  return Object.keys(aus).length ? { aussehen: aus } : {}
}

// Auszeichnungen aus dem Editor (Portable Text) → Schalter am Textstück.
const MARKEN: Record<string, keyof TextTeil> = { strong: 'fett', em: 'kursiv', underline: 'unter', 'strike-through': 'durch', code: 'code' }
// Nur Adressen, die ein Link sein dürfen: Web, Mail, Telefon, Seiten dieser Website.
const LINK_ERLAUBT = /^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i

type Span = { text?: string; marks?: string[] }
type MarkDef = { _key?: string; _type?: string; href?: string; blank?: boolean }
type Block = { style?: string; listItem?: string; children?: Span[]; markDefs?: MarkDef[] }
type Tabelle = { rows?: { cells?: { content?: Span[]; markDefs?: MarkDef[] }[] }[]; markDefs?: MarkDef[] }

// Textstücke mit ihren Auszeichnungen. Links nur zu erlaubten Adressen; die Definitionen
// stehen am Block — bei Tabellen an der Zelle oder an der ganzen Tabelle.
function alsTeile(stuecke: Span[] | undefined, defs: MarkDef[]): TextTeil[] {
  const links = new Map(defs.filter((m) => m._type === 'link' && m._key).map((m) => [m._key as string, m]))
  const teile: TextTeil[] = []
  for (const kind of stuecke ?? []) {
    if (!kind.text) continue
    const teil: TextTeil = { text: kind.text }
    for (const marke of kind.marks ?? []) {
      const schalter = MARKEN[marke]
      if (schalter) (teil as unknown as Record<string, unknown>)[schalter] = true
      const link = links.get(marke)
      const adresse = link?.href?.trim() ?? ''
      if (LINK_ERLAUBT.test(adresse)) {
        teil.link = adresse
        if (link?.blank || /^https?:/i.test(adresse)) teil.neuesFenster = true
      }
    }
    teile.push(teil)
  }
  // Zeilenumbrüche am Anfang und Ende eines Absatzes zeigt die Seite sonst als Leerzeilen
  // (white-space: pre-line) — etwa „Umschalt+Enter" vor der ersten Zeile im Editor.
  while (teile.length && !teile[0].text.replace(/^\s+/, '')) teile.shift()
  while (teile.length && !teile[teile.length - 1].text.replace(/\s+$/, '')) teile.pop()
  if (teile.length) {
    teile[0] = { ...teile[0], text: teile[0].text.replace(/^\s+/, '') }
    const l = teile.length - 1
    teile[l] = { ...teile[l], text: teile[l].text.replace(/\s+$/, '') }
  }
  return teile
}

// Rich Text aus dem Editor: Überschriften, Absätze, Zitate, Listen und Tabellen, mit fett, kursiv und Links.
// Andere Blöcke des Editors (Bilder, Einbettungen) zeigt die Seite nicht.
function alsText(bloecke: PortableTextBlock[] | undefined): Absatz[] {
  const absaetze: Absatz[] = []
  for (const roh of bloecke ?? []) {
    if (roh._type === 'table') {
      const tabelle = roh as unknown as Tabelle
      const zeilen = (tabelle.rows ?? [])
        .map((r) => (r.cells ?? []).map((c) => alsTeile(c.content, [...(c.markDefs ?? []), ...(tabelle.markDefs ?? [])])))
        .filter((zellen) => zellen.some((teile) => teile.some((t) => t.text.trim())))
      if (zeilen.length) absaetze.push({ art: 'tabelle', text: '', teile: [], zeilen })
      continue
    }
    if (roh._type !== 'block') continue
    const block = roh as Block
    const teile = alsTeile(block.children, block.markDefs ?? [])
    const inhalt = teile.map((t) => t.text).join('').trim()
    if (!inhalt) continue
    const stil = String(block.style ?? 'normal')
    const ueberschrift = /^h([1-6])$/.exec(stil)
    if (block.listItem) absaetze.push({ art: block.listItem === 'number' ? 'nummer' : 'punkt', text: inhalt, teile })
    else if (ueberschrift) absaetze.push({ art: 'h', stufe: Number(ueberschrift[1]) <= 2 ? 2 : 3, text: inhalt, teile })
    else absaetze.push({ art: stil === 'blockquote' ? 'zitat' : 'p', text: inhalt, teile })
  }
  return absaetze
}

// Vita und Work selection: ein fett oder kursiv gesetzter Projekttitel verlinkt von selbst auf das
// Projekt auf der Bühne. Verglichen wird ohne Groß- und Kleinschreibung und Satzzeichen
// („Bitte! Auto! Komm!." findet „Bitte! Auto! Komm!"). Ein im Editor gesetzter Link bleibt.
const schluessel = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '')
function verlinke(absaetze: Absatz[], projekte: Projekt[]): Absatz[] {
  const nachTitel = new Map(projekte.map((p) => [schluessel(p.titel), p.slug]))
  const teil = (t: TextTeil): TextTeil => {
    if (t.link || !(t.fett || t.kursiv)) return t
    const slug = nachTitel.get(schluessel(t.text))
    return slug ? { ...t, link: `/drehbuehne/${encodeURIComponent(slug)}` } : t
  }
  return absaetze.map((a) => ({ ...a, teile: a.teile.map(teil), zeilen: a.zeilen?.map((z) => z.map((zelle) => zelle.map(teil))) }))
}

// Übergang: Bis der Lebenslauf live ins Feld `lebenslauf` von About umgezogen ist
// (~/code/caro-sicherung/lebenslauf-umziehen.mjs), kommt er aus der alten Sammlung „Lebenslauf".
// Gibt es die Sammlung nicht mehr, bleibt es beim leeren Feld.
async function alterLebenslauf(): Promise<AlterLebenslauf | null> {
  try {
    const { entry } = await getEmDashEntry('lebenslauf' as never, 'lebenslauf')
    return (entry as { data?: AlterLebenslauf } | null)?.data ?? null
  } catch {
    return null
  }
}

// istAdmin: das Stellwerk gibt es nur für Admins, und nur wenn es im Eintrag „Bühne" eingeschaltet ist.
export async function ladeDaten(angemeldet: boolean, istAdmin = false): Promise<Daten> {
  const [projekte, begriffe, einstellungen, buehne, about, kontaktSeite, impressum] = await Promise.all([
    getEmDashCollection('projekte', { limit: 500 }),
    getTaxonomyTerms('category'),
    getSiteSettings(),
    // mit dem Startprojekt: ein Verweis auf ein Projekt, er steht nicht in `data`
    getEmDashEntry('buehne', 'drehbuehne', { references: { start_projekt: true } }),
    getEmDashEntry('seiten', 'about'),
    getEmDashEntry('seiten', 'kontakt'),
    getEmDashEntry('seiten', 'impressum'),
  ])

  const alleKategorien: KategorieEintrag[] = begriffe.map((b) => ({ id: b.slug, name: b.label }))
  // Leinwandbild je Kategorie: die Zeile nennt die Kategorie beim Namen — Groß-/Kleinschreibung
  // und Satzzeichen zählen nicht. Passt eine Zeile zu keiner Kategorie, bleibt sie ohne Wirkung.
  const gleich = (a: string, b: string) => schlicht(a) !== '' && schlicht(a) === schlicht(b)
  for (const zeile of buehne.entry?.data.leinwand_kategorien ?? []) {
    const kategorie = alleKategorien.find((k) => gleich(k.name, text(zeile?.kategorie)) || gleich(k.id, text(zeile?.kategorie)))
    const bild = alsBild(zeile?.bild)
    if (kategorie && bild && !kategorie.leinwand) kategorie.leinwand = bild.src
  }
  const letzte = alleKategorien.at(-1)?.id ?? ''

  // Reihenfolge auf der Bühne: kleine Zahl vorn. Ohne Zahl steht ein Projekt
  // ganz vorn — so landet ein neues Projekt von selbst an erster Stelle.
  const platz = (wert: number | undefined) => (typeof wert === 'number' && Number.isFinite(wert) ? wert : -Infinity)
  const geordnet = [...(projekte.entries ?? [])].sort((a, b) => platz(a.data.position) - platz(b.data.position))

  const liste: Projekt[] = []
  for (const eintrag of geordnet) {
    const d = eintrag.data
    const bilder = (d.bilder ?? []).map((z) => alsBild(z?.bild)).filter((b): b is Bild => Boolean(b))
    // Ohne Foto gibt es nichts, was auf der Bühne stehen könnte.
    if (bilder.length === 0) continue

    // Genau eine Seite der Bühne: die erste gewählte Kategorie, sonst die letzte der Liste.
    const gewaehlt = (d.terms?.category ?? []).map((t) => t.slug)
    const kategorie = alleKategorien.find((k) => gewaehlt.includes(k.id))?.id ?? letzte

    const jahr = text(d.jahr)
    const links = (d.links ?? [])
      .map((l) => ({ label: text(l?.label), url: text(l?.url) }))
      .filter((l) => l.label && l.url)

    // Beschreibung: das Rich-Text-Feld `content`; solange es leer ist, das alte Textfeld `beschreibung`.
    const reich = alsText(d.content)
    const beschreibung = reich.length ? reich.map((a) => a.text).filter(Boolean).join('\n\n') : text(d.beschreibung)

    liste.push({
      slug: eintrag.id,
      titel: text(d.title) || eintrag.id,
      rolle: text(d.rolle),
      jahr,
      jahrNum: jahrZahl(jahr, d.publishedAt),
      ort: text(d.ort),
      kategorie,
      farbe: FARBEN[text(d.farbe)] ?? FARBEN.Blau,
      blurb: beschreibung,
      ...(reich.length ? { text: reich } : {}),
      credits: text(d.credits)
        .split('\n')
        .map((z) => z.trim())
        .filter(Boolean),
      ...(links.length ? { links } : {}),
      // wie eingegeben; welche Vimeo- und YouTube-Links gehen, entscheidet src/data/video.ts
      ...(text(d.video) ? { video: text(d.video) } : {}),
      // angekreuzt: der Film bleibt aus der Übersicht und steht nur in der Projektansicht
      ...(d.video_nur_projekt ? { videoNurProjekt: true as const } : {}),
      ...(text(d.video_datei) ? { videoDatei: text(d.video_datei) } : {}),
      bilder,
      ...marke(eintrag),
    })
  }

  // Nur Kategorien mit Projekten bekommen eine Seite der Bühne.
  const kategorien = alleKategorien.filter((k) => liste.some((p) => p.kategorie === k.id))

  // Startprojekt (Bühne → „Startprojekt"): gilt nur, wenn es auf der Bühne steht — veröffentlicht und mit Foto.
  const startSlug = buehne.entry?.references?.start_projekt?.entries[0]?.id
  const start = liste.find((p) => p.slug === startSlug)?.slug

  // About: Porträt und Kurzvorstellung, darunter Vita (Feld `lebenslauf`) und Work selection (`werke`).
  const aboutDaten = about.entry?.data
  let lebenslauf = alsText(aboutDaten?.lebenslauf)
  if (lebenslauf.length === 0) {
    const alt = await alterLebenslauf()
    if (alt) lebenslauf = alsText(lebenslaufAlsText(alt, liste.map((p) => ({ titel: p.titel, slug: p.slug }))) as PortableTextBlock[])
  }
  const kontaktDaten = kontaktSeite.entry?.data
  const impressumDaten = impressum.entry?.data

  return {
    kategorien,
    projekte: liste,
    ...(start ? { start } : {}),
    kontakt: {
      name: einstellungen.title?.trim() || 'Carolin Pflüger',
      untertitel: einstellungen.tagline?.trim() ?? '',
      ...KONTAKT_FEST,
    },
    buehne: alsBuehne(buehne.entry?.data),
    angemeldet,
    stellwerk: istAdmin && Boolean(buehne.entry?.data.stellwerk),
    about: {
      titel: aboutDaten?.title?.trim() || 'About',
      bild: alsBild(aboutDaten?.bild),
      absaetze: alsText(aboutDaten?.content),
      lebenslauf: verlinke(lebenslauf, liste),
      werke: verlinke(alsText(aboutDaten?.werke), liste),
      ...alsAussehen(aboutDaten),
      ...marke(about.entry),
    },
    // Ohne eigenes Foto zeigt Kontakt das Porträt von About.
    kontaktSeite: {
      titel: kontaktDaten?.title?.trim() || 'Kontakt',
      bild: alsBild(kontaktDaten?.bild) ?? alsBild(aboutDaten?.bild),
      absaetze: alsText(kontaktDaten?.content),
      ...alsAussehen(kontaktDaten),
      ...marke(kontaktSeite.entry),
    },
    // Übergang: bis es den Eintrag „impressum" gibt, gilt das alte Feld `impressum` von About.
    impressum: {
      titel: impressumDaten?.title?.trim() || 'Impressum',
      absaetze: impressumDaten ? alsText(impressumDaten.content) : alsText((aboutDaten as { impressum?: PortableTextBlock[] } | undefined)?.impressum),
      ...alsAussehen(impressumDaten),
      ...marke(impressum.entry),
    },
  }
}
