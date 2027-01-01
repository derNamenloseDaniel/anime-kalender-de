import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'
import { eigeneKennungen, uebersetzteKopie } from './tools/vite-kennungen.ts'
import { datenKennung } from './tools/daten-kennung.ts'
import { NACH_DEM_BAU_UMGESCHRIEBEN, dateiKennungen, schreibeDateienInMeta } from './tools/daten-kennungen.ts'
import { ohneKommentare, vorladeSkript } from './tools/vite-vorladen.ts'
import { kopfAnsichtBilder, kopfBilder } from './tools/vite-vorladen-bilder.ts'
import { ansichtPakete, panelPakete, type Paket } from './tools/vite-vorladen-pakete.ts'
import { kalenderPaket } from './tools/vite-buendel-schnitt.ts'
import { iconKennungen } from './tools/icon-kennung.mjs'
import { PREACT_ALIAS } from './tools/vite-preact.ts'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { quellBaum } from './tools/quell-baum.ts'
import { leseAuslieferbarePatchnotes } from './pipeline/lib/patchnotes.ts'
import { kopfSeite } from './shared/datenbank-kopf.ts'
import { saisonKopfFenster } from './shared/saison-kopf.ts'
import { START_KOEPFE, type StartKopf } from './shared/start-koepfe.ts'
import { toIsoDate } from './shared/time.ts'
import { NAECHSTE_WOCHE, WOCHE_START, type WochenTeil } from './shared/wochen-teil.ts'

// Basis-Pfad: die Seite liegt an der Wurzel ihrer Domain (anime-kalender.de); CI baut mit PAGES_BASE=/
const base = process.env.PAGES_BASE ?? '/'

/**
 * Kennung dieses Builds — hängt an jeder Datenadresse.
 *
 * Sie löst ein Problem, das ohne sie nur mit Strg+Shift+R zu lösen war: Der
 * Service Worker und der Browser-Cache lieferten nach einem Deploy weiter die
 * alten `public/data/*.json`. Ein normales Neuladen half nicht, weil die
 * Adresse dieselbe blieb — und was unter derselben Adresse liegt, gilt beiden
 * Caches als dieselbe Datei (gemeldet von Daniel, 12.08.2026).
 *
 * Eine neue Kennung macht aus `/data/events.json` eine andere Adresse. Damit
 * ist es kein Auffrischen mehr, sondern ein Erstabruf — daran kommt kein Cache
 * vorbei.
 *
 * Die Kennung wird in das Bündel einkompiliert, und dessen Dateiname trägt
 * einen Hash. Neuer Deploy → neues HTML → neues Bündel → neue Kennung → neue
 * Datenadressen. Die Kette hält von selbst; niemand muss eine Versionsnummer
 * pflegen.
 *
 * Als Kennung dient ein **Hash der Datendateien** (`tools/daten-kennung.ts`), nicht der Commit-Hash: Ein reiner Code-Deploy lässt die
 * Datenadressen in Ruhe, jede Datenänderung — auch von Hand, ohne neues `generatedAt` — ergibt eine neue Adresse.
 */
const buildId = datenKennung(fileURLToPath(new URL('./public/data', import.meta.url)))

/** Kennung des Codes: im CI die Commit-Kennung, lokal die Bauzeit. Sie steht im Bündel und in `version.json` (siehe `web/src/lib/aktualisierung.ts`). */
const appVersion = (process.env.GITHUB_SHA ?? `lokal-${Date.now()}`).slice(0, 12)

/** Kennungen der Patch Notes, die dieser Stand ausliefert (`MAX_TAGE`; ältere nennt auch ein späterer Stand nicht mehr): Der Dialog im alten Tab zeigt, was er nicht kennt, im Kasten „Neuladen für folgende Patches“ (Daniel, 16.12.2026). */
const patchnotesKennungen = leseAuslieferbarePatchnotes().map((n) => n.id!)

/**
 * Inhalts-Kennung je Datendatei bzw. Datenordner: nur geänderte Dateien bekommen eine neue Adresse (`web/src/lib/daten-adresse.ts`);
 * `buildId` bleibt Ersatz für nicht erfasste Dateien. Gehasht wird die übersetzte Kopie, nicht `public/data`: Sie ist, was `dist/data` ausliefert.
 */
const uebersetzt = uebersetzteKopie()
const kennungen = dateiKennungen(uebersetzt, NACH_DEM_BAU_UMGESCHRIEBEN)

/** Eine Datei der übersetzten Kopie, `undefined`, wenn der Bau sie nicht geschrieben hat. */
const lies = (name: string) => {
  const pfad = resolve(uebersetzt, `${name}.json`)
  return existsSync(pfad) ? JSON.parse(readFileSync(pfad, 'utf8')) : undefined
}
/** Die Woche nach der des Datenstands (`pipeline/lib/naechste-woche.ts`): Skript im Kopf und App wechseln an ihrem Montag das Dateipaar. */
const wocheNaechste = lies(NAECHSTE_WOCHE.start) as WochenTeil | undefined

/** Die beiden nach `vite build` umgeschriebenen Dateien wechseln mit jedem Deploy die Adresse (Inhalt vorab nicht bekannt). */
const adressKennungen = { ...kennungen, 'meta.json': appVersion, 'patchnotes.json': appVersion }

