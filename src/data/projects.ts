import type { DrehConfig } from '../ideas/drehWerte'

export interface Bild {
  src: string
  w: number
  h: number
  ar: number
}

// Verkleinerte Fotos laufen über den Bilddienst (`/_image?href=<Original>`).
// Antwortet er nicht, hilft das Original aus `href`.
export const originalVon = (src: string): string | null =>
  src.startsWith('/_image?') ? new URLSearchParams(src.slice(src.indexOf('?'))).get('href') : null

export interface ProjektLink {
  label: string
  url: string
}

// Die Seiten der Drehbühne — jede zeigt eine Kategorie (im Admin: „Kategorien", EmDashs eingebaute Taxonomie `category`).
export interface KategorieEintrag {
  id: string
  name: string
  leinwand?: string // eigenes Leinwandbild dieser Kategorie (Admin: Bühne → „Leinwand: Bild je Kategorie")
}
export type Kategorie = string

export interface Projekt {
  slug: string // zugleich der Permalink, z. B. lost-2025
  titel: string
  rolle: string
  jahr: string
  jahrNum: number
  ort: string
  kategorie: Kategorie
  farbe: string
  blurb: string // Beschreibung ohne Auszeichnung, Absätze durch eine Leerzeile getrennt (Suchmaschinen, Vorschau)
  text?: Absatz[] // Beschreibung aus dem Rich-Text-Feld; ohne sie zeigt die Bühne `blurb`
  credits: string[]
  links?: ProjektLink[]
  video?: string
  videoNurProjekt?: true // der Film läuft nicht hinter der Bühne, nur als Kachel der Projektansicht
  videoDatei?: string
  bilder: Bild[]
  ref?: string // nur im Bearbeitungsmodus: EmDashs Marke für diesen Eintrag (src/data/bearbeiten.ts)
}

export interface Kontakt {
  name: string
  untertitel: string
  adresse: string[]
  email: string
  telefon: string
  instagram: string
}

// Ein Stück Fließtext mit seiner Auszeichnung aus dem Editor.
export interface TextTeil {
  text: string
  fett?: true
  kursiv?: true
  unter?: true
  durch?: true
  code?: true
  link?: string
  neuesFenster?: true
}

// Ein Absatz aus dem Rich Text: Überschrift, Absatz, Zitat, Listenpunkt oder Tabelle.
// `text` ist der Inhalt ohne Auszeichnung (leer bei Tabellen).
export interface Absatz {
  art: 'h' | 'p' | 'zitat' | 'punkt' | 'nummer' | 'tabelle'
  // Überschrift: 2 = Abschnitt mit Linie darunter (H1, H2 im Editor), 3 = klein und kursiv (H3 bis H6)
  stufe?: 2 | 3
  text: string
  teile: TextTeil[]
  // Tabelle: Zeilen → Zellen → Textstücke
  zeilen?: TextTeil[][][]
}

// Aussehen einer Textseite, aus ihren Feldern „Hintergrund der Seite", „Textfarbe" und den Größen.
// Was fehlt, bleibt beim Standard: weißer Grund, schwarzer Text, 13 px.
export interface Aussehen {
  grund?: string // Hintergrund als CSS: eine Farbe oder ein Verlauf
  grundBild?: string // Adresse eines Hintergrundbilds; es liegt über `grund`
  text?: string // Textfarbe, #rrggbb
  textPx?: number // Größe des Fließtexts
  titelPx?: number // Größe der Überschriften (H1, H2); ohne: wie der Text. Die kleinen (H3) wachsen ein Stück mit.
}

// Eine Seite aus „Seiten" (Kontakt, Impressum): Titel, Foto, Text.
export interface TextSeite {
  titel: string
  bild?: Bild
  absaetze: Absatz[]
  aussehen?: Aussehen
  // Marke des Eintrags für den Bearbeitungsmodus (sonst leer)
  ref?: string
}

// Die Seite About (Seiten → about): Porträt und Kurzvorstellung, darunter Vita und Work selection.
export interface AboutSeite extends TextSeite {
  lebenslauf: Absatz[]
  werke: Absatz[]
}

// Alles, was die Seite aus dem CMS braucht. Der Server (src/cms/daten.ts) baut
// es aus EmDash und legt es als JSON in die Seite (src/layouts/Seite.astro).
export interface Daten {
  kategorien: KategorieEintrag[]
  projekte: Projekt[]
  // Slug des Startprojekts (Admin: Bühne → „Startprojekt"); ohne: das erste Projekt der ersten Kategorie
  start?: string
  kontakt: Kontakt
  buehne: Partial<DrehConfig>
  about: AboutSeite
  kontaktSeite: TextSeite
  impressum: TextSeite
  // Im Admin angemeldet: nur dann erscheint das Stellwerk auf der Bühne.
  angemeldet: boolean
  // Stellwerk-Panel zeigen: nur Admins, und nur wenn im Eintrag „Bühne" eingeschaltet
  stellwerk: boolean
}

// Die Drehbühne baut ihre Listen schon beim Laden des Moduls — deshalb liest
// dieses Modul das JSON synchron, bevor React überhaupt startet.
const lies = (): Daten => JSON.parse(document.getElementById('caro-daten')!.textContent!)

const DATEN = lies()

export const KATEGORIEN: KategorieEintrag[] = DATEN.kategorien
export const PROJEKTE: Projekt[] = DATEN.projekte
export const KONTAKT: Kontakt = DATEN.kontakt
export const BUEHNE: Partial<DrehConfig> = DATEN.buehne
export const ABOUT: AboutSeite = DATEN.about
export const KONTAKT_SEITE: TextSeite = DATEN.kontaktSeite
export const IMPRESSUM: TextSeite = DATEN.impressum
export const ANGEMELDET: boolean = DATEN.angemeldet
export const STELLWERK: boolean = DATEN.stellwerk

export const permalink = (p: Projekt): string => p.slug
export const findByPermalink = (link: string | null | undefined): Projekt | undefined =>
  PROJEKTE.find((p) => p.slug === link)

// Das Startprojekt aus dem Admin: mit ihm beginnt die Bühne, wenn kein Projekt in der Adresse steht.
export const START: Projekt | undefined = findByPermalink(DATEN.start)

export const byKategorie = (k: Kategorie): Projekt[] => PROJEKTE.filter((p) => p.kategorie === k)
