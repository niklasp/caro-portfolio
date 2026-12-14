This is an EmDash site -- a CMS built on Astro with a full admin UI. It is the portfolio of Carolin Pflüger (stage and costume designer): one page, a 3D revolving stage ("Drehbühne") built with React and three.js, fed from the CMS.

## Commands

```bash
npm run dev           # Start the Astro dev server (needs Node >= 22.23.4, see .nvmrc)
npm run build         # Production build for Cloudflare Workers
npm run typecheck     # astro check
npx emdash types      # Regenerate TypeScript types from a running site
```

To update EmDash: `npx upgrade-emdash@latest` (moves `emdash` and `@emdash-cms/cloudflare` together, they must match exactly, and refreshes the skills), then work through `.emdash/UPGRADE.md`. `@emdash-cms/cloudflare` pins `@cloudflare/kumo` to one exact version, so no blanket `npm update`. Nearly every release migrates the live D1 on the first request after the deploy: save a restore point first (`npx wrangler d1 time-travel info caro-portfolio`, kept in `~/code/caro-sicherung/`), then check pages, a `/_image` photo and the admin on live. Last update: 1.7.1 on 14 Dec 2026.

The admin UI is at `http://localhost:4321/_emdash/admin`; `/admin` redirects there (`src/pages/admin/[...pfad].astro`), because EmDash's own path cannot be changed. Locally, `http://localhost:4321/_emdash/api/setup/dev-bypass?redirect=/_emdash/admin` signs you in as a dev admin without a passkey and applies the seed on a fresh database.

Local data (D1 database, R2 media) lives in `.wrangler/`. Delete that folder to start from an empty database; the next dev-bypass or setup wizard run applies `seed/seed.json` again.

## Key Files

