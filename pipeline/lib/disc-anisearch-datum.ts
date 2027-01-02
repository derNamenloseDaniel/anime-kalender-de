/**
 * **Das neuere belegte Datum gewinnt: Nennt aniSearch für eine Disc einen anderen Tag als unsere Handeinträge und
 * Anime2You-Meldungen, und hat aniSearch ihn später gelesen als die jüngste dieser Meldungen erschien, gilt aniSearch**
 * (29.10.2026, Virgin Road Vol. 1: Anime2You vom 02.10. „30.10.", aniSearch seit dem 12.10. „06.11."; angezeigt blieb der 30.10.).
 *
 * Verknüpft wird wie in `disc-termin.ts` über dieselbe Nummer (Box, Volume) und nur, wenn aniSearch für diese Nummer genau
 * einen Tag nennt — mehrere Tage (DVD und Blu-ray, Neuauflage) sind keine Aussage. Nicht übernommen werden der Platzhalter
 * 31.12. und ein Tag, der schon vorbei ist, während unser Tag noch bevorsteht (Black Butler: eine frühere Ausgabe).
 *
 * **Eine spätere Verschiebung schlägt den unveränderten aniSearch-Tag** (28.12.2026, Virgin Road Vol. 2: aniSearch nennt seit dem 25.11.
 * „15.01.“, Anime2You verschob am 19.12. vom 17.12. auf den 08.01.; ein erneutes Lesen am 25.12. machte den alten Tag nicht neuer). Seit wann aniSearch den
 * Tag nennt, sagen die Belege des Termins oder der Artikel selbst (`tagSeit`, `anisearch-tag-seit.ts`), damit die Regel auch bei neuen Einträgen greift.
 *
 * **Außer aniSearch ist schon weiter** (02.01.2027): Hat die Seite unseren Tag selbst genannt und wieder verlassen, gilt ihr späterer Tag (`disc-anisearch-weiter.ts`).
 * **Ist sie die einzige Quelle**, gilt immer, was sie heute nennt (`disc-einzige-quelle.ts`).
 */
import type { Quelle, Release } from '../../shared/types.ts'
import { discNummer } from './disc-termin.ts'
import { istUeberholt, ueberholteMeldungen, weitererTag, type WeitererTag } from './disc-anisearch-weiter.ts'
import { tagDerEinzigenQuelle, tagJeArtikel } from './disc-einzige-quelle.ts'
import { buyUrlNachVerschiebung, discIndexLaden, type DiscIndex } from './disc-ean.ts'
import { quellenName } from './meldungen.ts'
import { readJson } from './util.ts'
import { verschiebungsArtikelVonHand, mitHandartikeln } from './disc-verschiebungen-hand.ts'
import type { VerschiebungsArtikel } from './disc-verschiebungen.ts'

export interface AniSearchTermin {
  datum: string
  /** Tag, an dem der aniSearch-Artikel zuletzt gelesen wurde (`fetchedAt`; der älteste, wenn mehrere Ausgaben denselben Tag nennen). */
  gelesen: string
  url: string
  /** Seit wann aniSearch diesen Tag nennt (frühester Artikel der Nummer), wenn bekannt. */
  seit?: string
}

const ARTIKEL_ID = /article\/(\d+)/
const ohneSchraegstrich = (url: string): string => url.replace(/\/$/, '')

/**
 * „staffel 2", „teil 2" aus einem Namen („Tsubasa Chronicle: Staffel 2 - Vol. 1/3", „Strike Witches (Staffel 2) – Vol. 1"), sonst `''`.
 * Dieselbe Nummer in einer anderen Staffel ist eine andere Ware; „Staffel 1" gilt als keine Angabe, fehlt sie nur auf einer Seite sonst, ist es kein Treffer.
 */
export function staffelVon(name: string): string {
  const m = /\b(staffel|season|teil|part|cour)\s*(\d+)/i.exec(name)
  const art = /^(staffel|season)$/i.test(m?.[1] ?? '') ? 'staffel' : (m?.[1] ?? '').toLowerCase()
  /* aniSearch schreibt „Staffel 1" aus, wo unsere Namen die erste Staffel ohne Angabe lassen (Bocchi the Rock!, Spice and Wolf). */
  return !m || (art === 'staffel' && Number(m[2]) === 1) ? '' : `${art} ${m[2]}`
}

