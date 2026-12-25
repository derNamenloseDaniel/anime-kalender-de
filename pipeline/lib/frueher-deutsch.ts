/**
 * **Lief die deutsche Fassung schon vor dem Tag der ersten Disc?** Dann ist dieser Tag nicht „Auf Deutsch seit“ (25.12.2026): Kaiju No. 8 zeigte den
 * 03.04.2026 (Vol. 1/2), Crunchyroll führt alle zwölf Folgen auf Deutsch mit Tagen ab April 2024. Gefragt wird nur nach dem Widerspruch, nicht nach
 * dem richtigen Tag: Crunchyroll datiert deutsche Folgen auch zurück, darum entfällt der Disc-Tag, statt einen anderen zu behaupten.
 */
import type { Release, Title } from '../../shared/types.ts'
import type { CrSerie, CrStaffel } from './crunchyroll-dub.ts'
import { ERSTE_WOCHEN_SYNCHRO, nachBerlin, reichsteSerieJeKennung } from './crunchyroll-termine.ts'
import { titelStaffelNr, zerlege } from './cr-staffel-nummer.ts'

/** Unter vier Folgen (Special, OVA, Film) sagt die Folgenzahl nicht, welcher Block der des Titels ist. */
const MINDEST_FOLGEN = 4

const TAG_MS = 864e5
const isoTag = (ms: number): string => new Date(ms).toISOString().slice(0, 10)

/**
 * Ab wann dieser Block den Titel spätestens auf Deutsch führt. Ein Block kann zwei unserer Titel tragen (zwei Cours) und eine Sonderfolge dazu: Es
 * zählen die letzten `folgen` Tage, dann stimmt die Aussage für beide Cours. Führt er weniger oder mehr Folgen, ist es ein anderer Block. Endet er mit dem
 * japanischen Ende, trägt er das Datum der Untertitelfassung (wie `istJapanischesSubDatum`) und belegt nichts: Villainess X, deutsch erst seit 07.11.2023.
 */
function blockStart(block: CrStaffel, folgen: number, jpEnde: string | undefined): string | undefined {
  const tage = (block.deutscheFolgen ?? []).flatMap((f) => f.verfuegbarAb ?? []).sort()
  if (tage.length < folgen || tage.length > 2 * folgen + 1) return undefined
  const berlin = (iso: string): string => nachBerlin(iso)?.datum ?? ''
  const amEnde = (iso: string): boolean => jpEnde !== undefined && Math.abs(Date.parse(berlin(iso)) - Date.parse(jpEnde)) <= TAG_MS
  return amEnde(tage[folgen - 1]!) || amEnde(tage.at(-1)!) ? undefined : berlin(tage[tage.length - folgen]!)
}

/** Trägt der Block denselben Namen oder dieselbe Staffelnummer wie der Titel? */
function nenntTitel(block: CrStaffel, t: Title): boolean {
  const { nr, kern } = zerlege(block.name)
  if (nr !== null || titelStaffelNr(t) !== null) return nr === titelStaffelNr(t)
  return [t.titleDe, t.titleEn, t.titleRomaji].some((n) => n && zerlege(n).kern === kern)
}

interface CrunchyrollStand {
  /** Serienkennung → Serie mit den meisten datierten Folgen. */
  serien: ReadonlyMap<string, CrSerie>
  /** Adresse → Serienkennung. */
  kennungen: ReadonlyMap<string, string>
  /** Serienkennung → japanische Starttage unserer Titel an dieser Serie. */
  starts: ReadonlyMap<string, readonly number[]>
}

const crWege = (t: Title) => (t.streams ?? []).filter((s) => s.platform === 'crunchyroll')