| File                                    | Purpose                                                                                      |
| --------------------------------------- | -------------------------------------------------------------------------------------------- |
| `astro.config.mjs`                      | Astro config with `emdash()` integration, D1 database, and R2 storage                         |
| `wrangler.jsonc`                        | Cloudflare bindings (`DB`, `MEDIA`), Durable Object, cron trigger, the custom domains carolinpflueger.de and www (workers.dev stays on) |
| `src/live.config.ts`, `src/worker.ts`   | EmDash loader registration and Worker entry (boilerplate -- don't modify)                     |
| `seed/seed.json`                        | Schema + initial content (collections, fields, categories, the 14 projects, stage settings)  |
| `emdash-env.d.ts`                       | Generated types for collections (auto-regenerated on dev server start)                        |
| `src/cms/daten.ts`                      | Server side: queries EmDash and shapes the data for the stage                                 |
| `src/layouts/Seite.astro`               | Page shell: SEO tags, EmDash wiring, the data as inline JSON, the React island                |
| `src/pages/`                            | Astro pages -- all server-rendered                                                            |
| `src/data/projects.ts`                  | Client side: reads the inline JSON synchronously at module load                               |
| `src/data/bearbeiten.ts`                | Client side: EmDash's edit mode on the React island (edit marks, key guard, admin link)       |
| `src/ideas/Drehbuehne.tsx`              | The stage (React + three.js)                                                                  |
| `src/ideas/drehWerte.ts`, `drehConfig.ts` | Stage settings: value lists and defaults (browser-free), and the "Stellwerk" try-out panel |
| `src/cms/vorschau.ts`, `src/cms/adresse.ts` | Link-preview images (`og:image`), description shortening, the public base URL              |
| `src/pages/sitemap.xml.ts`              | The sitemap (replaces EmDash's own)                                                            |

## Skills

Agent skills are in `.agents/skills/`. Load them when working on specific tasks:

- **building-emdash-site** -- Querying content, schema design, seed files, site features. Start here.
- **creating-plugins** -- Building EmDash plugins.
- **emdash-cli** -- CLI commands for content management, seeding, type generation.

## Documentation

The EmDash docs are available as an MCP server at `https://docs.emdashcms.com/mcp` (configured in `.mcp.json`). When you need to verify an API, hook, config option, field type, or pattern, call `search_docs` against the live documentation rather than relying on training-data recall.

## Rules

- All content pages must be server-rendered (`output: "server"`). No `getStaticPaths()` for CMS content.
- Image fields are objects, not strings. Media-library images have no `src`; `src/cms/daten.ts` builds the URL from `meta.storageKey`.
- Every photo becomes a WebGL texture. Uploads wider than 1600 px are requested through `/_image?href=…&w=1600&f=webp` (Cloudflare Images binding, added by the adapter); smaller ones are used as uploaded. If the resized request fails, the browser loads the original (`originalVon` in `src/data/projects.ts`). Uploads are capped at 20 MB (`maxUploadSize` in `astro.config.mjs`), the largest file the Images binding accepts.
- `entry.id` is the slug (for URLs). `entry.data.id` is the database ULID (for API calls).
- Taxonomy names in queries must match the seed's `"name"` field exactly (`"category"`).
- Editing `seed/seed.json` does not change a database that is already set up. Change the schema there through the admin (Content Types) or the CLI, and keep the seed in step for new installs.

## How the site is put together

Every page is an Astro page that loads the CMS data on the server (`ladeDaten()`), writes the head tags, and mounts one React island (`src/Wurzel.tsx`, `client:only`). The island routes in the browser with React Router, so turning the stage from project to project does not reload the page.

The stage builds its project lists when its module loads, before React renders. Island props would arrive too late, so the layout writes the data as `<script type="application/json" id="caro-daten">` and `src/data/projects.ts` reads it synchronously. Keep that script element before the island.

| Page             | Path                    | What it shows                                              |
| ---------------- | ----------------------- | ---------------------------------------------------------- |
| Stage            | `/`, `/drehbuehne`      | The Drehbühne with the start project in front (`buehne` field `start_projekt`; empty: first project of the first category) |
| Stage on project | `/drehbuehne/<slug>`    | The Drehbühne turned to that project; 404 for unknown slugs |
| About            | `/about`                | The Seiten entry `about`: portrait and intro side by side, then Vita (`#lebenslauf`) and Work selection (`#work-selection`) |
| Kontakt          | `/kontakt`              | The Seiten entry `kontakt`: a photo, beside it email and Instagram, below an optional text |
| Impressum        | `/impressum`            | The Seiten entry `impressum`: Impressum and Datenschutzerklärung |
| (old Lebenslauf) | `/lebenslauf`           | 301 to `/about#lebenslauf`                                 |

## Schema

- `projekte` collection: `title`, `rolle`, `jahr` (display text such as "seit 2021"), `ort`, `farbe` (Blau, Orange, Magenta, Pink), `position` (order on the stage: small number in front, empty = very front), `content` (the description as rich text: paragraphs, bold, italic, links, lists, quotes; rendered with `Fliesstext` inside `.db-blurb`), `beschreibung` (the old plain-text description; shown only while `content` is empty, with its line breaks and blank lines kept), `credits` (one line per credit), `bilder` (repeater of media-library images), `links` (repeater of label + URL), `video` (a Vimeo or YouTube link in any shared form; `src/data/video.ts` turns it into a muted, autoplaying, looping embed above the stage that fades in only once the player reports it is playing, shown only while `video_datei` is empty; in the project view the film is the first tile of the photo grid, a player with controls laid exactly over that grid cell (`rasterFormate`, `FilmKachel`)), `video_nur_projekt` (checkbox "Video nicht groß hinter der Bühne zeigen": ticked, the film stays out of the overview and is only the tile in the project view; empty or unticked, it plays above the stage as before), `video_datei` (path or URL of an mp4 projected on the stage screen). The slug is the permalink (`lost-2025`). `Projekt.blurb` is the description as plain text (meta description, JSON-LD, `.ohne-skript`), `Projekt.text` the rich text. On a wide window a long description scrolls inside its panel (`max-height` on `.db-beschreibung`; `data-mehr` fades the lower edge while more text follows). `~/code/caro-sicherung/beschreibung-umziehen.mjs` moves the plain texts into `content` on a running site, character for character and never through Markdown (Carolin uses `*`, `**` as footnote marks); projects with an unpublished draft get the text in the draft and are not published.
- Taxonomy `category`, labelled "Kategorien": each term is one side of the stage, in the order of the term list. A project sits on the side of its first category; without a category it goes to the last one. Categories without projects get no side.
- `seiten` collection, three entries that share its fields (each field label says which page uses it):
  - `about`: `title`, `bild` (the portrait, left of the intro), `content` (the intro), `lebenslauf` (labelled "Vita": a table with the year column), `werke` ("Work selection": each year as a heading, one paragraph per work).
  - `kontakt`: `title`, `bild` (while empty, About's portrait is shown), `content` (optional text under email and Instagram). Email and Instagram are fixed in `src/data/kontakt.ts`.
  - `impressum`: `title`, `content` (Impressum and Datenschutzerklärung). While the entry is missing, the page falls back to the old About field `impressum`.
  Each of the three entries also has its own look, all optional (`alsAussehen` in `src/cms/daten.ts`, `Rahmen` in `src/ansichten/Text.tsx`, `.textseite` in `src/styles.css`): `grund_art`, `grund`, `grund2`, `grund_richtung`, `grund_bild` (the same background kit as the stage: colour, gradient or image, drawn as a fixed layer behind the page), `text_farbe` (empty: black, or white on a dark background colour; over an image it stays black), `text_groesse` (Normal 13 px, Größer 15, Groß 17, Sehr groß 20; the year column scales along) and `titel_groesse` (H1/H2: Wie der Text, Größer 18 px, Groß 24, Sehr groß 34; H3, the years in Work selection and the sections of the Impressum, grows 40 % of the way). With every field empty the page is white with black 13 px text. `Seite.astro` paints the background before React starts (`grundVorab`), so a dark page does not flash white.
  The blocks of the three pages rise in one after another when they enter the window (`src/ansichten/auftritt.ts`, `[data-auftritt]` in `src/styles.css`): 12 ms apart, 0.26 s each. Not under `prefers-reduced-motion` and not in edit mode.
  The nav ("About", "Kontakt", "Impressum" in `src/ui/Chrome.tsx`) reaches all three from every page; the "Bald hier" placeholder shows none of them. The old About fields `lebenslauf_pdf` and `impressum` are gone (deleted on live 30 Nov 2026). The seed carries Carolin's Vita and Work selection (from her document of 30 Nov 2026) and a draft Impressum; `~/code/caro-sicherung/seiten-umbau.mjs` writes these into a running site, creates `kontakt` and `impressum`, and backs up About first (add the field `werke` with `felder-nachziehen.mjs` before).
- In Vita and Work selection, a bold or italic project title links to the project by itself (`verlinke` in `src/cms/daten.ts`, matched ignoring case and punctuation); a link set in the editor wins.
- Rendered are headings (H1/H2 as a section heading, H3–H6 small italic; in Work selection upright), paragraphs, quotes, lists and tables, with bold, italic, underline, strike-through and links (`alsText` in `src/cms/daten.ts`, `src/ansichten/Text.tsx`). Images and embeds inside the text are not shown. A table row is drawn like the old Lebenslauf: the first cell in a fixed 84 px year column, the rest beside it; stored column widths are ignored. In the editor, Tab in the last cell adds a row. A link to `/drehbuehne/<slug>` opens without reload and shows the project's main photo at the mouse.
- The Lebenslauf used to be its own collection `lebenslauf` with one repeater per section. `src/cms/lebenslaufText.ts` turns those rows into the Portable Text above (one table per section, work titles bold italic, linked to their project). The site, the seed and `~/code/caro-sicherung/lebenslauf-umziehen.mjs` all use it. While the `lebenslauf` field is empty, `ladeDaten()` falls back to the old collection if it still exists. Live still has it until the move script runs there.
- `buehne` collection: one entry with the slug `drehbuehne` holding the stage settings (background, screen, light, blocks, LED ticker, motion). Field slugs are the snake_case form of the keys in `DrehConfig`; select options are the labels from `src/ideas/drehWerte.ts`. This collection has no drafts: saving applies at once. Three things are not plain values: the images (`leinwand_bild`, `grund_bild`), `leinwand_kategorien`, a repeater of category name + image that gives each category its own stage picture, and `start_projekt` ("Startprojekt"), a reference field with a picker for one project from any category. The stage opens on that project when the address names none (`/`, `/drehbuehne`, the name link from the text pages); `/drehbuehne/<slug>` still wins. A reference is not in `data`: `ladeDaten()` asks for it (`references: { start_projekt: true }`) and passes the slug as `Daten.start` (`START` in `src/data/projects.ts`), outside `DrehConfig`, so the Stellwerk does not know it. A pick that is unpublished or has no photo counts as empty.
- Site settings: `title` is the name in the header, `tagline` the line under the name in the opening animation.

A project appears on the stage once it is published and has at least one photo.

The seed holds the full content: 16 projects with 147 photos. The photos of twelve projects are Carolin's delivery of 20 Nov 2026 as web-sized copies (at most 1600 px wide) in `seed/fotos/`; the seed fetches them, and the 19 older photos, from GitHub by commit. A photo whose download fails during seeding is left out without an error, so count the photos afterwards (147).

## Search engines and link previews

`src/layouts/Seite.astro` writes the head for every page. EmDash's `EmDashHead` emits description, canonical, Open Graph, Twitter card and the WebSite JSON-LD. The layout adds:

- `og:locale`, the image size and alt text, and `theme-color`;
- the favicon `public/favicon.svg` (only while Settings → Website-Identität has none) and `public/apple-touch-icon.png`. Both are placeholders drawn from the stage.
- a Person JSON-LD for Carolin. Project pages add a CreativeWork; About adds a ProfilePage.

The preview image (`og:image`) is chosen as follows:

- A project uses its main photo, fetched through `/_image?…&w=1200&f=jpeg`. Some platforms show no WebP and no 20 MB originals. The Images binding does not crop (`fit=cover` is ignored), so the photo keeps its proportions.
- About uses the portrait.
- Everything else uses Settings → SEO "Standardbild für soziale Medien". While that is empty, it uses `public/og-carolin-pflueger.jpg` (1200×630: the stage with Carolin's name, a screenshot of the site). Renew that screenshot when the stage looks very different.

`/drehbuehne` shows the same as `/` and points its canonical there.

Absolute URLs (canonical, `og:url`, images, sitemap) use Settings → Allgemein "Website-URL" (button "Domain ändern") when set, otherwise the requested host (`basisAdresse()`). After the move to the custom domain, enter it there.

The island renders only in the browser. So each page also carries its content as plain HTML in `.ohne-skript`, the slot of `Seite.astro`: name, project list with links, project text, the About text. This is for crawlers without JavaScript; browsers hide it (`display: none`, shown under `<noscript>`). It must mirror what the page shows.

`src/pages/sitemap.xml.ts` lists `/`, `/about`, `/kontakt`, `/impressum` and every project on the stage, with its photos for image search. EmDash's own sitemap would only list collections with SEO fields and does not know the stage URLs; it steps aside when the project has its own `sitemap.xml`. `robots.txt` stays EmDash's.

While the site is in staging (Settings → Allgemein → "Website-Status"), EmDash puts `noindex` on every page, and `Seite.astro` shows visitors who are not signed in only a "Bald hier" page (name, tagline, email, Instagram, on the stage background colour) instead of the site: no inline data, no visitor counting. Signed-in users see the full site. "Live schalten" in the admin opens it to everyone without a deploy. The sitemap still lists the URLs.

## Admin

`admin.hiddenNavItems` in `astro.config.mjs` hides the built-in sections this site does not use (calendar, comments, menus, redirects, widgets, sections, bylines, import). The pages stay reachable by URL. A one-page guide for Carolin is in `docs/kurzanleitung-admin.pdf` (source: the `.html` next to it, printed to PDF with Chrome).

Colour fields have a colour picker. EmDash has no colour field type; the colours are `#rrggbb` strings. The native plugin `src/plugins/farbwahl.ts` (editor: `farbwahl-admin.tsx`, React with the admin's Kumo components) replaces the editor of every field that carries `"widget": "farbwahl:farbe"` in the seed: a swatch that opens the browser's picker, and the hex value beside it; empty means "default". It is its own plugin because an `adminEntry` switches a plugin to React admin and would turn off the Block Kit card of `besucher`. `felder-nachziehen.mjs` sets the widget on fields that already exist.

## Visitor numbers

Cloudflare Web Analytics counts visits without cookies. `src/layouts/Seite.astro` adds its script only on carolinpflueger.de and only for visitors who are not signed in, so Carolin's own visits and the workers.dev address are not counted. The script carries the site's public token. Cloudflare would also inject the same script into every HTML page of the zone by itself (admin and signed-in visits included); the zone's Web Analytics rule and the site's `auto_install: false` do not stop that. So `src/aussen.ts` (EmDash `middleware.outer` in `astro.config.mjs`) adds `no-transform` to the `Cache-Control` of every HTML response, which keeps Cloudflare from changing the page.

The native plugin `src/plugins/besucher.ts` (registered under `plugins` in `astro.config.mjs`) puts the card "Besucher" on the admin dashboard. It shows visits and page views for 7 and 30 days with the week before, a bar chart per day, the most viewed pages (projects under their title), where visits came from ("Herkunft": the referring site, known ones under their name such as Instagram, `herkunftVon`; no referrer shows as "Direkt oder unbekannt") and countries. Cloudflare samples the page loads (currently about one in ten) and scales up, so the numbers come out as multiples of 10. It reads the numbers from Cloudflare's GraphQL API (`rumPageloadEventsAdaptiveGroups`, site tag in the file) with the Worker secret `CF_ANALYTICS_TOKEN`, an API token with only Account Analytics: Read. It keeps the numbers for 10 minutes. Without the secret (for example locally) the card says it is not set up. The Datenschutzerklärung must mention Cloudflare Web Analytics.

## Email and sign-in

The admin sends sign-in links and invites through Cloudflare Email Sending: the `cloudflareEmail()` plugin in `astro.config.mjs`, the `send_email` binding `EMAIL` in `wrangler.jsonc`, sender `noreply@carolinpflueger.de`. The domain is onboarded for Email Sending (records on `cf-bounce.carolinpflueger.de`; Carolin's mailbox stays at Strato, root MX unchanged). On the Workers free plan Cloudflare delivers only to addresses verified in the Cloudflare account (`wrangler email routing addresses list`); an unverified address gets no mail. Each admin needs a verified address.

Passkeys and sessions belong to one address. Passkeys made on the workers.dev address do not work on carolinpflueger.de: sign in there with an email link once, then add a passkey under Settings → Security.

## Edit mode on the site

Signed-in editors see EmDash's toolbar on the site. Its "Bearbeitungsmodus" switch makes everything clickable that carries a `data-emdash-ref` attribute. The pages are a React island, so the server passes each entry's mark through the inline JSON (`ref`, only in edit mode; visitors get none) and `feld(ref, '<cms field>')` from `src/data/bearbeiten.ts` puts it on the element.

- The toolbar saves the element's whole text. An element with a mark must show exactly one stored field, nothing else.
- One-line texts (project title, role, year, place, page titles) and the old plain-text project description are edited in place. Everything else (the rich-text description, credits, links, the About intro and Lebenslauf, the portrait) opens the entry in the admin. Photos are WebGL textures and cannot be clicked: the toolbar's arrow opens the current project in the admin.
- Edits are saved as a draft; "Veröffentlichen" in the toolbar publishes them. Edit mode shows drafts.
- Key handlers of the pages must skip while a field is being edited (`tipptImFeld()`).

## Stage settings and the Stellwerk

The Stellwerk panel on the stage is for trying things out; its changes stay in that browser (localStorage). It is off by default: it shows only to admins (role 50) and only while the `buehne` field `stellwerk` ("Stellwerk auf der Bühne zeigen") is ticked (`ladeDaten(angemeldet, istAdmin)` → `STELLWERK`). Without it, stored try-outs are ignored and everyone sees the published state. The published state for all visitors is the `buehne` entry. Local try-outs are discarded as soon as the `buehne` entry changes.

The stage picture is chosen in this order: an upload tried out in the Stellwerk, the category's own picture (`leinwand_kategorien`, matched to the category by name or slug, ignoring capitals and punctuation), the general own picture, the fixed motif, the project's photo. With the floor projection each face of the disc carries the picture of its category.

The background (`grund_art`) is a colour, a gradient (`grund` to `grund2`, direction `grund_richtung`) or an image (`grund_bild`). `grund` and `grund2` stay plain hex colours in every case. One of them stands alone as the flat colour (`flachFarbe` in `drehWerte.ts`): in the project view, in the curtain that leads there, on the opening screen and on the "Bald hier" page. `grund_projekt` picks which ("Erste Farbe", the default, or "Zweite Farbe"). The fog of the stage always uses `grund`. With a gradient and the second colour, the curtain grows from that colour's end of the gradient (from the edge inward for "Aus der Mitte"). In the project view, name, navigation, "zurück" and the arrows sit on a patch of `grund` so photos scrolling beneath do not hide them. Those patches switch on only once the curtain is fully closed and off as soon as it opens (`data-vorhang="zu"` on `.db`, set in the stage's frame loop); otherwise they would show as blocks over the gradient during the transition.

A field that is new in the seed is missing in a database that is already set up. `~/code/caro-sicherung/felder-nachziehen.mjs` adds missing seed fields to a running site through the API.

The seeded values are Carolin's own Stellwerk settings from her screenshot of 20 Nov 2026 (background `#6266bf`, view "Große Bilder untereinander", floor projection with the "Matratze im Grün" motif, fixed crop). Her "Kulissen" and "Bewegung" folders (second screenshot, same day) are all at the defaults: block depth 0.5, three photos per project, turn speed 3.4.
