/**
 * **Als Beleg einer Disc-Meldung steht der Artikel, der das gezeigte Datum nennt** (23.12.2026).
 *
 * Eine Verschiebung hängt den neuen Artikel hinten an `sources`; gelesen wurde die erste Adresse, also meist die Ankündigung
 * mit dem alten Tag (29 von 80 lebenden Disc-Meldungen). Nennen mehrere aktuelle Quellen den Tag, gilt die jüngste
 * (Veröffentlichung, ohne sie der Tag der Erstsichtung; bei Gleichstand die spätere in `sources`). Nennt keine den Tag,
 * bleibt die bisherige Wahl. Andere Arten als Disc sind nicht betroffen.
 */
import type { NewsArt, NewsBeleg, NewsMeldung, Quelle, Release } from '../../shared/types.ts'
import { belegTyp } from '../../shared/beleg-anbieter.ts'
import { hostVon, istApiAdresse, istLink } from '../../shared/quelle.ts'
import { tagAussage } from '../../shared/quelle-tag.ts'

export function belegZumTermin(r: Release): string | undefined {
  const tag = r.schedule?.firstEpisodeDate
  if (r.releaseType !== 'disc' || !tag) return undefined
  const nennt = (q: Quelle): boolean => (q.stand ?? 'aktuell') === 'aktuell' && (q.sagt === tag || q.ausgabeAm === tag) && !istApiAdresse(q.url)
  const alter = (q: Quelle): string => q.veroeffentlichtAm ?? q.gesehenAm
  const platz = (q: Quelle): number => r.sources.indexOf(q.url)
  return (r.quellen ?? []).filter(nennt).sort((a, b) => alter(b).localeCompare(alter(a)) || platz(b) - platz(a))[0]?.url
}

/** Der Beleg zum Termin je Disc-Release, Schlüssel `slug|Tag`: die Entdoppelung je Anbieter behält ihn (8049). */
export function belegeNachTermin(releases: Release[]): Map<string, string> {
  const raus = new Map<string, string>()
  for (const r of releases) {
    const url = belegZumTermin(r)
    if (url) raus.set(`${r.slug}|${r.schedule!.firstEpisodeDate}`, url)
  }
  return raus
}

/** Die Belege mit diesem Dokument an erster Stelle; keines fällt weg. */
export function vorneweg<T extends { url: string }>(belege: T[], url: string | undefined): T[] {
  return [...belege.filter((b) => b.url === url), ...belege.filter((b) => b.url !== url)]
}

/** Seit wann der Tag einer Meldung dasteht, und die Stände desselben Termins davor (`news-historie.json`). */
export interface TagLage {
  seit: string
  vorher: readonly { datum: string; am: string }[]
}

/**
 * Hing der Artikel schon am Termin, als noch ein anderer Tag galt, und wurde er danach nicht geändert? Dann kann er den neuen nicht nennen
 * (Die Königin der tausend Jahre: Artikel vom 20.09. zum 10.12., verschoben am 27.11.). Nur Artikel: Produkt- und Serienseiten ziehen mit.
 */
function stammtVonVorher(q: Quelle, lage: TagLage | undefined): boolean {
  if (!lage || belegTyp(q.url) !== 'artikel') return false
  const frueher = (am: string | undefined): boolean => (am ?? '') < lage.seit
  return frueher(q.gesehenAm) && frueher(q.aktualisiertAm) && lage.vorher.some((v) => frueher(v.am))
}

/**
 * **Welche Adressen den Tag eines Termins nicht belegen** (02.01.2027): die Quelle nennt nach unseren Angaben einen anderen Tag, oder sie ist älter
 * als die Verschiebung. Eine API-Adresse zeigt ihre eigene Messung, im Fernsehen gibt es keinen Gegenbeweis (`tagAussage`).
 */
export function ohneTagbeleg(r: Release, lage?: TagLage): (url: string) => boolean {
  const tag = r.schedule.firstEpisodeDate
  const je = new Map((r.quellen ?? []).map((q) => [q.url, q]))
  return (url) => {
    const q = je.get(url)
    if (!q || r.platform === 'tv' || istApiAdresse(url)) return false
    const aussage = tagAussage(r.platform, q, tag)
    return aussage === 'anderer' || (aussage === 'offen' && stammtVonVorher(q, lage))
  }
}

/** Die Belege, die den Tag tragen. Bleibt keiner, stehen alle da, aber als `tagOffen`: Keine Meldung verliert ihren letzten Beleg, keiner behauptet den Tag. */
export function belegeZumTag(belege: NewsBeleg[] | undefined, ohneTag: (url: string) => boolean): NewsBeleg[] | undefined {
  const tragend = belege?.filter((b) => !ohneTag(b.url))
  return tragend?.length ? tragend : belege?.map((b) => ({ ...b, tagOffen: true as const }))
}

/** Arten, deren `datum` der Tag des Termins ist. */
const TERMIN_ARTEN: ReadonlySet<NewsArt> = new Set<NewsArt>(['angekuendigt', 'nachgetragen', 'disc', 'kino'])

/** Nannte die Quelle diesen Tag je, heute oder zuerst? */
const nannteJe = (q: Quelle, tag: string): boolean => [q.sagt, q.ausgabeAm].includes(tag)

/** Die jüngste Seite, die diesen Tag genannt hat, auch eine heute überholte. */
function nannteDamals(r: Release, tag: string): string | undefined {
  const nennt = (r.quellen ?? []).filter((q) => istLink(q.url) && nannteJe(q, tag))
  return nennt.sort((a, b) => b.gesehenAm.localeCompare(a.gesehenAm))[0]?.url
}

/** Nennt die Quelle einen anderen Tag als `tag`, und nannte sie ihn auch früher nicht? */
function nenntAnderen(r: Release | undefined, url: string | undefined, tag: string | undefined): r is Release {
  const q = url ? r?.quellen?.find((x) => x.url === url) : undefined
  return Boolean(r && q && tag && !nannteJe(q, tag) && tagAussage(r.platform, q, tag) === 'anderer')
}

/**
 * **Auch eine überholte Meldung führt zu der Quelle, die ihren Tag nannte** (Virgin Road Vol. 2 zum 15.01.: aniSearch statt des Artikels zum 17.12.).
 * Kennen wir keine, bleibt die gemerkte als `tagOffen`. Der Hinweis auf den neuen Tag (`ersetzt`) folgt derselben Regel, ohne Beleg ohne Link.
 */
export function belegZumStand<T extends NewsMeldung>(m: T, je: ReadonlyMap<string, Release>): T {
  if (!TERMIN_ARTEN.has(m.art)) return m
  let neu = m
  const r = je.get(m.release ?? '')
  if (nenntAnderen(r, m.quelle, m.datum)) {
    const url = nannteDamals(r, m.datum!)
    neu = url ? { ...m, quelle: url } : { ...m, quelle: undefined, belege: [{ url: m.quelle!, name: hostVon(m.quelle!), tagOffen: true as const }] }
  }
  const nach = je.get(m.ersetzt?.release ?? '')
  if (!m.ersetzt || !nenntAnderen(nach, m.ersetzt.quelle, m.ersetzt.datum)) return neu
  return { ...neu, ersetzt: { ...m.ersetzt, quelle: nannteDamals(nach, m.ersetzt.datum!) } }
}
