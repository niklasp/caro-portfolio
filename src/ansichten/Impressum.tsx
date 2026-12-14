import { Kopf } from '../ui/Chrome'
import { IMPRESSUM } from '../data/projects'
import { feld, imAdmin } from '../data/bearbeiten'
import { Fliesstext, Rahmen, Vorschau, useTextSeite, useVorschau } from './Text'

// Impressum und Datenschutz (Seiten → impressum): der Text des Eintrags. Die Navigation führt von
// jeder Seite hierher, wie es das Gesetz verlangt.
const REF = IMPRESSUM.ref

export default function Impressum() {
  useTextSeite(IMPRESSUM.titel, REF)
  const vorschau = useVorschau([IMPRESSUM.absaetze])
  return (
    <Vorschau.Provider value={vorschau.zeige}>
      <Rahmen aussehen={IMPRESSUM.aussehen}>
        <Kopf />
        <div className="about-seite impressum-seite">
          <h1 {...feld(REF, 'title')}>
            {IMPRESSUM.titel}
          </h1>
          <Fliesstext absaetze={IMPRESSUM.absaetze} feldName="content" eintrag={REF} />
          {REF && IMPRESSUM.absaetze.length === 0 && <p {...imAdmin(REF, 'content')}>Noch kein Impressum. Hier klicken und im Admin schreiben.</p>}
        </div>
      </Rahmen>
      {vorschau.element}
    </Vorschau.Provider>
  )
}
