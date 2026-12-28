/**
 * Was ein Besucher heute sieht, einmal je Bestand gerechnet: Releases ohne die Fassungen, die nur Untertitel haben (`fuerBesucher`, wie `web/src/lib/data.ts`),
 * der Titel, wie das Panel ihn bekommt, und die Antwort des Kastens. Die Regeln DD-33 bis DD-43 fragen dieselben Titel; ohne Merker liefe `berechneAntwort` je Regel neu.
 */
import { berechneAntwort } from '../../web/src/components/detail/antwort-berechnen.ts'
import { erstausgabeAlsNeuigkeit } from '../../web/src/components/detail/antwort-regeln.ts'
import { titelMitTerminBereichen } from '../../web/src/components/detail/stream-bereiche.ts'
import { EMPTY_FILTERS, filterTitles } from '../../web/src/lib/filters.ts'
import { verfuegbarLautPanel } from '../../web/src/lib/verpasst-stream.ts'
import type { Verfuegbar } from '../../web/src/lib/verpasst.ts'
import { kartenPlattform } from '../../web/src/lib/karten-plattform.ts'
import { fuerBesucher } from '../../shared/nur-deutsch.ts'
import type { Release, ReleaseEvent, Title } from '../../shared/types.ts'
import { jeTitel, jetztVon, tagUndUhr, type SeitenBestand } from './seite-hilfen.ts'

export type Antwort = ReturnType<typeof berechneAntwort>

export interface Sicht {
  jetzt: Date
  /** Heute in Berlin. */
  heute: string
  releases: Release[]
  events: ReleaseEvent[]
  releasesVon: (titelId: number) => Release[]
  /**
   * Der Titel im Panel: Folgenbereiche um den Wochenplan ergänzt (`titelMitTerminBereichen`). Ohne den Schritt zählte der Kasten bei Ranma ½ Staffel 3
   * „4 von 12“, das Panel sagt „Alle 12 Folgen“ (Fehlalarm der ersten Fassung, im Browser gegengeprüft). Die Kachel der Datenbank liest den Titel roh.
   */
  panelTitel: (t: Title) => Title
  antwortVon: (t: Title) => Antwort
  /** Meldet das Panel die Erstausgabe als „erstmals auf Deutsch“? */
  neuigkeitVon: (t: Title) => boolean
  /** Findet die Suche der Datenbank den Titel unter diesem Namen? */
  sucheFindet: (t: Title, name: string) => boolean
  /** Der Anbieter, den die Kachel nennt. */
  kachelPlattform: (t: Title) => ReturnType<typeof kartenPlattform>
  /** Was „Verpasst?“ über das Panel weiß. */
  verfuegbar: Verfuegbar
}

/** Merkt sich das Ergebnis je Titel. */
function gemerkt<R>(rechne: (t: Title) => R): (t: Title) => R {
  const je = new Map<Title, R>()
  return (t) => {
    if (!je.has(t)) je.set(t, rechne(t))
    return je.get(t)!
  }
}

function baueSicht(b: SeitenBestand): Sicht {
  const jetzt = jetztVon(b)
  const { heute, uhr } = tagUndUhr(jetzt)
  const releases = fuerBesucher(b.releases)
  const je = jeTitel(releases)
  const releasesVon = (id: number): Release[] => je.get(id) ?? []
  const panelTitel = gemerkt((t) => titelMitTerminBereichen(t, releasesVon(t.id), jetzt) ?? t)
  const antwortVon = gemerkt((t) => berechneAntwort({ title: panelTitel(t), releases: releasesVon(t.id), today: heute, jetzt }))
  const neuigkeitVon = (t: Title): boolean => erstausgabeAlsNeuigkeit(t, heute, releasesVon(t.id))
  const ohneReleases = { releasesByTitle: new Map() } as never
  const sucheFindet = (t: Title, name: string): boolean => filterTitles([t], ohneReleases, { ...EMPTY_FILTERS, search: name }, heute, new Set()).length > 0
  const kachelPlattform: Sicht['kachelPlattform'] = (t) => kartenPlattform(t, releasesVon(t.id), EMPTY_FILTERS.excluded)
  const verfuegbar = verfuegbarLautPanel({ titleById: new Map(b.titles.map((t) => [t.id, t])), releasesByTitle: je }, heute, uhr)
  return { verfuegbar, jetzt, heute, releases, events: fuerBesucher(b.events), releasesVon, panelTitel, antwortVon, neuigkeitVon, sucheFindet, kachelPlattform }
}

const SICHTEN = new WeakMap<SeitenBestand, Sicht>()

export function sichtVon(b: SeitenBestand): Sicht {
  const da = SICHTEN.get(b)
  if (da) return da
  const neu = baueSicht(b)
  SICHTEN.set(b, neu)
  return neu
}
