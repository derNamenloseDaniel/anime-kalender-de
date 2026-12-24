/**
 * Die Titel hinter einem roten Wache-Befund: Zahlen allein ("netflix: 13 Synchro-Belege weniger") ließen am 26.10.–06.11.2026
 * nicht erkennen, dass Naruto Shippuden, Made in Abyss u. a. zu Unrecht ihre Streams verloren. Reine Funktionen ohne Dateizugriff
 * und ohne `js-yaml`: `delta-pruefen.mjs` läuft in `delta-wache.yml` ohne `npm ci`.
 */
import type { Title } from '../../shared/types.ts'
import type { Verluste } from './bestand-verluste.ts'
import { sperrKern } from './sperr-kern.ts'

type Bestand = Pick<Title, 'id' | 'titleDe' | 'titleEn' | 'titleRomaji' | 'streams'>

/** Höchstens so viele Titelzeilen stehen im Befund; der Rest wird gezählt. */
export const HOECHSTENS_ZEILEN = 20

const schluessel = (platform: string, url: string | undefined): string => `${platform}|${sperrKern(url)}`

/** Der Parameterteil: bei ADN steht die Staffel dort (`?s=3`), `sperrKern` schneidet ihn ab. */
const parameter = (url: string | undefined): string => (url ?? '').split('?')[1]?.toLowerCase() ?? ''

/** Die Staffel im Parameter (ADN `?s=3`), sonst leer. Belege und Entzüge vergleichen nur sie; andere Parameter sind Beiwerk. */
export const staffelParameter = (url: string | undefined): string => /[?&]s=(\d+)/i.exec(url ?? '')?.[1] ?? ''

/** Ein Weg beim Anbieter samt Parameterteil: „Anbieter|Adresskern|Parameter“. */
export const wegKern = (platform: string, url: string | undefined): string => `${schluessel(platform, url)}|${parameter(url)}`

/**
 * Derselbe Weg am selben Titel: gleiche Seite, und der Parameter ist gleich oder fehlt auf einer Seite. ADN-Wege wechseln zwischen
 * `…/347-death-parade?s=1` und derselben Seite ohne Staffel (24.12.2026); zwei genannte Staffeln bleiben verschieden.
 */
export function derselbeWeg(a: string, b: string): boolean {
  const [i, j] = [a.lastIndexOf('|'), b.lastIndexOf('|')]
  const [pa, pb] = [a.slice(i + 1), b.slice(j + 1)]
  return a.slice(0, i) === b.slice(0, j) && (pa === pb || !pa || !pb)
}

/**
 * Der andere Titel, der dieselbe Adresse beim selben Anbieter mit Synchro-Urteil Ja führt (Weg verschoben, nicht verloren; Sailor Moon S=3,
 * 10.11.2026). Der Parameterteil zählt mit: Hält ein Titel nur `?s=1` derselben Serie, ist `?s=3` nicht verschoben.
 */
export function andererBesitzer(jetzt: readonly Bestand[], platform: string, url: string | undefined, ausserId: number): Bestand | undefined {
  const gesucht = schluessel(platform, url)
  const passt = (n: NonNullable<Bestand['streams']>[number]) => n.dub === true && schluessel(n.platform, n.url) === gesucht && parameter(n.url) === parameter(url)
  return jetzt.find((t) => t.id !== ausserId && (t.streams ?? []).some(passt))
}

/**
 * Die Verluste eines Laufs als Zeilen: zuerst entfernte Titel und unbelegte Wege (rot), danach die erklärten. `befundZu` liefert je
 * Adresse einen Zusatz (z. B. den link-check-Status) für die unbelegten.
 */
export function betroffeneZeilen(v: Verluste, befundZu: (url: string) => string | undefined = () => undefined): string[] {
  const aus = v.titel.filter((t) => t.art === 'weg').map((t) => `${t.name} (${t.id}) · Titel entfernt`)
  for (const w of v.wege.filter((x) => x.klasse === 'unbelegt')) {
    const was = w.jetzt === 'weg' ? 'Synchro-Beleg weg' : `Synchro-Urteil jetzt ${w.jetzt}`
    const zusatz = [w.grund, befundZu(w.url)].filter(Boolean).join('; ')
    aus.push(`${w.name} (${w.id}) · ${w.anbieter} · ${was}: ${w.url}${zusatz ? ` (${zusatz})` : ''}`)
  }
  for (const w of v.wege.filter((x) => x.klasse !== 'unbelegt')) aus.push(`${w.name} (${w.id}) · ${w.anbieter} · erklärt (${w.klasse}): ${w.url} (${w.grund})`)
  return aus
}

/** Die ersten `max` Zeilen, danach „… und N weitere“. */
export function kuerzeZeilen(zeilen: readonly string[], max = HOECHSTENS_ZEILEN): string[] {
  if (zeilen.length <= max) return [...zeilen]
  return [...zeilen.slice(0, max), `… und ${zeilen.length - max} weitere`]
}

/** Die eingerückten Ausgabezeilen der Wache für eine Historie-Zeile; nur bei einem roten Befund, sonst leer. */
export function betroffenAusgabe(zeile: { betroffen?: unknown }, rot: boolean): string[] {
  if (!rot || !Array.isArray(zeile.betroffen)) return []
  return zeile.betroffen.filter((z): z is string => typeof z === 'string').map((z) => `${' '.repeat(15)}• ${z}`)
}
