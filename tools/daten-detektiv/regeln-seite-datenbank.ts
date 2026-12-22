/**
 * Seiten-Detektiv, Rundgang vom 22.12.2026: die Datenbank gegen sich selbst und gegen das Titelpanel (DD-33 bis DD-36, DD-40).
 * Geprüft werden die Titel, die die Datenbank ohne den Schalter „Anime ohne deutsche Synchro“ zeigt. Gerechnet wird mit den Funktionen der Oberfläche
 * (`stufeTitelEin`, `titleStatus`, `antwortKopf`, `filterTitles`, `kartenPlattform`). Wirkung und Zahlen: `docs/wissen/daten-detektiv/seiten-detektiv-rundgang.md`.
 */
import { antwortKopf } from '../../web/src/components/detail/antwort-kopf.tsx'
import { stufeTitelEin, ueberschriftSagtStatus, type RelevanzArt } from '../../web/src/lib/db-relevanz.ts'
import { EMPTY_FILTERS, filterTitles } from '../../web/src/lib/filters.ts'
import { translate } from '../../web/src/lib/i18n.tsx'
import { trifftGenau, woerter } from '../../web/src/lib/search.ts'
import { istOhneBelegteSynchro } from '../../web/src/lib/titel-sortierung.ts'
import { kartenPlattform } from '../../web/src/lib/wege-filter.ts'
import { titleStatus } from '../../shared/logic.ts'
import { anzeigeName } from '../../shared/titles.ts'
import { anbieterName, STATUS_LABEL, type Release, type ReleaseStatus, type Title } from '../../shared/types.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'
import { sichtVon, type Antwort, type Sicht } from './seite-sicht.ts'

const UEBERSCHRIFT: Record<RelevanzArt, string> = { laeuft: 'Läuft jetzt', bald: 'Demnächst', erschienen: 'Schon erschienen', unbekannt: 'Termin unbekannt' }

/** Status-Pillen, die der Überschrift widersprechen. „Läuft“ unter „Schon erschienen“ (One Piece: weiterer Anbieter) ist eine zweite Auskunft, kein Widerspruch. */
const WIDERSPRICHT: Partial<Record<RelevanzArt, ReleaseStatus[]>> = { erschienen: ['tba', 'unbekannt'], bald: ['erschienen', 'abgeschlossen'] }

const kacheln = (b: Bestand): Title[] => b.titles.filter((t) => !istOhneBelegteSynchro(t))
const fund = (t: Title, text: string): Treffer => ({ schluessel: String(t.id), text: `${titelName(t)}: ${text}`, ort: `/t/${t.slug}/` })

/** DD-33: Die Kachel steht unter „Schon erschienen“ und trägt die Pille „TBA“ oder „Termin unbekannt“ (oder steht unter „Demnächst“ und trägt „Erschienen“). */
export function ueberschriftGegenPille(b: Bestand): Regel {
  const s = sichtVon(b)
  const liste = kacheln(b)
  const treffer: Treffer[] = []
  for (const t of liste) {
    const releases = s.releasesVon(t.id)
    const { art } = stufeTitelEin(t, releases, s.heute)
    const status = titleStatus(releases, s.heute, t)
    if (ueberschriftSagtStatus(art, status) || !WIDERSPRICHT[art]?.includes(status)) continue
    treffer.push(fund(t, `Kachel unter „${UEBERSCHRIFT[art]}“ trägt „${STATUS_LABEL[status]}“`))
  }
  return regel('DD-33', 'Datenbank: Überschrift und Status-Pille widersprechen sich', 'Besucher hält einen erschienenen Titel für noch nicht erschienen, der Statusfilter ordnet ihn falsch ein', liste.length, treffer)
}

/**
 * Passt die Gruppe der Datenbank zur Antwort des Kastens? Antworten ohne deutsche Fassung prüft DD-35. „Fertig“ ohne Gesamtzahl („128 Folgen auf Deutsch“,
 * nicht „Alle N“) behauptet kein Ende und passt zu „Läuft jetzt“ (Beyblade X: RTL+ zeigt wöchentlich neue Folgen; Hinweis am PR 7788).
 */
function gruppeWiderspricht(art: RelevanzArt, a: Antwort): boolean {
  if (art === 'laeuft' && a?.art === 'fertig' && !a.gesamt) return false
  const erschienen = a?.art === 'fertig' || a?.art === 'teilweise' || (a?.art === 'film' && a.hatSynchro)
  if (art === 'erschienen') return a?.art === 'laeuft'
  return (art === 'laeuft' || art === 'bald') && erschienen
}

