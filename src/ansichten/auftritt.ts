import { useLayoutEffect } from 'react'

// Auftritt der Textseiten (About, Kontakt, Impressum): die Blöcke steigen nacheinander auf.
// Was weiter unten steht, tritt erst auf, wenn es ins Fenster rollt. Wer weniger Bewegung
// eingestellt hat (prefers-reduced-motion) oder gerade bearbeitet, sieht die Seite sofort.

// Die Blöcke, die einzeln auftreten (dieselbe Liste steht in src/styles.css).
const BLOECKE = 'h1, h2, h3, p, img.about-portraet, .ll-zeile, li, blockquote, .kontakt-wege > a'
// Abstand von Block zu Block (ms)
const SCHRITT = 12

export function useAuftritt(bearbeitet: boolean) {
  // vor dem ersten Bild: sonst stünde die Seite kurz da und verschwände wieder
  useLayoutEffect(() => {
    const wurzel = document.querySelector<HTMLElement>('.about-seite')
    if (!wurzel || bearbeitet || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    wurzel.dataset.auftritt = ''
    const augen = new IntersectionObserver(
      (eintraege) => {
        const neu = eintraege.filter((e) => e.isIntersecting).sort((x, y) => x.boundingClientRect.top - y.boundingClientRect.top)
        neu.forEach((e, i) => {
          const el = e.target as HTMLElement
          // höchstens 16 Stufen: eine lange Seite wartet sonst zu lange auf ihre letzten Zeilen
          el.style.setProperty('--d', `${Math.min(i, 16) * SCHRITT}ms`)
          el.classList.add('da')
          augen.unobserve(el)
        })
      },
      { rootMargin: '0px 0px -6% 0px' },
    )
    wurzel.querySelectorAll(BLOECKE).forEach((el) => augen.observe(el))
    return () => augen.disconnect()
  }, [bearbeitet])
}
