/**
 * **Die erste Bildschirmseite einer Ansicht steht schon im HTML** (28.12.2026): der gemeinsame Teil von Datenbank und News.
 *
 * Am Handy wartete das größte Bild auf das Start-Bündel (127 KB), obwohl es längst geladen war: React zeichnet erst danach. Der Bau stellt die erste Bildschirmseite
 * deshalb als fertiges HTML über den Ladeschirm. Es sind dieselben Bausteine mit derselben Kopfdatei, die React gleich zeichnet: gleicher Inhalt, gleiche Stellen.
 * Steht die echte Seite, verschwindet der Rohbau (`rohbau-skript.ts`).
 *
 * Er zeigt sich nur, wo er dasselbe ist: am Handy, am Tag des Baus, beim ersten Aufruf und nur, wenn der Besucher nichts eingestellt hat, was die Seite ändert. Sonst
 * bleibt es beim Gerüst. Vorlesende hören ihn nicht (`aria-hidden`), sie bekommen wie bisher „Die Seite wird geladen“.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { createElement as h, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { DataMeta } from '../../shared/types.ts'
import { ignoriereCss } from '../../tools/mini-dom.ts'
import { HAUPT_RAHMEN } from '../../web/src/lib/haupt-rahmen.ts'
import { ROHBAU_SKRIPT, ROHBAU_STIL, type RohbauRegeln } from './rohbau-skript.ts'

/** Was die Bausteine beim Laden und beim ersten Zeichnen vom Browser wissen wollen: ein Handy ohne alles Gemerkte. */
const HANDY = {
  window: { matchMedia: (q: string) => ({ matches: q.includes('max-width'), addEventListener() {} }), addEventListener() {}, navigator: {} },
  document: { documentElement: { classList: { contains: () => true } } },
}

/** Führt `f` mit diesem Browser aus und räumt danach auf: Der übrige Bau erkennt Node daran, dass es kein `window` gibt. */
async function amHandy<T>(f: () => Promise<T>): Promise<T> {
  const vorher = Object.keys(HANDY).map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)
  for (const [name, value] of Object.entries(HANDY)) Object.defineProperty(globalThis, name, { configurable: true, value })
  const mitCss = ignoriereCss()
  try {
    return await f()
  } finally {
    mitCss()
    for (const [name, alt] of vorher) {
      if (alt) Object.defineProperty(globalThis, name, alt)
      else delete (globalThis as Record<string, unknown>)[name]
    }
  }
}

/** Texte nur für Vorlesende; der Rohbau ist für sie ausgeblendet. */
const NUR_VORGELESEN = /<(h1|span|button)[^>]* class="[^"]*\bsr-only\b[^"]*"[^>]*>[^<]*<\/\1>/g
/** React stellt jedem Bild mit hohem Vorrang ein Vorladen voran; das erste Bild holt schon das Skript im Kopf, und zwar nur, wenn es gebraucht wird. */
const VORLADEN = /<link rel="preload"[^>]*>/g
/** Kennungen (sonst doppelt im Dokument), Adressen und die `data-`-Marken, an denen App und Prüfungen den echten Inhalt finden. */
const UEBERFLUESSIG = / (?:id|href|name|for|tabindex|aria-[a-z]+|data-[a-z-]+|role|title|type)="[^"]*"/g

/** Nimmt aus dem gezeichneten HTML, was der Rohbau nicht braucht. */
export const schlank = (html: string): string => html.replace(VORLADEN, '').replace(NUR_VORGELESEN, '').replace(UEBERFLUESSIG, '')

export const nichts = (): undefined => undefined

/** Zeichnet Kopfleiste und Ansicht wie am Handy. `ansicht` holt ihre Bausteine erst dort: Sie fragen schon beim Laden nach dem Browser. */
export function zeichneRohbau(view: 'datenbank' | 'news', ansicht: () => Promise<ReactElement>): Promise<string> {
  return amHandy(async () => {
    const inhalt = await ansicht()
    const { Header } = await import('../../web/src/components/Header.tsx')
    const kopfleiste = h(Header, { view, onView: nichts, onStart: nichts, startHref: '', hrefFuer: () => '', suche: '', setSuche: nichts, zurSuche: nichts, favorites: new Set<number>(), einstellungen: nichts })
    /* `div` statt `main`: Es darf nur eine Hauptregion geben. */
    return schlank(renderToStaticMarkup(h('div', { className: 'flex min-h-full flex-col' }, kopfleiste, h('div', { className: HAUPT_RAHMEN }, inhalt))))
  })
}

