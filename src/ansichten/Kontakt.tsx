import { Kopf } from '../ui/Chrome'
import { KONTAKT, KONTAKT_SEITE } from '../data/projects'
import { feld } from '../data/bearbeiten'
import { Fliesstext, Rahmen, Vorschau, original, useTextSeite, useVorschau } from './Text'

// Kontakt (Seiten → kontakt): ein Foto, daneben E-Mail und Instagram, darunter ein optionaler Text.
// E-Mail und Instagram sind fest (src/data/kontakt.ts). Ohne eigenes Foto steht das Porträt von About da.
const REF = KONTAKT_SEITE.ref

export default function Kontakt() {
  useTextSeite(KONTAKT_SEITE.titel, REF)
  const vorschau = useVorschau([KONTAKT_SEITE.absaetze])
  const bild = KONTAKT_SEITE.bild
  return (
    <Vorschau.Provider value={vorschau.zeige}>
      <Rahmen aussehen={KONTAKT_SEITE.aussehen}>
        <Kopf />
        <div className="about-seite kontakt-seite">
          <h1 {...feld(REF, 'title')}>
            {KONTAKT_SEITE.titel}
          </h1>
          <section className={bild ? 'about-intro mit-bild' : 'about-intro'}>
            {bild && (
              <img
                className="about-portraet"
                src={bild.src}
                width={bild.w}
                height={bild.h}
                alt="Carolin Pflüger"
                {...feld(REF, 'bild')}
                onError={original}
              />
            )}
            <div className="kontakt-wege">
              <a className="kontakt-mail" href={`mailto:${KONTAKT.email}`}>
                {KONTAKT.email}
              </a>
              {KONTAKT.instagram && (
                <a href={KONTAKT.instagram} target="_blank" rel="noreferrer me">
                  Instagram <span aria-hidden="true">↗</span>
                </a>
              )}
              <div className="about-text">
                <Fliesstext absaetze={KONTAKT_SEITE.absaetze} feldName="content" eintrag={REF} />
              </div>
            </div>
          </section>
        </div>
      </Rahmen>
      {vorschau.element}
    </Vorschau.Provider>
  )
}
