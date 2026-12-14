import { Kopf } from '../ui/Chrome'
import { ABOUT } from '../data/projects'
import { feld, imAdmin } from '../data/bearbeiten'
import { Fliesstext, Rahmen, Vorschau, original, useTextSeite, useVorschau } from './Text'

// About — ein CMS-Eintrag (Seiten → about) in drei Teilen: Porträt und Kurzvorstellung nebeneinander,
// darunter Vita (Feld `lebenslauf`) und Work selection (`werke`). Alles Rich Text; Tabellen stehen
// als Zeilen mit fester Jahresspalte.

// Nur im Bearbeitungsmodus gesetzt: EmDashs Marke für den Eintrag (src/data/bearbeiten.ts).
const REF = ABOUT.ref

export default function About() {
  useTextSeite(ABOUT.titel, REF)
  const vorschau = useVorschau([ABOUT.lebenslauf, ABOUT.werke])

  const mitBild = Boolean(ABOUT.bild || REF)
  return (
    <Vorschau.Provider value={vorschau.zeige}>
      <Rahmen aussehen={ABOUT.aussehen}>
        <Kopf />
        <div className="about-seite">
          <h2>
            <span {...feld(REF, 'title')}>{ABOUT.titel}</span>
          </h2>
          <section className={mitBild ? 'about-intro mit-bild' : 'about-intro'}>
            {ABOUT.bild ? (
              <img
                className="about-portraet"
                src={ABOUT.bild.src}
                width={ABOUT.bild.w}
                height={ABOUT.bild.h}
                alt="Carolin Pflüger"
                {...feld(REF, 'bild')}
                onError={original}
              />
            ) : (
              REF && (
                <div className="about-portraet leer" {...imAdmin(REF, 'bild')}>
                  Porträt: hier klicken und im Admin hochladen
                </div>
              )
            )}
            <div className="about-text">
              <Fliesstext absaetze={ABOUT.absaetze} feldName="content" eintrag={REF} />
              {REF && ABOUT.absaetze.length === 0 && <p {...imAdmin(REF, 'content')}>Noch keine Kurzvorstellung. Hier klicken und im Admin schreiben.</p>}
            </div>
          </section>

          {/* id „lebenslauf": /lebenslauf führt hierher */}
          {(ABOUT.lebenslauf.length > 0 || REF) && (
            <section className="about-ll about-vita" id="lebenslauf">
              <h2>Vita</h2>
              <Fliesstext absaetze={ABOUT.lebenslauf} feldName="lebenslauf" eintrag={REF} />
              {REF && ABOUT.lebenslauf.length === 0 && <p {...imAdmin(REF, 'lebenslauf')}>Noch keine Vita. Hier klicken und im Admin schreiben.</p>}
            </section>
          )}

          {(ABOUT.werke.length > 0 || REF) && (
            <section className="about-ll about-werke" id="work-selection">
              <h2>Work selection</h2>
              <Fliesstext absaetze={ABOUT.werke} feldName="werke" eintrag={REF} />
              {REF && ABOUT.werke.length === 0 && <p {...imAdmin(REF, 'werke')}>Noch keine Arbeiten. Hier klicken und im Admin schreiben.</p>}
            </section>
          )}
        </div>
      </Rahmen>
      {vorschau.element}
    </Vorschau.Provider>
  )
}