/** Der Tag, den aniSearch für die Nummer dieser Disc nennt — nur bei genau einem Tag und gelesenen Artikeln. */
export function aniSearchTermin(r: Pick<Release, 'name' | 'titleId'>, index: DiscIndex): AniSearchTermin | undefined {
  const nummer = discNummer(r.name)
  if (!nummer || r.titleId === undefined) return undefined
  const treffer = (index.ausgaben[String(r.titleId)] ?? []).filter((a) => {
    const n = discNummer(a.kurz ?? '')
    return n && n.art === nummer.art && n.nr === nummer.nr && staffelVon(a.edition ?? '') === staffelVon(r.name)
  })
  if (new Set(treffer.map((a) => a.datum)).size !== 1) return undefined
  const gelesen = treffer.map((a) => index.artikel[ARTIKEL_ID.exec(a.url ?? '')?.[1] ?? '']?.fetchedAt?.slice(0, 10))
  if (gelesen.some((g) => !g)) return undefined
  const ziel = treffer.find((a) => a.format === 'Blu-ray' && a.url) ?? treffer.find((a) => a.url)
  if (!ziel?.url) return undefined
  const datum = treffer[0]!.datum
  const seit = treffer.flatMap((a) => index.artikel[ARTIKEL_ID.exec(a.url ?? '')?.[1] ?? ''] ?? []).flatMap((a) => (a.tag === datum && a.tagSeit ? [a.tagSeit] : [])).sort()[0]
  return { datum, gelesen: gelesen.map(String).sort()[0]!, url: ziel.url, ...(seit ? { seit } : {}) }
}

/** Adresse → Tag der Veröffentlichung, aus den Anime2You-Vorschlägen. */
export function veroeffentlichungstage(vorschlaege: { articleUrl: string; publishedAt: string }[]): Map<string, string> {
  return new Map(vorschlaege.map((v) => [ohneSchraegstrich(v.articleUrl), v.publishedAt]))
}

/** Die jüngste bekannte Veröffentlichung unter den Quellen des Releases; `undefined`, wenn keine bekannt ist. */
function juengsteMeldung(r: Release, veroeffentlicht: Map<string, string>): string | undefined {
  const tage = r.sources.map((u) => veroeffentlicht.get(ohneSchraegstrich(u))).filter((t): t is string => Boolean(t))
  return tage.sort().at(-1)
}

/**
 * Ohne bekannte Veröffentlichung (Meldung aus dem Vorschlagsbestand gefallen): der Tag, an dem wir unseren Tag aus einer Nicht-aniSearch-Quelle gelesen haben.
 * `gesehenAm` ist die Erstsichtung (`quellenZusammenfuehren`); eine Quelle ist eine feste Meldung, ihr Tag ändert sich nicht, eine spätere Lesung
 * derselben Adresse bestätigt nur dasselbe. Eine spätere Bestätigung durch eine andere Quelle hat eine eigene Adresse und zählt als eigene Lesung.
 * Fehlt `gesehenAm` an einer dieser Quellen, gibt es keine Aussage. Im Bau tragen die Releases die `quellen` noch nicht: dann gilt die Historie.
 */
function gelesenAm(r: Release, historie?: Record<string, Quelle[]>): string | undefined {
  /* Eine wegen aniSearch überholte Quelle (`mitAniSearchBeleg`) bleibt Lesebeleg: sonst findet der zweite Bau-Durchgang keinen Lesetag und setzt den alten Tag zurück (23.11.2026, Sakamoto Days Vol. 2). */
  const zaehlt = (q: Quelle): boolean => q.stand !== 'ueberholt' || Boolean(q.grund?.startsWith('Termin laut aniSearch'))
  const eigene = (r.quellen ?? historie?.[r.slug] ?? []).filter((q) => zaehlt(q) && !/anisearch\.de/.test(q.url))
  if (eigene.some((q) => !q.gesehenAm)) return undefined
  return eigene.map((q) => q.gesehenAm).sort().at(-1)
}

/** Adresse → Tag der Veröffentlichung, nur Artikel mit Verschiebungstabelle. */
export function verschiebungstage(artikel: VerschiebungsArtikel[]): Map<string, string> {
  return veroeffentlichungstage(artikel.filter((a) => a.verschiebungen?.length))
}

/** Nennt aniSearch seinen Tag schon länger, als eine Verschiebung dieser Disc alt ist, hat die Verschiebung recht. */
function verschobenNachAniSearch(r: Release, termin: AniSearchTermin, verschoben: Map<string, string>, historie: Record<string, Quelle[]> | undefined, ueberholt: ReadonlySet<string>): boolean {
  const seit = [...(r.quellen ?? []), ...(historie?.[r.slug] ?? [])]
    .filter((q) => q.sagt === termin.datum && q.gesehenAm && /anisearch\.de/.test(q.url))
    .map((q) => q.gesehenAm)
    .concat(termin.seit ?? [])
    .sort()[0]
  return Boolean(seit) && r.sources.some((u) => !istUeberholt(ueberholt, r.titleId, u) && (verschoben.get(ohneSchraegstrich(u)) ?? '') > seit!)
}

/**
 * Gilt der aniSearch-Tag für dieses Release? Ohne bekannte Veröffentlichung nur als Verschiebung (aniSearch später als unser Tag) und
 * nur nach dem Lesetag unserer Quellen; ein früherer aniSearch-Tag ist dort nicht belegt (Amazon- gegen Verlagstermin, Format).
 */
