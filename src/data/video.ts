// Filme von Vimeo und YouTube als Einbettung, die von selbst und stumm abspielt.
//
// Browser spielen ein Video nur dann ohne Klick ab, wenn es stumm ist; auf dem iPhone muss es
// zudem in der Seite bleiben dürfen (playsinline) und der Rahmen braucht allow="autoplay".
// Beide Dienste bekommen deshalb: stumm, automatisch, in Schleife, ohne Bedienelemente.
//
// Erkannt wird jede Form, die man beim Teilen kopiert:
//   Vimeo:   vimeo.com/123, vimeo.com/123?fl=pl&fe=sh, vimeo.com/123/abcdef (privater Link),
//            player.vimeo.com/video/123?h=abcdef, vimeo.com/channels/…/123, …/showcase/…/video/123
//   YouTube: youtube.com/watch?v=ID, youtu.be/ID, youtube.com/shorts/ID, …/embed/ID, …/live/ID,
//            m.youtube.com, music.youtube.com, youtube-nocookie.com
// Andere Adressen ergeben keine Einbettung (null) — lieber kein Film als ein leerer Rahmen.

export interface Einbettung {
  dienst: 'vimeo' | 'youtube'
  // Hintergrund über der Bühne: stumm, automatisch, in Schleife, ohne Bedienelemente
  src: string
  // Player in der Projektansicht: startet ebenfalls stumm, aber mit Bedienelementen — Ton per Klick
  player: string
  // Seitenverhältnis (Breite / Höhe), bis das echte bekannt ist
  ar: number
  // Vimeo nennt das echte Format per oEmbed (darf der Browser abfragen). YouTube nennt dort
  // immer 16:9, auch für Shorts — die erkennt man an der Adresse.
  oembed?: string
}

const alsUrl = (adresse: string): URL | null => {
  try {
    return new URL(/^https?:\/\//i.test(adresse) ? adresse : `https://${adresse}`)
  } catch {
    return null
  }
}

export function videoEinbettung(adresse: string | undefined): Einbettung | null {
  const url = alsUrl((adresse ?? '').trim())
  if (!url) return null
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, '')

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = url.pathname.match(/\/(\d+)(?:\/([0-9a-f]+))?\/?$/i)
    if (!m) return null
    // background=1 (ohne Bedienelemente) wirkt nur bei bezahlten Vimeo-Konten; title/byline/portrait=0
    // blenden Titel, Name und Bild auch bei kostenlosen aus. Stumm und automatisch geht bei beiden.
    const p = new URLSearchParams({ background: '1', autoplay: '1', muted: '1', loop: '1', playsinline: '1', title: '0', byline: '0', portrait: '0', dnt: '1' })
    const h = m[2] ?? url.searchParams.get('h') // Hash privater Links
    if (h) p.set('h', h)
    const seite = `https://vimeo.com/${m[1]}${h ? `/${h}` : ''}`
    const sp = new URLSearchParams({ autoplay: '1', muted: '1', playsinline: '1', title: '0', byline: '0', portrait: '0', dnt: '1' })
    if (h) sp.set('h', h)
    return {
      dienst: 'vimeo',
      src: `https://player.vimeo.com/video/${m[1]}?${p}`,
      player: `https://player.vimeo.com/video/${m[1]}?${sp}`,
      ar: 16 / 9,
      oembed: `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(seite)}`,
    }
  }

  if (host === 'youtube.com' || host === 'youtube-nocookie.com' || host === 'youtu.be') {
    const id =
      host === 'youtu.be'
        ? url.pathname.split('/')[1]
        : (url.searchParams.get('v') ?? url.pathname.match(/^\/(?:embed|shorts|live|v)\/([^/?#]+)/)?.[1])
    if (!id || !/^[\w-]{11}$/.test(id)) return null
    // loop braucht bei YouTube die eigene ID als Playlist.
    const p = new URLSearchParams({ autoplay: '1', mute: '1', loop: '1', playlist: id, controls: '0', playsinline: '1', rel: '0', modestbranding: '1', disablekb: '1', iv_load_policy: '3' })
    const hochkant = /^\/shorts\//.test(url.pathname)
    const sp = new URLSearchParams({ autoplay: '1', mute: '1', playsinline: '1', rel: '0', modestbranding: '1', iv_load_policy: '3' })
    return {
      dienst: 'youtube',
      src: `https://www.youtube-nocookie.com/embed/${id}?${p}`,
      player: `https://www.youtube-nocookie.com/embed/${id}?${sp}`,
      ar: hochkant ? 9 / 16 : 16 / 9,
    }
  }

  return null
}