/** DD-34: Die Datenbank führt den Titel unter „Schon erschienen“, das Panel nennt die nächste Folge; oder „Läuft jetzt“ / „Demnächst“ über einem fertigen Titel. */
export function gruppeGegenKasten(b: Bestand): Regel {
  const s = sichtVon(b)
  const liste = kacheln(b)
  const treffer: Treffer[] = []
  for (const t of liste) {
    const a = s.antwortVon(t)
    const { art, ab } = stufeTitelEin(t, s.releasesVon(t.id), s.heute)
    if (!gruppeWiderspricht(art, a)) continue
    const kasten = a?.art === 'laeuft' ? `nennt ${a.haupt.episode ? `Folge ${a.haupt.episode}` : 'den Start'} am ${a.haupt.date}` : 'sagt „auf Deutsch erschienen“'
    treffer.push(fund(t, `Datenbank „${UEBERSCHRIFT[art]}“${ab ? ` (ab ${ab})` : ''}, Kasten ${kasten}`))
  }
  return regel('DD-34', 'Datenbank-Gruppe und Antwortkasten widersprechen sich', 'Laufende Serie fehlt unter „Läuft jetzt“, oder ein schon erschienener Titel steht unter „Demnächst“', liste.length, treffer)
}

const NEIN = new Set([translate('antwort.ohneTitel'), translate('antwort.filmOhneTitel')])

/** Der Hauptsatz des Kastens, wie das Panel ihn schreibt; hier nur für Antworten ohne deutsche Fassung. */
function hauptsatz(t: Title, a: NonNullable<Antwort>, s: Sicht): unknown {
  return antwortKopf({ antwort: a, relativImSatz: (d) => d, T: translate as never, betont: (x) => x, ohneSprachbeleg: undefined, releases: s.releasesVon(t.id), folgenZahl: undefined, deSeitNeben: '', title: s.panelTitel(t), today: s.heute }).haupt
}

const beleg = (r: Release): string => `${anbieterName(r.platform, r.sender)} ${r.schedule.firstEpisodeDate}`

/** DD-35: Die Datenbank zeigt den Titel unter denen mit deutscher Fassung, sein Panel sagt „Noch keine deutsche Fassung“. */
export function kastenVerneint(b: Bestand): Regel {
  const s = sichtVon(b)
  const liste = kacheln(b)
  const treffer: Treffer[] = []
  for (const t of liste) {
    const a = s.antwortVon(t)
    if ((a?.art !== 'ohne' && a?.art !== 'film') || !NEIN.has(String(hauptsatz(t, a, s)))) continue
    const releases = s.releasesVon(t.id)
    treffer.push(fund(t, `Kasten sagt „Noch keine deutsche Fassung“, die Datenbank zeigt ihn zwischen den Titeln mit deutscher Fassung${releases.length ? `; Kalender: ${releases.map(beleg).join(', ')}` : ''}`))
  }
  return regel('DD-35', 'Kasten verneint die deutsche Fassung, die Datenbank führt sie', 'Besucher öffnet einen Titel aus der Liste mit deutscher Fassung und liest „Noch keine deutsche Fassung“, teils mit deutscher DVD darunter', liste.length, treffer)
}

/**
 * DD-36: Wer den Namen der Kachel in die Suche schreibt, bekommt sie nicht. Gesucht wird nur in diesem einen Titel (samt Synonymen): Findet die Suche ihn dort
 * nicht, findet sie ihn auch im Bestand nicht. Anlass: Der Anzeigename wird eingedeutscht („Part 2“ → „Teil 2“), die Suche liest den Rohnamen.
 */
export function sucheFindetNameNicht(b: Bestand): Regel {
  const s = sichtVon(b)
  const liste = kacheln(b)
  const daten = { releasesByTitle: new Map() } as never
  const treffer = liste
    .filter((t) => {
      const name = anzeigeName(t)
      const gefunden = filterTitles([t], daten, { ...EMPTY_FILTERS, search: name }, s.heute, new Set()).length > 0
      return !gefunden && !trifftGenau(woerter(name), b.synonyme?.[t.id] ?? [])
    })
    .map((t) => fund(t, `Suche nach „${anzeigeName(t)}“ (so steht es auf der Kachel) findet den Titel nicht`))
  return regel('DD-36', 'Suche findet den angezeigten Namen nicht', 'Besucher sucht den Titel, wie die Seite ihn nennt, und liest „0 Ergebnisse“', liste.length, treffer)
}

const KEIN_STREAM = new Set(['disc', 'tv', 'kino'])

/** DD-40: Die Kachel nennt nur DVD, Fernsehen oder Kino, obwohl ein Streaming-Anbieter den Titel auf Deutsch führt. */
export function kachelNenntKeinenStream(b: Bestand): Regel {
  const s = sichtVon(b)
  const mitStream = kacheln(b).filter((t) => (t.streams ?? []).some((w) => w.dub === true))
  const treffer: Treffer[] = []
  for (const t of mitStream) {
    const p = kartenPlattform(t, s.releasesVon(t.id), EMPTY_FILTERS.excluded)
    if (!p || !KEIN_STREAM.has(p)) continue
    const wege = [...new Set(t.streams.filter((w) => w.dub === true).map((w) => anbieterName(w.platform)))]
    treffer.push(fund(t, `Kachel nennt „${anbieterName(p)}“, auf Deutsch streambar bei ${wege.join(', ')}`))
  }
  return regel('DD-40', 'Kachel nennt DVD, TV oder Kino statt des Streams', 'Besucher glaubt, der Titel sei nur auf Disc oder im Fernsehen zu haben', mitStream.length, treffer)
}