export function aniSearchGewinnt(r: Release, termin: AniSearchTermin, veroeffentlicht: Map<string, string>, heute: string, historie?: Record<string, Quelle[]>, verschoben: Map<string, string> = new Map(), ueberholt: ReadonlySet<string> = new Set()): boolean {
  const unserer = r.schedule.firstEpisodeDate
  if (!unserer || termin.datum === unserer || termin.datum.endsWith('-12-31')) return false
  if (termin.datum <= heute && unserer > heute) return false
  if (verschobenNachAniSearch(r, termin, verschoben, historie, ueberholt)) return false
  const meldung = juengsteMeldung(r, veroeffentlicht)
  if (meldung) return termin.gelesen > meldung
  const lesung = gelesenAm(r, historie)
  return Boolean(lesung) && termin.datum > unserer && termin.gelesen > lesung!
}

function mitAniSearchBeleg(r: Release, termin: WeitererTag, heute: string): Quelle[] {
  const grund = `Termin laut aniSearch: ${termin.datum}`
  const bisher: Quelle[] = r.quellen ?? r.sources.map((url) => ({ url, name: quellenName(url), gesehenAm: heute, sagt: r.schedule.firstEpisodeDate }))
  const alt = bisher.filter((q) => q.url !== termin.url).map((q) => (q.sagt === termin.datum ? q : { ...q, stand: 'ueberholt' as const, grund }))
  return [...alt, { url: termin.url, name: quellenName(termin.url), gesehenAm: heute, sagt: termin.datum, stand: 'aktuell' }]
}

export interface DiscPruefQuellen {
  index: DiscIndex
  veroeffentlicht: Map<string, string>
  verschoben?: Map<string, string>
}

export function discPruefQuellenLaden(): DiscPruefQuellen {
  const vorschlaege = readJson<{ proposals?: { articleUrl: string; publishedAt: string }[] }>('data/proposals/anime2you.json', {})
  const artikel = mitHandartikeln((vorschlaege.proposals ?? []) as VerschiebungsArtikel[], verschiebungsArtikelVonHand())
  return { index: discIndexLaden(), veroeffentlicht: veroeffentlichungstage(vorschlaege.proposals ?? []), verschoben: verschiebungstage(artikel) }
}

/** Wächter (`pruefeErgebnis`): Disc-Releases, deren angezeigter Tag älter belegt ist als ein abweichender aniSearch-Tag. */
export function discTerminFehler(releases: Release[], heute: string, quellen?: DiscPruefQuellen): string[] {
  const discs = releases.filter((r) => r.releaseType === 'disc')
  if (!discs.length) return []
  const q = quellen ?? discPruefQuellenLaden()
  const ueberholt = ueberholteMeldungen(discs, q.index)
  return discs.flatMap((r) => {
    const weiter = weitererTag(r, q.index)
    if (weiter) return [`Disc „${r.name}": angezeigt ${r.schedule.firstEpisodeDate}, aniSearch nannte diesen Tag früher selbst und jetzt ${weiter.datum} — der spätere Tag muss gelten (lib/disc-anisearch-weiter.ts)`]
    const termin = aniSearchTermin(r, q.index)
    if (!termin || !aniSearchGewinnt(r, termin, q.veroeffentlicht, heute, undefined, q.verschoben, ueberholt)) return []
    return [`Disc „${r.name}": angezeigt ${r.schedule.firstEpisodeDate}, aniSearch nennt ${termin.datum} (gelesen ${termin.gelesen}, nach der jüngsten Meldung) — das neuere belegte Datum muss gelten (lib/disc-anisearch-datum.ts)`]
  })
}

/**
 * Setzt bei Disc-Releases den neueren aniSearch-Tag. Ersetzt die Releases im Array und gibt zurück, was sich geändert hat.
 * `veroeffentlicht`: Adresse einer Meldung → Tag ihrer Veröffentlichung (aus den Anime2You-Vorschlägen).
 */
export function aniSearchDatumAnwenden(
  releases: Release[],
  index: DiscIndex,
  veroeffentlicht: Map<string, string>,
  heute: string,
  historie?: Record<string, Quelle[]>,
  verschoben?: Map<string, string>,
): { name: string; von: string; nach: string }[] {
  const geaendert: { name: string; von: string; nach: string }[] = []
  const ueberholt = ueberholteMeldungen(releases, index)
  const tage = tagJeArtikel(index)
  const gueltig = (r: Release): WeitererTag | undefined => {
    const termin = aniSearchTermin(r, index)
    return weitererTag(r, index) ?? tagDerEinzigenQuelle(r, tage) ?? (termin && aniSearchGewinnt(r, termin, veroeffentlicht, heute, historie, verschoben, ueberholt) ? termin : undefined)
  }
  releases.forEach((r, i) => {
    const termin = r.releaseType === 'disc' ? gueltig(r) : undefined
    if (!termin) return
    const buyUrl = buyUrlNachVerschiebung(r.buyUrl, r.titleId, termin.datum, index)
    const sources = [...new Set([...r.sources, termin.url])]
    const schedule = { ...r.schedule, firstEpisodeDate: termin.datum }
    releases[i] = { ...r, ...(buyUrl ? { buyUrl } : {}), schedule, year: Number(termin.datum.slice(0, 4)), sources, quellen: mitAniSearchBeleg(r, termin, heute) }
    geaendert.push({ name: r.name, von: r.schedule.firstEpisodeDate!, nach: termin.datum })
  })
  return geaendert
}