const BUENDEL = /<script type="module" crossorigin src="([^"]+)"><\/script>/
const WURZEL = '<div id="root"></div>'

/**
 * Setzt den Rohbau in die Seite: vor die App, mit Stil und Skript. Das Start-Bündel lädt weiter vom ersten Byte an, startet aber erst, wenn das erste Bild zu sehen ist
 * (oder sofort, wenn der Rohbau nicht gilt). Wirft, wenn Bündel oder Platz fehlen: Sonst stünde eine Seite ohne App da.
 */
export function mitRohbau(seite: string, rohbau: string, regeln: RohbauRegeln): string {
  if (!rohbau) return seite
  const buendel = BUENDEL.exec(seite)
  if (!buendel || !seite.includes(WURZEL)) throw new Error(`Rohbau: Start-Bündel oder ${WURZEL} fehlt in der Seite`)
  return seite
    .replace(buendel[0], () => `<link rel="modulepreload" crossorigin href="${buendel[1]}">\n    <style>${ROHBAU_STIL}</style>`)
    .replace(WURZEL, () => `<div id="ak-rohbau" aria-hidden="true">${rohbau}</div>\n    <script>(${ROHBAU_SKRIPT})(${JSON.stringify({ buendel: buendel[1], ...regeln })})</script>\n    ${WURZEL}`)
}

/** Der Rohbau einer Ansicht: aus welcher Kopfdatei er entsteht und sein HTML für einen Tag, leer, wenn sie an diesem Tag nicht gilt. */
export interface Rohbau<K> {
  ansicht: string
  kopfDatei: string
  html: (kopf: K, meta: DataMeta, heute: string) => Promise<string>
  ohne?: RohbauRegeln['ohne']
  gelesen?: (meta: DataMeta) => RohbauRegeln['gelesen']
}

interface Geschrieben {
  html: string
  regeln: RohbauRegeln
}

/** HTML und Regeln aus den ausgelieferten Dateien. Ohne Kopfdatei leer: Dann startet die Ansicht aus den vollen Dateien (wie in `vite.config.ts`). */
async function rohbauFuer<K>(r: Rohbau<K>, dist: string, heute: string): Promise<Geschrieben> {
  const datei = (name: string): string => resolve(dist, 'data', `${name}.json`)
  const lies = <T>(name: string): T => JSON.parse(readFileSync(datei(name), 'utf8')) as T
  const regeln = { tag: heute, ohne: r.ohne }
  if (!existsSync(datei(r.kopfDatei))) return { html: '', regeln }
  const meta = lies<DataMeta>('meta')
  return { html: await r.html(lies<K>(r.kopfDatei), meta, heute), regeln: { ...regeln, gelesen: r.gelesen?.(meta) } }
}

const seiteVon = (dist: string, r: Pick<Rohbau<never>, 'ansicht'>): string => resolve(dist, r.ansicht, 'index.html')

/** Schreibt den Rohbau in die Seite der Ansicht; meldet, was geschah. */
export async function schreibeRohbau<K>(r: Rohbau<K>, dist: string, heute: string): Promise<string> {
  const { html, regeln } = await rohbauFuer(r, dist, heute)
  if (!html) return `${r.ansicht}/ ohne (keine Kopfdatei für den ${heute})`
  writeFileSync(seiteVon(dist, r), mitRohbau(readFileSync(seiteVon(dist, r), 'utf8'), html, regeln), 'utf8')
  return `${r.ansicht}/ ${Math.round(html.length / 1024)} KB`
}

/** Nach dem Bau: Die Seite muss genau den Inhalt tragen, den die ausgelieferten Dateien heute ergeben. Sonst fiele der schnelle Start still weg oder zeigte Altes. */
export async function rohbauMangel<K>(r: Rohbau<K>, dist: string, heute: string): Promise<string[]> {
  const { html } = await rohbauFuer(r, dist, heute)
  return html && !readFileSync(seiteVon(dist, r), 'utf8').includes(`<div id="ak-rohbau" aria-hidden="true">${html}</div>`) ? [`/${r.ansicht}/ ohne die erste Bildschirmseite im HTML`] : []
}
