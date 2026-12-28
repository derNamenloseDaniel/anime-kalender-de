/**
 * **Wann ein verschwundener Termin zurückgezogen ist und wann nicht** (28.12.2026: zwölf Meldungen sagten es zu Unrecht). Der Verlauf
 * (`news-verlauf.ts`) sieht nur, dass ein Termin fehlt; hier steht, was das heißt.
 */
import type { NewsArt, PlatformId } from '../../shared/types.ts'
import { anbieterName } from '../../shared/types.ts'
import type { DatiertNews, TerminVerlauf } from './news-verlauf.ts'

const tag = (d: string | undefined) => (d ?? '').slice(0, 10)

/** Meldungen, deren Aussage der Tag selbst ist; Takt, Rhythmus und Verspätung sagen mehr. */
export const istTermin = (art: NewsArt): boolean => art === 'angekuendigt' || art === 'nachgetragen' || art === 'disc'

/** Ein Stand im Gedächtnis oder eine Meldung von heute. */
type Stand = TerminVerlauf | DatiertNews
const titelVon = (s: Stand): number => ('titelId' in s ? s.titelId : s.titel.id)

const gleicherTag = (a: Stand, b: Stand): boolean => tag(a.datum) === tag(b.datum)

/** Dieselbe Aussage zu einem Termin: gleiche Art, gleicher Tag, gleicher Titel (ein Termin kann den Titel wechseln). */
const gleicheAussage = (a: Stand, b: Stand): boolean => a.art === b.art && gleicherTag(a, b) && titelVon(a) === titelVon(b)

/**
 * Was an die Stelle einer abgelösten Fassung trat: der nächste Stand derselben Art mit einem anderen Tag. Takt-Meldungen sind je Tag eigene Aussagen,
 * eine andere löst sie nicht ab.
 */
export const nachfolgerVon = (alt: TerminVerlauf, spaetere: readonly Stand[]): Stand | undefined =>
  alt.art === 'takt' ? undefined : spaetere.find((k) => k.art === alt.art && !gleicherTag(k, alt))

/**
 * Derselbe Stand zweimal hintereinander ist einer (28.12.2026, Yaiba: Der Termin verschwand, kam wieder und verschwand erneut, die Meldung löste sich
 * selbst ab). Die erste Fassung bleibt, mit dem letzten Tag des Verschwindens. Wechselten sich zwei Tage ab, bleibt die Folge erhalten.
 */
export function ohneWiederholung(kette: readonly TerminVerlauf[]): TerminVerlauf[] {
  const folge: TerminVerlauf[] = []
  for (const v of kette) {
    const letzte = folge.at(-1)
    if (!letzte || !gleicheAussage(letzte, v)) folge.push(v)
    else if (v.wegAm) folge[folge.length - 1] = { ...letzte, wegAm: v.wegAm }
  }
  return folge
}

/**
 * Die abgelöste Fassung an Platz `i`, wenn sie noch etwas sagt: Kam derselbe Stand später wieder oder gilt er heute, spricht der spätere. Quelle und
 * Sicherheit sind die, mit denen er zuerst dastand.
 */
export function fassungAn(kette: readonly TerminVerlauf[], i: number, aktuell: readonly DatiertNews[]): TerminVerlauf | undefined {
  const alt = kette[i]!
  if ([...kette.slice(i + 1), ...aktuell].some((k) => gleicheAussage(k, alt))) return undefined
  const erste = kette.find((k) => gleicheAussage(k, alt))!
  return { ...alt, quelle: erste.quelle, geschaetzt: erste.geschaetzt }
}

/**
 * Stand die Sendung an ihrem Tag noch im Programm, lief sie: Das TV-Programm führt nur kommende Sendungen, der Termin fällt danach von selbst
 * weg („Das letzte Einhorn“, RTLZWEI, 25.12.2026). Ohne `wegAm` (Bestand vor dem 28.12.2026) gilt der Tag der Meldung: Da stand er noch.
 */
export const wurdeGesendet = (alt: TerminVerlauf): boolean => alt.platform === 'tv' && istTermin(alt.art) && tag(alt.wegAm ?? alt.am) >= tag(alt.datum)

const zusage = (titelId: number, anbieter: string): string => `${titelId}|${anbieter.toLowerCase()}`
const artikel = (v: TerminVerlauf): string => `${v.wurzel}|${v.platform}|${tag(v.datum)}|${v.quelle}`

/**
 * Hat der Anbieter die Synchro des Titels weiter angekündigt, ohne Tag? Dann fiel nur der Tag der Fassung mit Untertiteln weg (elf Winter-Titel bei
 * Crunchyroll, Anime2You 1086054: „Start: 9. Januar 2027, Sprache: Japanisch (UT), Deutsch (Termin offen)“). Hing derselbe Artikel mit demselben Tag
 * auch an einem anderen Titel der Reihe (Spice and Wolf II statt „Merchant Meets the Wise Wolf“), gilt das für beide.
 */
export function synchroBleibtAngekuendigt(datiert: readonly DatiertNews[], vergangen: Readonly<Record<string, TerminVerlauf[]>>): (alt: TerminVerlauf) => boolean {
  const zusagen = new Set<string>()
  for (const m of datiert) {
    if (m.omu !== 'synchro-angekuendigt') continue
    const anbieter = m.platform ? anbieterName(m.platform) : m.anbieter
    if (anbieter) zusagen.add(zusage(m.titel.id, anbieter))
  }
  const direkt = (v: TerminVerlauf): boolean => v.art === 'angekuendigt' && v.platform !== undefined && zusagen.has(zusage(v.titelId, anbieterName(v.platform as PlatformId)))
  const ausArtikel = new Set(Object.values(vergangen).flat().filter((v) => v.quelle && direkt(v)).map(artikel))
  return (alt) => direkt(alt) || (alt.art === 'angekuendigt' && ausArtikel.has(artikel(alt)))
}
