/**
 * Teilt die Kachel-Datei der Woche (`shared/wochen-teil.ts`): Die Startdatei bleibt durch Bauart unter ihrer Grenze, wie voll die Woche auch ist. Im Seitenbau statt im
 * Datenbau: Die Teile können so nie von `woche-kacheln.json` abweichen, und ein alter Datenstand wird genauso geteilt wie ein neuer.
 */
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { fuerBesucher } from '../../shared/nur-deutsch.ts'
import { terminSorte } from '../../shared/termin-sorte.ts'
import { addDays, toIsoDate } from '../../shared/time.ts'
import type { ReleaseEvent } from '../../shared/types.ts'
import type { WochenDatei } from '../../shared/wochen-datei.ts'
import { KACHEL_DATEI } from '../../shared/wochen-kacheln.ts'
import { entpackeKachel, packeKachel } from '../../shared/wochen-packen.ts'
import { WOCHE_REST, WOCHE_START, WOCHE_START_GRENZE, type TagZahlen, type WochenRest, type WochenTeil } from '../../shared/wochen-teil.ts'
import { istEcchi } from '../../web/src/lib/ecchi.ts'

/** Größe, wie das Start-Budget sie misst. */
export const gzipGroesse = (daten: unknown): number => gzipSync(JSON.stringify(daten), { level: 9 }).length

const STELLE = { stream: 0, tv: 1, disc: 2 } as const

/** Je Tag der Woche, was der Tageskopf in der Vorgabe zählt (`WeekView`): nur deutsche Fassungen, ohne Ecchi. */
export function zahlenJeTag(woche: WochenDatei): Map<string, TagZahlen> {
  const ecchi = new Set(woche.titles.filter(istEcchi).map((t) => t.id))
  const zahlen = new Map<string, TagZahlen>()
  for (let i = 0; i < 7; i++) zahlen.set(addDays(woche.von, i), [0, 0, 0])
  for (const e of fuerBesucher(woche.events)) {
    const tag = zahlen.get(e.date)
    if (tag && !ecchi.has(e.titleId)) tag[STELLE[terminSorte(e)]]++
  }
  return zahlen
}

/** Diese Termine mit allem, was ihre Kacheln lesen: Titel, deren Releases und deren übrige Termine (Premiere, „N neu“). */
function schneide(woche: WochenDatei, termine: readonly ReleaseEvent[]): WochenDatei {
  const titelIds = new Set(woche.titles.map((t) => t.id))
  const gezeigt = new Set(termine.map((e) => e.titleId).filter((id) => titelIds.has(id)))
  const direkt = new Set(termine)
  const events = woche.events.filter((e) => direkt.has(e) || gezeigt.has(e.titleId))
  const slugs = new Set(events.map((e) => e.releaseSlug))
  return {
    von: woche.von,
    bis: woche.bis,
    titles: woche.titles.filter((t) => gezeigt.has(t.id)),
    releases: woche.releases.filter((r) => gezeigt.has(r.titleId) || slugs.has(r.slug)),
    events,
  }
}

/** Alles, was nicht im Anfang steht, samt den Stellen des Anfangs. */
function restVon(woche: WochenDatei, anfang: WochenDatei, marke: string): WochenRest {
  const ohne = <T>(alle: T[], da: T[]): { rest: T[]; plaetze: number[] } => {
    const drin = new Set(da)
    return { rest: alle.filter((x) => !drin.has(x)), plaetze: alle.flatMap((x, i) => (drin.has(x) ? [i] : [])) }
  }
  const titles = ohne(woche.titles, anfang.titles)
  const releases = ohne(woche.releases, anfang.releases)
  const events = ohne(woche.events, anfang.events)
  const datei = packeKachel({ von: woche.von, bis: woche.bis, titles: titles.rest, releases: releases.rest, events: events.rest })
  return { ...datei, marke, plaetze: { titles: titles.plaetze, releases: releases.plaetze, events: events.plaetze } }
}

/** Beide Teile in Packform. */
export interface WochenTeilung {
  start: WochenTeil
  rest?: WochenRest
  /** Der erste Tag passte nicht ganz in die Startdatei: So viele seiner Termine stehen darin. */
  angeschnitten?: { tag: string; drin: number; alle: number }
}

interface Versuch {
  anfang: WochenDatei
  start: WochenTeil
}

