// Läuft um EmDash herum (middleware.outer in astro.config.mjs) und sieht die fertige Antwort.
//
// Cloudflare fügt von sich aus sein Web-Analytics-Skript in jede HTML-Seite der Domain ein, auch in
// den Admin und für Angemeldete; das Abschalten in den Web-Analytics-Regeln greift nicht. Mit
// `no-transform` lässt Cloudflare die Seite unverändert. Gezählt wird dann nur über das Skript, das
// src/layouts/Seite.astro selbst setzt: auf carolinpflueger.de, für Besucher, die nicht angemeldet sind.
import { defineMiddleware } from 'astro:middleware'

export const onRequest = defineMiddleware(async (_kontext, next) => {
  const antwort = await next()
  if (!antwort.headers.get('content-type')?.includes('text/html')) return antwort
  const bisher = antwort.headers.get('cache-control')
  if (bisher?.includes('no-transform')) return antwort
  const wert = bisher ? `${bisher}, no-transform` : 'no-transform'
  try {
    antwort.headers.set('cache-control', wert)
    return antwort
  } catch {
    // unveränderliche Kopfzeilen (etwa aus fetch): einmal neu verpacken
    const neu = new Response(antwort.body, antwort)
    neu.headers.set('cache-control', wert)
    return neu
  }
})
