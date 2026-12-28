/**
 * **Die ersten Karten der Datenbank stehen schon im HTML** (28.12.2026).
 *
 * Bis dahin wartete das erste Cover am Handy auf das Start-Bündel (127 KB), obwohl es längst geladen war: React zeichnet die Karten erst danach. Der Bau stellt die erste
 * Bildschirmseite (Kopfleiste, Werkzeugleiste, `ROHBAU_KARTEN` Karten) deshalb als fertiges HTML über den Ladeschirm von `/datenbank/`. Es sind dieselben Bausteine
 * mit derselben Kopfdatei, die React gleich zeichnet: gleiche Karten, gleiche Stellen. Steht die echte Seite, verschwindet der Rohbau (`ROHBAU_SKRIPT`).
 *
 * Er zeigt sich nur, wo er dasselbe ist: am Handy in zwei Spalten, am Tag des Baus, beim ersten Aufruf ohne gemerkte Listen (`bilderSkript` in `tools/vite-vorladen.ts` hat
 * dann das erste Cover vorgeladen). Sonst bleibt es beim Gerüst. Vorlesende hören ihn nicht (`aria-hidden`), sie bekommen wie bisher „Die Seite wird geladen“.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DB_KOPF_DATEI, kopfSeite, type DatenbankKopf } from '../../shared/datenbank-kopf.ts'
import type { DataMeta } from '../../shared/types.ts'
import { HAUPT_RAHMEN } from '../../web/src/lib/haupt-rahmen.ts'
import { ROHBAU_SKRIPT, ROHBAU_STIL } from './rohbau-skript.ts'

/** Zwei Reihen: Sie füllen jedes Handy bis `ROHBAU_HOEHE` (`rohbau-skript.ts`). */
export const ROHBAU_KARTEN = 4

/** Was die Bausteine beim Laden und beim ersten Zeichnen vom Browser wissen wollen: ein Handy ohne alles Gemerkte. */
const HANDY = {
  window: { matchMedia: (q: string) => ({ matches: q.includes('max-width'), addEventListener() {} }), addEventListener() {}, navigator: {} },
  document: { documentElement: { classList: { contains: () => true } } },
}

/** Führt `f` mit diesem Browser aus und räumt danach auf: Der übrige Bau erkennt Node daran, dass es kein `window` gibt. */
async function amHandy<T>(f: () => Promise<T>): Promise<T> {
  const vorher = Object.keys(HANDY).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)
  for (const [name, value] of Object.entries(HANDY)) Object.defineProperty(globalThis, name, { configurable: true, value })
  try {
    return await f()
  } finally {
    for (const [name, alt] of vorher) {
      if (alt) Object.defineProperty(globalThis, name, alt)
      else delete (globalThis as Record<string, unknown>)[name]
    }
  }
}

/** Texte nur für Vorlesende; der Rohbau ist für sie ausgeblendet. */
const NUR_VORGELESEN = /<(h1|span|button)[^>]* class="[^"]*\bsr-only\b[^"]*"[^>]*>[^<]*<\/\1>/g
/** React stellt jedem Bild mit hohem Vorrang ein Vorladen voran; das erste Cover holt schon das Skript im Kopf, und zwar nur, wenn es gebraucht wird. */
const VORLADEN = /<link rel="preload"[^>]*>/g
/** Kennungen (sonst doppelt im Dokument), Adressen und die `data-`-Marken, an denen App und Prüfungen die echten Karten finden. */
const UEBERFLUESSIG = / (?:id|href|name|for|tabindex|aria-[a-z]+|data-[a-z-]+|role|title|type)="[^"]*"/g

/** Nimmt aus dem gezeichneten HTML, was der Rohbau nicht braucht. */
export const schlank = (html: string): string => html.replace(VORLADEN, '').replace(NUR_VORGELESEN, '').replace(UEBERFLUESSIG, '')