/** Der Anfang mit diesen Terminen; `tage`: von–bis, die damit ganz da sind (keine bei einem angeschnittenen Tag). */
function versuche(woche: WochenDatei, termine: readonly ReleaseEvent[], tage: [string, string] | undefined, marke: string): Versuch {
  const [von, bis] = tage ?? ['', '']
  const zahlen = Object.fromEntries([...zahlenJeTag(woche)].filter(([tag]) => tag < von || tag > bis))
  const anfang = schneide(woche, termine)
  return { anfang, start: { ...packeKachel(anfang), erst: { von, bis, marke, zahlen } } }
}

/** Füllt die Startdatei ab `heute` Tag für Tag, bis sie voll ist; liegt `heute` außerhalb der Woche, ab dem nächsten Tag darin. */
export function teileWoche(woche: WochenDatei, heute: string, grenze: number = WOCHE_START_GRENZE): WochenTeilung {
  const ganz = packeKachel(woche)
  if (gzipGroesse(ganz) <= grenze) return { start: ganz }
  const marke = createHash('sha256').update(JSON.stringify(ganz)).digest('hex').slice(0, 8)
  const passt = (v: Versuch): boolean => gzipGroesse(v.start) <= grenze
  const ab = heute < woche.von ? woche.von : heute > woche.bis ? woche.bis : heute
  let bestes: Versuch | undefined
  for (let tag = ab; tag <= woche.bis; tag = addDays(tag, 1)) {
    const naechstes = versuche(woche, woche.events.filter((e) => e.date >= ab && e.date <= tag), [ab, tag], marke)
    if (!passt(naechstes)) break
    bestes = naechstes
  }
  if (bestes) return { start: bestes.start, rest: restVon(woche, bestes.anfang, marke) }
  const heutige = woche.events.filter((e) => e.date === ab)
  let drin = heutige.length
  let stueck: Versuch
  do stueck = versuche(woche, heutige.slice(0, --drin), undefined, marke)
  while (drin > 0 && !passt(stueck))
  return { start: stueck.start, rest: restVon(woche, stueck.anfang, marke), angeschnitten: { tag: ab, drin, alle: heutige.length } }
}

/** Eine Zeile für das Protokoll des Baus; mit Warnung, wenn ein einzelner Tag die Startdatei sprengt. */
export function teilungZeile({ start, rest, angeschnitten }: WochenTeilung, namen: { start: string; rest: string } = { start: WOCHE_START, rest: WOCHE_REST }): string {
  const kb = (daten: unknown): string => `${(gzipGroesse(daten) / 1024).toFixed(1)} KB gzip`
  if (!rest) return `${namen.start}.json ${kb(start)}, die ganze Woche`
  const zeile = `${namen.start}.json ${kb(start)}, ${angeschnitten ? angeschnitten.tag : `${start.erst!.von} bis ${start.erst!.bis}`}; ${namen.rest}.json ${kb(rest)}`
  if (!angeschnitten) return zeile
  return `${zeile}\n::warning::${angeschnitten.tag} passt nicht ganz in ${namen.start}.json (${angeschnitten.drin} von ${angeschnitten.alle} Terminen): Die Woche wartet an diesem Tag auf beide Dateien`
}

/** Schreibt die Teile in einen übersetzten Datenordner; ohne Kachel-Datei keine. Der Tag kommt aus den Daten, nicht von der Uhr: Derselbe Stand ergibt morgen denselben Bau. */
export function ergaenzeWochenTeile(datenOrdner: string): WochenTeilung | undefined {
  const pfad = (name: string) => join(datenOrdner, `${name}.json`)
  if (!existsSync(pfad(KACHEL_DATEI)) || !existsSync(pfad('meta'))) return undefined
  const lies = <T>(name: string): T => JSON.parse(readFileSync(pfad(name), 'utf8')) as T
  const teilung = teileWoche(entpackeKachel(lies<WochenDatei>(KACHEL_DATEI)), toIsoDate(new Date(lies<{ generatedAt: string }>('meta').generatedAt)))
  writeFileSync(pfad(WOCHE_START), JSON.stringify(teilung.start))
  if (teilung.rest) writeFileSync(pfad(WOCHE_REST), JSON.stringify(teilung.rest))
  return teilung
}
