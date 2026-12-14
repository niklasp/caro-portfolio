import cloudflare from "@astrojs/cloudflare";
import react from "@astrojs/react";
import { d1, r2 } from "@emdash-cms/cloudflare";
import { cloudflareEmail } from "@emdash-cms/cloudflare/plugins";
import { defineConfig } from "astro/config";
import { fileURLToPath } from "node:url";
import emdash from "emdash/astro";

// EmDash auf Cloudflare: Inhalte in D1, Fotos in R2, Admin unter /_emdash/admin.
export default defineConfig({
	output: "server",
	adapter: cloudflare(),
	image: {
		layout: "constrained",
		responsiveStyles: true,
	},
	integrations: [
		react(),
		emdash({
			database: d1({ binding: "DB", session: "auto", coalesce: true }),
			storage: r2({ binding: "MEDIA" }),
			// Höchstens 20 MB pro Datei: mehr nimmt Cloudflares Bilddienst zum Verkleinern nicht an.
			maxUploadSize: 20 * 1024 * 1024,
			// Kopfzeilen auf der fertigen Antwort: verhindert, dass Cloudflare ein zweites Zählskript einfügt.
			middleware: { outer: "./src/aussen.ts" },
			// Karte „Besucher" auf dem Dashboard (Cloudflare Web Analytics), siehe src/plugins/besucher.ts.
			plugins: [
				// Anmeldelinks und Einladungen per Mail (Binding EMAIL in wrangler.jsonc).
				cloudflareEmail({ from: { email: "noreply@carolinpflueger.de", name: "carolinpflueger.de" } }),
				{
					id: "besucher",
					displayName: "Besucher",
					description: "Besuchszahlen der letzten 30 Tage auf dem Dashboard",
					version: "1.0.0",
					format: "native",
					entrypoint: fileURLToPath(new URL("./src/plugins/besucher.ts", import.meta.url)),
				},
				// Farbwähler für Farbfelder im Admin (Felder mit "widget": "farbwahl:farbe"), siehe src/plugins/farbwahl.ts.
				// Ein eigenes Plugin: ein React-Editor (adminEntry) würde die Block-Kit-Karte von „Besucher" abschalten.
				{
					id: "farbwahl",
					displayName: "Farbwahl",
					description: "Farbwähler für die Farbfelder von Bühne und Seiten",
					version: "1.0.0",
					format: "native",
					entrypoint: fileURLToPath(new URL("./src/plugins/farbwahl.ts", import.meta.url)),
					adminEntry: "/src/plugins/farbwahl-admin.tsx",
				},
			],
			// Der Admin zeigt nur, was diese Seite benutzt. Die Seiten bleiben über ihre Adresse erreichbar.
			admin: {
				hiddenNavItems: [
					"calendar",
					"comments",
					"menus",
					"redirects",
					"widgets",
					"sections",
					"bylines",
					"import",
				],
			},
		}),
	],
	devToolbar: { enabled: false },
});