/** Das HTML der ersten Bildschirmseite für `heute`; leer, wenn die Kopfdatei an diesem Tag nicht gilt. */
export async function rohbauHtml(kopf: DatenbankKopf, meta: DataMeta, heute: string): Promise<string> {
  const seite = kopfSeite(kopf, heute)
  if (seite.stand !== heute || seite.titles.length < ROHBAU_KARTEN) return ''
  const liste = seite.titles.slice(0, ROHBAU_KARTEN)
  const nichts = (): undefined => undefined
  const merkliste = { favorites: new Set<number>(), hidden: new Set<number>(), onToggleFavorite: nichts, onToggleHidden: nichts }
  return amHandy(async () => {
    /* Erst hier: Sie fragen schon beim Laden nach dem Browser. */
    const [{ DatenbankBereich }, { Header }, { baueDataset }, { EMPTY_FILTERS }] = await Promise.all([
      import('../../web/src/components/DatenbankBereich.tsx'),
      import('../../web/src/components/Header.tsx'),
      import('../../web/src/lib/data.ts'),
      import('../../web/src/lib/filters.ts'),
    ])
    const kopfleiste = h(Header, { view: 'datenbank', onView: nichts, onStart: nichts, startHref: '', hrefFuer: () => '', suche: '', setSuche: nichts, zurSuche: nichts, favorites: merkliste.favorites, einstellungen: nichts })
    const ansicht = h(DatenbankBereich, {
      ...merkliste,
      data: baueDataset(liste, kopf.releases, [], meta),
      route: { view: 'datenbank', date: heute, filters: EMPTY_FILTERS },
      navigate: nichts,
      setFilters: nichts,
      geladen: true,
      titles: { liste, fundstellen: new Map() },
      quelle: liste,
      grouped: false,
      onGroupedChange: nichts,
      ohneSynchro: false,
      onOhneSynchroChange: nichts,
      laedt: false,
      teil: seite.gesamt,
    })
    /* `div` statt `main`: Es darf nur eine Hauptregion geben. */
    return schlank(renderToStaticMarkup(h('div', { className: 'flex min-h-full flex-col' }, kopfleiste, h('div', { className: HAUPT_RAHMEN }, ansicht))))
  })
}

const BUENDEL = /<script type="module" crossorigin src="([^"]+)"><\/script>/
const WURZEL = '<div id="root"></div>'

/**
 * Setzt den Rohbau in die Seite: vor die App, mit Stil und Skript. Das Start-Bündel lädt weiter vom ersten Byte an, startet aber erst, wenn das erste Cover zu sehen ist
 * (oder sofort, wenn der Rohbau nicht gilt). Wirft, wenn Bündel oder Platz fehlen: Sonst stünde eine Seite ohne App da.
 */
export function mitRohbau(seite: string, rohbau: string, heute: string): string {
  if (!rohbau) return seite
  const buendel = BUENDEL.exec(seite)
  if (!buendel || !seite.includes(WURZEL)) throw new Error(`Rohbau der Datenbank: Start-Bündel oder ${WURZEL} fehlt in der Seite`)
  return seite
    .replace(buendel[0], () => `<link rel="modulepreload" crossorigin href="${buendel[1]}">\n    <style>${ROHBAU_STIL}</style>`)
    .replace(WURZEL, () => `<div id="ak-rohbau" aria-hidden="true">${rohbau}</div>\n    <script>(${ROHBAU_SKRIPT})(${JSON.stringify(buendel[1])}, ${JSON.stringify(heute)})</script>\n    ${WURZEL}`)
}

const datenDatei = (dist: string, name: string): string => resolve(dist, 'data', `${name}.json`)
const lies = <T>(datei: string): T => JSON.parse(readFileSync(datei, 'utf8')) as T
const seiteVon = (dist: string): string => resolve(dist, 'datenbank/index.html')

/** Die Kopfdatei im Bau, wenn sie an diesem Tag gilt; ohne sie startet die Datenbank aus den vollen Dateien (wie in `vite.config.ts`). */
function kopfFuer(dist: string, heute: string): DatenbankKopf | undefined {
  const datei = datenDatei(dist, DB_KOPF_DATEI)
  if (!existsSync(datei)) return undefined
  const kopf = lies<DatenbankKopf>(datei)
  return kopfSeite(kopf, heute).stand === heute ? kopf : undefined
}

/** Schreibt den Rohbau in `dist/datenbank/index.html`; meldet, was geschah. */
export async function schreibeDatenbankRohbau(dist: string, heute: string): Promise<string> {
  const kopf = kopfFuer(dist, heute)
  if (!kopf) return `keiner (keine Kopfdatei für den ${heute})`
  const html = await rohbauHtml(kopf, lies<DataMeta>(datenDatei(dist, 'meta')), heute)
  writeFileSync(seiteVon(dist), mitRohbau(readFileSync(seiteVon(dist), 'utf8'), html, heute), 'utf8')
  return `${ROHBAU_KARTEN} Karten, ${Math.round(html.length / 1024)} KB`
}

/** Nach dem Bau: Gilt die Kopfdatei heute, muss die Seite ihre Karten tragen. Sonst fiele der schnelle Start still weg. */
export function rohbauMaengel(dist: string, heute: string): string[] {
  return kopfFuer(dist, heute) && !readFileSync(seiteVon(dist), 'utf8').includes('<div id="ak-rohbau"') ? ['/datenbank/ ohne die ersten Karten im HTML'] : []
}
