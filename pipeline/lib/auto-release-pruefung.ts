/**
 * **Was ein automatischer Termin über seine Quelle nicht behaupten darf** (10.10.2026, Beerus: OmU-Meldung als
 * Synchro-Start, Simulcast als „Alle Folgen"). Läuft im Bau gegen das ausgelieferte Ergebnis (`13-5-kerndateien.ts`);
 * ein Treffer bricht den Bau ab.
 *
 * Der Wochentakt wird erst je Artikel gesucht, dann je Titel (22.12.2026, Streaming-Guide KW 52: „Neue Episoden erscheinen wöchentlich“
 * stand bei »Disney Twisted-Wonderland« und hielt den ganzen Sammel-PR an). Der Alarm entfällt nur, wenn beides belegt ist: Die eigene Zeile
 * des Titels nennt keinen Wochentakt, und jede Stelle mit Wochentakt nennt einen anderen Titel (`gehoertNachbarn`). Im Zweifel bleibt er.
 */
import type { Release } from '../../shared/types.ts'
import { taktDerMeldung, type Vorschlag } from './meldungen.ts'
import { spracheDerMeldung } from './sprachbefund.ts'
import { hatHandbelegQuelle } from './deutsch-belegt.ts'
import { namensWoerter } from './sammel-titel.ts'

/** Was ein Artikel über genau einen Titel sagt: der Titel wie dort geschrieben („Oshi no Ko – Staffel 1“) und der Wortlaut seiner Zeile. */
export interface TitelZeile {
  url: string
  titel: string
  text: string
}

/** Vergleichsform eines Titels; „Staffel 1“ am Ende meint dasselbe wie keine Angabe. */
const kern = (titel: string): string => namensWoerter(titel).join(' ').replace(/ (?:staffel|season) 1$/, '')

/** So heißt der Termin: im Bestand und in der Zeile, aus der er stammt (`herkunft`: „Automatisch übernommen aus „»X« – Staffel 2".“). */
function namenDesTermins(r: Release): Set<string> {
  const zeile = /^Automatisch übernommen aus „»([^«]+)«([^"]*)"/.exec(r.herkunft ?? '')
  return new Set([kern(r.name), ...(zeile ? [kern(zeile[1]! + zeile[2]!)] : [])])
}

const nenntWochentakt = (text: string): boolean => taktDerMeldung({ articleTitle: text }) === 'woechentlich'

/**
 * Nennt die Stelle nur andere Titel? Ein Name, der im anderen steckt („Black Clover“ in „Black Clover Second Season“), gilt als derselbe,
 * auch wenn die Fundstelle mitten im Namen abbricht. Eine Stelle ohne Titel („zwei neue Simulcasts für Winter 2027“) meint alle Titel des
 * Artikels, außer sie kündigt daneben Katalogtitel an („zwei Katalogtitel und zwei Simulcasts“). Ein Sendeplatz („wöchentlicher Anime-Block“,
 * »Anime Night«) ist kein Titel und meint alle.
 */
function meintAndere(stelle: string, namen: Set<string>): boolean {
  if (/anime[- ](?:block|night)/i.test(stelle)) return false
  const genannt = [...stelle.matchAll(/»([^«]+)/g)].map((m) => kern(m[1]!))
  if (!genannt.length) return /katalogtitel/i.test(stelle)
  return genannt.every((g) => [...namen].every((n) => !g.includes(n) && !n.includes(g)))
}

/** Gehört jeder Wochentakt des Artikels einem anderen Titel als dem des Termins? */
function gehoertNachbarn(r: Release, meldungen: Vorschlag[], zeilen: TitelZeile[]): boolean {
  const imArtikel = zeilen.filter((z) => z.url === r.sources[0])
  if (!imArtikel.length) return false
  const namen = namenDesTermins(r)
  const eigene = imArtikel.filter((z) => namen.has(kern(z.titel)))
  if (!eigene.length || eigene.some((z) => nenntWochentakt(z.text))) return false
  return meldungen.flatMap((v) => [v.articleTitle, ...(v.dates ?? []).map((d) => d.context)]).filter(nenntWochentakt).every((s) => meintAndere(s, namen))
}

export function autoReleaseWidersprueche(releases: Release[], vorschlaege: Vorschlag[], zeilen: TitelZeile[] = []): string[] {
  const jeAdresse = new Map<string, Vorschlag[]>()
  for (const v of vorschlaege) {
    const liste = jeAdresse.get(v.articleUrl)
    if (liste) liste.push(v)
    else jeAdresse.set(v.articleUrl, [v])
  }
  const fehler: string[] = []
  for (const r of releases) {
    if (!r.automatisch || r.platform === 'disc' || r.platform === 'tv' || r.platform === 'rtlplus') continue
    const quellen = jeAdresse.get(r.sources[0] ?? '') ?? []
    if (!quellen.length) continue
    if (!r.sprache && !hatHandbelegQuelle(r) && !quellen.some((v) => spracheDerMeldung(v) === 'ja'))
      fehler.push(`"${r.slug}": Quelle sagt keine deutsche Synchro zu, der Termin ist nicht gekennzeichnet (sprache)`)
    const einzel = quellen.filter((v) => !v.dates?.every((d) => d.context === 'Sammelartikel'))
    const wochentakt = einzel.filter((v) => taktDerMeldung(v) === 'woechentlich')
    if (r.releaseType === 'batch' && !r.schedule.episodeCount && !r.dateMeaning && wochentakt.length && !gehoertNachbarn(r, wochentakt, zeilen))
      fehler.push(`"${r.slug}": Quelle nennt einen Wochentakt, der Termin steht als „alle Folgen" (batch)`)
  }
  return fehler
}
