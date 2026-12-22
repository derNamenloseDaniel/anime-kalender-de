/**
 * **Was ein automatischer Termin über seine Quelle nicht behaupten darf** (10.10.2026, Beerus: OmU-Meldung als
 * Synchro-Start, Simulcast als „Alle Folgen"). Läuft im Bau gegen das ausgelieferte Ergebnis (`13-5-kerndateien.ts`);
 * ein Treffer bricht den Bau ab.
 *
 * Der Wochentakt wird erst je Artikel gesucht, dann je Titel (22.12.2026, Streaming-Guide KW 52): Nennt der Artikel einen Wochentakt,
 * die eigene Zeile des Titels aber keinen, gehört der Takt einem Nachbarn und der Alarm entfällt. Ohne eigene Zeile bleibt der Alarm.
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

/** Hat der Titel im Artikel eigene Zeilen, und nennt keine davon einen Wochentakt? */
function eigeneZeileOhneTakt(r: Release, zeilen: TitelZeile[]): boolean {
  const namen = namenDesTermins(r)
  const eigene = zeilen.filter((z) => z.url === r.sources[0] && namen.has(kern(z.titel)))
  return eigene.length > 0 && eigene.every((z) => taktDerMeldung({ articleTitle: z.text }) !== 'woechentlich')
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
    if (r.releaseType === 'batch' && !r.schedule.episodeCount && !r.dateMeaning && einzel.some((v) => taktDerMeldung(v) === 'woechentlich') && !eigeneZeileOhneTakt(r, zeilen))
      fehler.push(`"${r.slug}": Quelle nennt einen Wochentakt, der Termin steht als „alle Folgen" (batch)`)
  }
  return fehler
}
