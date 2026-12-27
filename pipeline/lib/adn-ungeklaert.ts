/**
 * **Ein Sprung bei ADN belegt nichts.** Am 03.12.2026 setzte ADN bei 509 längst erschienenen Folgen in 10 Reihen auf einen Schlag `vde`; One Piece stand
 * damit mit 918 statt 516 deutschen Folgen im Kalender. Solche Folgen sind weder ja noch nein, sondern **ungeklärt**. Die Rohdaten bleiben unverändert;
 * die Wechsel stehen in `data/adn-ungeklaert.json`, das Urteil fällt erst beim Lesen (`ungeklaerteFolgen`).
 *
 * Ein Sprung: an einem Tag ab `AB_JE_TAG` alte Folgen über alle Reihen, oder ab `AB_JE_REIHE` alte Folgen in einer Reihe. Dann gilt jeder Wechsel
 * dieses Tages (bzw. dieser Reihe) als ungeklärt, auch wenn die Reihe vorher keine deutsche Folge hatte (27.12.2026: „Kids on the Slope“ sprang am
 * 29.08. mit allen zwölf). Eine neue Reihe oder Folge, die gleich deutsch ankommt, ist kein Wechsel und zählt.
 * Eine laufende Staffel (eine der betroffenen Folgen höchstens `ALT_AB_TAGEN` alt) behält ihren Termin als „Synchro offen“ (`offen`), sonst fällt
 * die Folge aus den Terminen (`entfaellt`). Stützt eine zweite Quelle oder eine Messung im Player den Ton, kommt die Videokennung nach `freigegeben`.
 *
 * Ohne Import aus `util.ts`: `adn-ausreisser.ts` wird von Prüfungen geladen, bevor sie `AK_ROOT` setzen; die Wurzel reicht der Aufrufer herein.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { resolve } from 'node:path'
import { addDays, todayIso } from '../../shared/time.ts'

export const UNGEKLAERT_DATEI = 'data/adn-ungeklaert.json'
export const ALT_AB_TAGEN = 14
export const AB_JE_REIHE = 6
export const AB_JE_TAG = 40

interface Video {
  id?: number
  languages?: string[]
  releaseDate?: string
  season?: string | null
}

export interface Wechsel {
  /** Videokennung → Veröffentlichungstag laut ADN und ADN-Staffel. */
  folgen: Record<string, { am: string; staffel?: string }>
}

export interface UngeklaertDatei {
  hinweis?: string
  freigegeben?: number[]
  /** Beobachtungstag → Serienkennung → Wechsel von „ohne vde“ zu `vde`. */
  tage: Record<string, Record<string, Wechsel>>
}

export interface Ungeklaert {
  entfaellt: Set<number>
  offen: Set<number>
}

const HINWEIS = 'Folgen, die bei ADN nachträglich auf vde wechselten. Schreibt der ADN-Abruf; das Urteil fällt beim Bau — siehe pipeline/lib/adn-ungeklaert.ts.'

export function ladeUngeklaertDatei(wurzel: string): UngeklaertDatei {
  const pfad = resolve(wurzel, UNGEKLAERT_DATEI)
  if (!existsSync(pfad)) return { tage: {} }
  /* Kein Rückfall bei kaputter Datei: still leer hieße, die falschen Termine kämen wieder. */
  return JSON.parse(readFileSync(pfad, 'utf8')) as UngeklaertDatei
}

const istAlt = (am: string, tag: string) => am < addDays(tag, -ALT_AB_TAGEN)

const alteFolgen = (w: Wechsel, tag: string) => Object.values(w.folgen).filter((f) => istAlt(f.am, tag)).length

/** Die Reihen eines Tages (Serienkennung, Wechsel), deren Wechsel ein Sprung sind. */
function sprungReihen(reihen: Record<string, Wechsel>, tag: string): [string, Wechsel][] {
  const alle = Object.entries(reihen)
  if (alle.reduce((n, [, w]) => n + alteFolgen(w, tag), 0) >= AB_JE_TAG) return alle
  return alle.filter(([, w]) => alteFolgen(w, tag) >= AB_JE_REIHE)
}