function versionDatei() {
  let ziel = ''
  return {
    name: 'version-datei',
    configResolved(c: { root: string; build: { outDir: string } }) {
      ziel = resolve(c.root, c.build.outDir, 'version.json')
    },
    closeBundle() {
      writeFileSync(ziel, JSON.stringify({ v: appVersion, daten: buildId, baum: quellBaum() }))
      schreibeDateienInMeta(resolve(dirname(ziel), 'data/meta.json'), kennungen)
    },
  }
}

/**
 * **Die Startdaten laden parallel zum Programm, nicht danach** (18.09.2026, gemessen auf
 * einem gedrosselten Handy): Die vier JSON-Dateien der ersten Ansicht starteten erst bei
 * 1.353 ms, nachdem das Bündel (fertig bei 1.162 ms) ausgeführt war. Ein Preload im HTML
 * holt sie ab dem ersten Byte der Seite. `crossorigin` muss zu `fetch()` passen
 * (Modus cors), sonst lädt der Browser jede Datei zweimal. Welche Dateien: `tools/vite-vorladen.ts`.
 */
function datenVorladen() {
  return {
    name: 'daten-vorladen',
    transformIndexHtml(html: string, ctx: { bundle?: unknown }) {
      let woche: { von: string; bis: string } | undefined
      try {
        const w = JSON.parse(readFileSync(new URL('./public/data/woche.json', import.meta.url), 'utf8'))
        if (w?.von && w?.bis) woche = { von: w.von, bis: w.bis }
      } catch {
        // Ohne Wochen-Datei starten alle Adressen aus den vollen Dateien.
      }
      /* Die Kopfdatei der Datenbank gilt am Tag ihres Baus und, wenn sie dessen erste Seite trägt (`morgen`), am Tag danach (`kopfSeite`). */
      let datenbank: { von: string; bis: string } | undefined
      let bilder: ReturnType<typeof kopfBilder> = []
      let bilderMorgen: typeof bilder = []
      try {
        const k = JSON.parse(readFileSync(new URL('./public/data/datenbank-kopf.json', import.meta.url), 'utf8'))
        if (typeof k?.stand === 'string') datenbank = { von: k.stand, bis: k.morgen?.tag ?? k.stand }
        if (Array.isArray(k?.titles)) bilder = kopfBilder(k.titles)
        if (k?.morgen) bilderMorgen = kopfBilder(kopfSeite(k, k.morgen.tag).titles)
      } catch {
        // Ohne Kopfdatei startet die Datenbank aus den vollen Dateien.
      }
      /* Die Kopfdatei der Saison gilt am Tag ihres Baus und am Tag danach, solange es dieselbe Saison ist (`saisonKopfFenster`). */
      let saison: { von: string; bis: string } | undefined
      try {
        const k = JSON.parse(readFileSync(new URL('./public/data/saison-kopf.json', import.meta.url), 'utf8'))
        if (typeof k?.stand === 'string') saison = saisonKopfFenster(k.stand)
      } catch {
        // Ohne Kopfdatei startet die Saison aus den vollen Dateien.
      }
      /* „News“ und „Entdecken“ (`pipeline/lib/start-koepfe.ts`): der Tag aus den Daten, nicht von der Uhr, sonst ergäbe derselbe Stand morgen einen anderen Bau. */
      const news = lies(START_KOEPFE.news) as StartKopf | undefined
      const kopfAnsicht = kopfAnsichtBilder({ news, entdecken: lies(START_KOEPFE.entdecken) }, toIsoDate(new Date(lies('meta').generatedAt)))
      /* Im Entwicklungsserver gibt es kein Bündel. */
      const buendel = ctx.bundle as Record<string, Paket> | undefined
      const pakete = buendel ? ansichtPakete(buendel, base) : []
      const panel = buendel ? panelPakete(buendel, base) : []
      return ohneKommentare(html).replace('</head>', `    ${vorladeSkript({ base, kennungen: adressKennungen, ersatz: buildId, woche, datenbank, saison, bilder, bilderMorgen, pakete, kopfBilder: kopfAnsicht, panel, newsErst: news?.erst, wocheErst: (lies(WOCHE_START) as WochenTeil | undefined)?.erst, wocheNaechste })}\n  </head>`)
    },
  }
}

export default defineConfig({
  base,
  root: 'web',
  publicDir: '../public',
  define: {
    __BUILD_ID__: JSON.stringify(buildId),
    __DATEI_KENNUNGEN__: JSON.stringify(adressKennungen),
    __NAECHSTE_WOCHE__: JSON.stringify(wocheNaechste?.von ?? null),
    __APP_VERSION__: JSON.stringify(appVersion),
    __PATCHNOTES_KENNUNGEN__: JSON.stringify(patchnotesKennungen),
  },
  plugins: [react(), tailwindcss(), datenVorladen(), eigeneKennungen(uebersetzt), versionDatei(), iconKennungen(fileURLToPath(new URL('./public', import.meta.url)))],
  resolve: {
    alias: {
      ...PREACT_ALIAS,
      '@/lib/i18n-knoten.ts': fileURLToPath(new URL('./web/src/lib/i18n-knoten-leer.ts', import.meta.url)),
      '@': fileURLToPath(new URL('./web/src', import.meta.url)),
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
    },
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    minify: 'terser', // packt das Start-Bündel 4 KB kleiner als esbuild (28.12.2026)
    rollupOptions: { output: { onlyExplicitManualChunks: true, manualChunks: kalenderPaket() } },
  },
})