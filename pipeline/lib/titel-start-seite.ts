/**
 * Bettet die Startdaten eines Titels (`shared/titel-start.ts`) in seine Seite `/t/<Adresse>/` ein. Gelesen werden die ausgelieferten Dateien unter `dist/data/`,
 * nicht `public/data/`: Nur sie tragen unsere Kennungen, und nur so steht im HTML dasselbe wie in den Dateien, die die App danach lädt.
 */
import type { Franchises, Release, ReleaseEvent, Title } from '../../shared/types.ts'
import { TITEL_START_ELEMENT, titelStartBauer, type TitelStartDaten } from '../../shared/titel-start.ts'
import { readJson } from './util.ts'

/** Baut die Startdaten je Kennung aus den ausgelieferten Dateien. */
export function ladeTitelStartBauer(): (ak: number) => TitelStartDaten | undefined {
  const lies = <T>(datei: string): T[] => readJson<T[]>(`dist/data/${datei}.json`, [])
  return titelStartBauer({
    kern: lies<Title>('titles-core'),
    titles: lies<Title>('titles'),
    cartoons: [...lies<Title>('cartoons'), ...lies<Title>('animationsfilme')],
    reihen: readJson<Franchises>('dist/data/franchises.json', {}),
    releases: lies<Release>('releases'),
    events: lies<ReleaseEvent>('events'),
  })
}

/** Die Marke für das Vorlade-Skript im Kopf (`tools/vite-vorladen.ts`): Diese Seite trägt den Titel, die vollen Dateien haben Zeit. */
export const titelStartMarke = (d: TitelStartDaten | undefined): string => (d ? `\n    <script>window.__akTitelStart = ${d.id}</script>` : '')

const AUF = `<script type="application/json" id="${TITEL_START_ELEMENT}">`
const ZU = '</script>'

/** Die Daten als Skript-Element; `<` ist maskiert, damit kein Text darin das Element schließt. */
export const titelStartElement = (d: TitelStartDaten | undefined): string => (d ? `\n    ${AUF}${JSON.stringify(d).replace(/</g, '\\u003c')}${ZU}` : '')

/** Zerlegt eine Titelseite in die eingebetteten Daten (roh, `undefined` ohne Element) und das übrige HTML, das Besucher und Suchmaschinen lesen. */
export function trenneTitelStart(html: string): { daten: string | undefined; seite: string } {
  const von = html.indexOf(AUF)
  if (von < 0) return { daten: undefined, seite: html }
  const bis = html.indexOf(ZU, von)
  return { daten: html.slice(von + AUF.length, bis), seite: html.slice(0, von) + html.slice(bis + ZU.length) }
}

/** Was an den Startdaten der Seite von Titel `id` nicht stimmt: Element fehlt, trägt einen anderen Titel, oder die Marke im Kopf nennt ihn nicht. */
export function titelStartMangel(html: string, id: number): string | undefined {
  const { daten, seite } = trenneTitelStart(html)
  if (daten === undefined) return 'ohne Startdaten des Titels'
  const d = JSON.parse(daten) as TitelStartDaten
  if (d.id !== id || !d.titles.some((t) => t.id === id)) return `Startdaten von Titel ${d.id} statt ${id}`
  return seite.includes(titelStartMarke(d)) ? undefined : `Marke der Startdaten nennt nicht ${id}`
}