/** Die ungeklärten Videos, getrennt nach „Termin fällt“ und „Termin bleibt, Synchro offen“. */
export function ungeklaerteFolgen(datei: UngeklaertDatei): Ungeklaert {
  const frei = new Set(datei.freigegeben ?? [])
  const aus: Ungeklaert = { entfaellt: new Set(), offen: new Set() }
  for (const [tag, reihen] of Object.entries(datei.tage)) {
    for (const [, w] of sprungReihen(reihen, tag)) {
      const folgen = Object.entries(w.folgen).filter(([id]) => !frei.has(Number(id)))
      const laufend = new Set(folgen.filter(([, f]) => !istAlt(f.am, tag)).map(([, f]) => f.staffel))
      for (const [id, f] of folgen) (laufend.has(f.staffel) ? aus.offen : aus.entfaellt).add(Number(id))
    }
  }
  return aus
}

export function ladeUngeklaerteFolgen(wurzel: string): Ungeklaert {
  return ungeklaerteFolgen(ladeUngeklaertDatei(wurzel))
}

/** Alle ungeklärten Videos, gleich ob ihr Termin bleibt: Als Beleg für deutschen Ton zählt keines. */
export function ungeklaerteKennungen(wurzel: string): Set<number> {
  const { entfaellt, offen } = ladeUngeklaerteFolgen(wurzel)
  return new Set([...entfaellt, ...offen])
}

export interface Sprung {
  tag: string
  staffeln: Set<string | undefined>
}

/** Serienkennung → ihre Sprünge mit den betroffenen ADN-Staffeln; ganz freigegebene Staffeln fehlen. */
export function sprungJeReihe(datei: UngeklaertDatei): Map<string, Sprung[]> {
  const frei = new Set(datei.freigegeben ?? [])
  const aus = new Map<string, Sprung[]>()
  for (const [tag, reihen] of Object.entries(datei.tage)) {
    for (const [show, w] of sprungReihen(reihen, tag)) {
      const staffeln = new Set(Object.entries(w.folgen).filter(([id]) => !frei.has(Number(id))).map(([, f]) => f.staffel))
      if (staffeln.size) aus.set(show, [...(aus.get(show) ?? []), { tag, staffeln }])
    }
  }
  return aus
}

/** Die Folgen der bisherigen Archivdatei; ohne lesbare Datei leer (dann gibt es nichts zu vergleichen). */
export function archivFolgen(verzeichnis: string, showId: number): Video[] {
  const pfad = `${verzeichnis}/${showId}.json.gz`
  if (!existsSync(pfad)) return []
  try {
    return (JSON.parse(gunzipSync(readFileSync(pfad)).toString()) as { videos?: Video[] }).videos ?? []
  } catch {
    console.warn(`⚠  ADN ${showId}: altes Archiv nicht lesbar — Wechsel auf vde nicht prüfbar.`)
    return []
  }
}

/** Folgen, die wir schon ohne `vde` kannten und die es jetzt tragen; `bekanntDeutsch` (Gedächtnis) zählt nicht noch einmal. */
export function wechselAufVde(alt: readonly Video[], neu: readonly Video[], bekanntDeutsch: Record<string, string> = {}): Wechsel | undefined {
  const deutsch = (v: Video) => (v.languages ?? []).includes('vde')
  const ohne = new Set(alt.filter((v) => !deutsch(v)).map((v) => v.id))
  const gewechselt = neu.filter((v) => v.id !== undefined && ohne.has(v.id) && deutsch(v) && !bekanntDeutsch[String(v.id)])
  if (!gewechselt.length) return undefined
  return { folgen: Object.fromEntries(gewechselt.map((v) => [String(v.id), { am: (v.releaseDate ?? '').slice(0, 10), staffel: v.season ?? undefined }])) }
}

/** Nimmt die Wechsel einer Reihe in die Datei auf und gibt die dadurch neu ungeklärten Videos zurück (der Alarm der Wache). */
export function merkeWechsel(showId: number, wechsel: Wechsel, wurzel: string, tag = todayIso()): number[] {
  const datei = ladeUngeklaertDatei(wurzel)
  const bisher = ungeklaerteFolgen(datei)
  const reihen = (datei.tage[tag] ??= {})
  const da = reihen[String(showId)]
  reihen[String(showId)] = da ? { ...da, folgen: { ...da.folgen, ...wechsel.folgen } } : wechsel
  writeFileSync(resolve(wurzel, UNGEKLAERT_DATEI), `${JSON.stringify({ hinweis: HINWEIS, ...datei }, null, 1)}\n`)
  const jetzt = ungeklaerteFolgen(datei)
  return [...jetzt.entfaellt, ...jetzt.offen].filter((id) => !bisher.entfaellt.has(id) && !bisher.offen.has(id))
}
