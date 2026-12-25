/**
 * **Lief die deutsche Fassung vor dem Tag der Erstausgabe schon im Stream, ist der Tag keine Erstausgabe** (Issue 8049 D:
 * I’m Standing on a Million Lives zeigte den Tag der Blu-ray, 04.09.2026, Crunchyroll war am 12.08. geprüft deutsch).
 * Bekannt ist dann nur, dass es an dem Prüftag schon lief: `von` wird dieser Tag und trägt `spaetestens`.
 */
import { type Title } from '../../shared/types.ts'
import { log } from '../lib/util.ts'
import { todayIso } from '../../shared/time.ts'

const TAGESDATUM = /^\d{4}-\d{2}-\d{2}$/

/**
 * Disc-Tage, die `uebernehmeAnisearchErstausgabe` in diesem Lauf gestrichen hat, weil die deutsche Fassung vorher lief. Liegt ein Beleg davor, gilt
 * „spätestens seit“ trotzdem (Yaiba: Samurai Legend, 25.12.2026: Joyn ab 05.11.2026, Disc 04.12.2026); ohne dieses Gedächtnis ging die Angabe verloren.
 */
export const entfalleneDiscTage = new Map<number, string>()

export interface Pruefung {
  anilistId: number
  platform: string
  dub?: boolean
  checkedAt?: unknown
}

const isoTag = (d: unknown): string => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d ?? ''))

/** `pruefungen` sind die dieses Titels. Frühester Tag, an dem ein Stream mit belegtem Deutsch von Hand oder im Katalog deutsch gesehen wurde oder ein Artikel ihn so nannte. */
function fruehesterBeleg(t: Title, pruefungen: readonly Pruefung[]): string | undefined {
  const streams = (t.streams ?? []).filter((s) => s.dub === true && !s.dubAbgeleitet)
  const anbieter = new Set<string>(streams.map((s) => s.platform))
  const vonHand = pruefungen.filter((p) => p.dub === true && anbieter.has(p.platform)).map((p) => isoTag(p.checkedAt))
  const ausKatalog = streams.map((s) => /^(?:hand|katalog|artikel)@(.+)$/.exec(s.dubBeleg ?? '')?.[1] ?? '')
  return [...vonHand, ...ausKatalog].filter((tag) => TAGESDATUM.test(tag)).sort()[0]
}

/** Ersetzt widerlegte Erstausgabe-Tage durch „spätestens seit“; liefert deren Zahl. Der Verlag der Disc entfällt mit dem Tag. */
export function setzeSpaetestensSeit(titel: Iterable<Title>, pruefungen: readonly Pruefung[], entfallen: ReadonlyMap<number, string> = entfalleneDiscTage): number {
  const heute = todayIso()
  const jeTitel = new Map<number, Pruefung[]>()
  for (const p of pruefungen) jeTitel.set(p.anilistId, [...(jeTitel.get(p.anilistId) ?? []), p])
  const betroffen: number[] = []
  for (const t of titel) {
    const erst = t.deErstausgabe
    if (!erst || erst.zeitraum) continue
    /* Ein künftiger Disc-Tag war nie eine Erstausgabe (`streicheKuenftigeErstausgabe`), auch kein gestrichener. */
    const gestrichen = entfallen.get(t.id)
    const tag = erst.von ?? (gestrichen && gestrichen <= heute ? gestrichen : undefined)
    if (!tag || !TAGESDATUM.test(tag)) continue
    const beleg = fruehesterBeleg(t, jeTitel.get(t.id) ?? [])
    if (!beleg || beleg >= tag) continue
    t.deErstausgabe = { von: beleg, spaetestens: true, quelle: 'beleg', ...(erst.synchro ? { synchro: true } : {}), ...(erst.teil ? { teil: true } : {}) }
    betroffen.push(t.id)
  }
  if (betroffen.length) log(`${betroffen.length} Erstausgaben lagen nach einem belegten deutschen Stream, jetzt „spätestens seit“: ${betroffen.slice(0, 10).join(', ')}`)
  return betroffen.length
}