function crunchyrollStand(serien: CrSerie[], titles: Iterable<Title>, japanStart: (t: Title) => number | undefined): CrunchyrollStand {
  const kennungen = new Map(serien.flatMap((s) => (s.seriesId ? [[s.url, s.seriesId] as const] : [])))
  const starts = new Map<string, number[]>()
  for (const t of titles) {
    const start = (t.episodes ?? 0) >= MINDEST_FOLGEN && crWege(t).length ? japanStart(t) : undefined
    if (start === undefined) continue
    for (const k of new Set(crWege(t).flatMap((s) => kennungen.get(s.url) ?? []))) starts.set(k, [...(starts.get(k) ?? []), start])
  }
  return { serien: reichsteSerieJeKennung(serien), kennungen, starts }
}

/**
 * Ein Tag vor `grenze`, an dem Crunchyroll diesen Titel auf Deutsch führt. Nennt ein Block der Serie den Titel oder seine Staffel, zählt nur der (How Not
 * to Summon a Demon Lord Ω: Staffel 1 kam erst nach dem japanischen Start von Staffel 2 auf Deutsch). Sonst der, der nach dem japanischen Start des
 * Titels und vor dem der nächsten Staffel beginnt. Tage vor `ERSTE_WOCHEN_SYNCHRO` zählen nicht: Dort steht das Datum der Untertitelfassung.
 */
function crunchyrollVor(t: Title, start: number | undefined, grenze: string, stand: CrunchyrollStand): string | undefined {
  const folgen = t.episodes ?? 0
  if (start === undefined || folgen < MINDEST_FOLGEN) return undefined
  const ab = [isoTag(start), ERSTE_WOCHEN_SYNCHRO].sort()[1]!
  for (const weg of crWege(t)) {
    const kennung = weg.dub === true && !weg.dubAbgeleitet ? stand.kennungen.get(weg.url) : undefined
    const bloecke = (kennung && stand.serien.get(kennung)?.staffeln) || []
    const genannt = bloecke.filter((b) => nenntTitel(b, t))
    const naechste = Math.min(...(stand.starts.get(kennung ?? '') ?? []).filter((s) => s > start))
    const bis = genannt.length || naechste === Infinity ? grenze : [grenze, isoTag(naechste)].sort()[0]!
    const treffer = (genannt.length ? genannt : bloecke).map((b) => blockStart(b, folgen, t.jpEnd)).find((tag) => tag && tag >= ab && tag < bis)
    if (treffer) return treffer
  }
  return undefined
}

/** Früheste deutsche Ausstrahlung aus der Wikipedia-Episodenliste. */
export type WikipediaFolgen = Record<string, { folgen: { ead?: string }[] }>
export const ersteAusstrahlung = (liste: WikipediaFolgen[string] | undefined): string | undefined =>
  (liste?.folgen ?? []).flatMap((f) => f.ead ?? []).sort()[0]

/** Frühester eigener Termin mit deutscher Fassung je Titel; ein Termin mit `sprache` (nur Untertitel, offen) belegt keine. */
function deutscheStartTage(releases: readonly Release[]): Map<number, string> {
  const raus = new Map<number, string>()
  for (const r of releases) {
    const tag = r.sprache ? undefined : r.schedule?.firstEpisodeDate
    if (tag && !(raus.get(r.titleId)! <= tag)) raus.set(r.titleId, tag)
  }
  return raus
}

/** Fragt je Titel und Tag: Belegt ein eigener Termin, die Wikipedia-Liste oder Crunchyrolls Folgentage die deutsche Fassung vor diesem Tag? */
export function vorherDeutsch({ releases, titles, crSerien, wiki, japanStart }: {
  releases: readonly Release[]
  titles: Iterable<Title>
  crSerien: CrSerie[]
  wiki: WikipediaFolgen
  japanStart: (t: Title) => number | undefined
}): (t: Title, tag: string) => boolean {
  const starts = deutscheStartTage(releases)
  const stand = crunchyrollStand(crSerien, titles, japanStart)
  return (t, tag) => {
    const belege = [starts.get(t.id), ersteAusstrahlung(wiki[t.id]), crunchyrollVor(t, japanStart(t), tag, stand)]
    return belege.some((d) => d !== undefined && d < tag)
  }
}
