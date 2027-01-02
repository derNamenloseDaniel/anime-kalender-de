import {
  type Title, type Release, type ReleaseEvent,
  type DataMeta
} from '../../shared/types.ts'
import { type EntfernterVerweis } from './grundlagen.ts'
import { type AnisearchEintrag, type TmdbTitelEintrag } from './01-quellen.ts'
import { bekannteSeitenAusBestand, schreibeKernUndNews } from './13-5-kerndateien.ts'
import { ergaenzeNamensZusatz } from './13-5-namens-zusatz.ts'
import { gleicheKernAn, pruefeKernGleichBestand } from './13-5-kern-gleich.ts'
import { ergaenzeKennungen } from './13-6-kennungen.ts'
import { ergaenzeTitelRang } from './titel-rang.ts'
import { schreibeWochenDatei } from './13-8-wochen-datei.ts'
import { schreibeWorkerTermine } from './13-9-worker-termine.ts'
import { schreibePatchnotes } from './13-9-patchnotes.ts'
import { ergaenzeErstausgabeAngebot } from './13-7-erstausgabe-angebot.ts'
import { ergaenzeAngebotTermine } from './13-7-angebot-termine.ts'
import { streicheKuenftigeErstausgabeImBau } from './erstausgabe-trotz-deutsch.ts'
import { ergaenzeErwartetTermine } from './13-8-erwartet-termine.ts'
import { todayIso } from '../../shared/time.ts'
import { schreibeZusatzdateien } from './13-4-zusatzdateien.ts'
import { bereinigePruefliste } from './pruefliste-bereinigen.ts'
import { schreibeLueckenTitel } from './luecken-titel.ts'
import { ordneCartoonsZuAnime } from './cartoon-zu-anime.ts'
import { schreibeSprecherIndex } from './sprecher-index.ts'
import { schreibeListen } from './13-3-listen.ts'
import { schreibeKinoZuletzt } from './kino-zuletzt.ts'
import { schreibeAktionen } from './aktionen.ts'
import { schreibeSuchadressenImEndzustand, type OffeneSuche } from './13-3-suchadressen-endzustand.ts'
import { offeneTerminSuchen } from './13-3-termin-suchen.ts'
import { baueAuslieferung } from './13-2-auslieferung.ts'
import { anisearchKennungen } from './anisearch-kennung.ts'
import { schreibeSynopsenUndReichereAn } from './13-1-anreichern.ts'
import { belegeJoynTermine } from './13-1-joyn-termine-belegt.ts'
import { mitBelegstaerke } from '../lib/belegstaerke.ts'
import { ergaenzeSaetze } from './handlung-satz-einbinden.ts'
import { lagereCartoonHandlungenAus } from './cartoon-handlungen.ts'
import { ergaenzeDeutscheFolgenzahl } from './deutsche-folgenzahl-einbinden.ts'
import { jwNeinAnSeite } from './kanal-erbt-anbieter.ts'
import { tonDerKanalWege } from './deutsch-nicht-gegen-sprach-termin.ts'
import { setzePrimeTeileImBau } from './13-1-prime-teile.ts'
import { kennzeichneBelegeAusDateien } from './beleg-art-laden.ts'
import { bereinigeCrFolgenwege } from '../lib/cr-folgenweg.ts'
import { schliesseSpaeteLuecken } from './urteil-schliesst-luecken.ts'
import { entferneGesperrteWegeImBau, streicheGesperrteBelegeImBau } from './gesperrte-belege-streichen.ts'
import { uebernehmeSpaeteBefunde } from './offene-befunde-spaet.ts'
import { log } from '../lib/util.ts'
import { loadDubChecks, roheHandbelege } from '../lib/dub-confirmed.ts'
import { setzeSpaetestensSeit } from './erstausgabe-spaetestens.ts'
import { kennzeichneGemeldet } from '../../shared/anbieter-stand.ts'
import { kennzeichneNachzumessen, vorRueckkehrGemessen } from '../../shared/rueckkehr-nachmessen.ts'
import { ladeGeschichten } from '../lib/titel-geschichte.ts'
import { entferneUeberholteHinweise } from './13-0-stand-vor-hinweis.ts'
import { markiereNummernspruengeImBau } from './nummernsprung-markieren.ts'
import { type IstTot } from '../lib/adresse-tot.ts'
import { type StaffelSammel } from './staffel-titel.ts'

/** Eingaben der Schreibphase; der Bau reicht sie aus den früheren Phasen durch. */
export interface DatensatzEingaben {
  allTitles: Title[]
  releases: Release[]
  kanalJeAdresse: Map<string, string | undefined>
  /** Streams, deren Tonspur nur die Streaming-Availability-API belegt (Schlüssel `motnTonSchluessel`). */
  motnTon: ReadonlySet<string>
  anisearch: Record<string, AnisearchEintrag>
  tmdbTitles: Record<string, TmdbTitelEintrag>
  mitStimmen: Set<number>
  verschoben: Title[]
  verweiseEntfernt: EntfernterVerweis[]
  titles: Map<number, Title>
  jpStartAnzeige: Map<number, string>
  events: ReleaseEvent[]
  istTot: IstTot
  /** Suchadressen, die der Bau entfernt hat; die Liste entsteht erst hier, im Endzustand. */
  suchOffen: OffeneSuche[]
  meta: DataMeta
  /** Termine, die ein Handbeleg widerlegt hat (`entferneWiderlegte`); sie zählen in `meta.anbieterStand` mit. */
  ohneAngebot: Release[]
}

/** Nach Terminadressen und Belegen: Was dann nur ein Magazin sagt, heißt „gemeldet“. */
function setzeAnbieterStand({ releases, events, titles, meta, ohneAngebot }: Pick<DatensatzEingaben, 'releases' | 'events' | 'titles' | 'meta' | 'ohneAngebot'>): void {
  const belege = loadDubChecks()
  meta.anbieterStand = kennzeichneGemeldet({ releases, events, titles, widerlegt: ohneAngebot }, belege)
  log(`Anbieter-Stand je Quelle: ${JSON.stringify(meta.anbieterStand)}`)
  const alt = vorRueckkehrGemessen(ladeGeschichten(), releases, belege, todayIso())
  const wege = kennzeichneNachzumessen({ releases, events, titles }, alt)
  log(`Vor der Rückkehr gemessen: ${alt.size} Titel und Anbieter, ${wege} Weg(e) ohne Folgenangabe`)
}

/** „Im Angebot seit“ aus aniSearchs Erstausgabe, mit den aniSearch-Kennungen als Quelle. */
function ergaenzeErstausgaben(titles: Map<number, Title>, releases: Release[]): void {
  const kennungen = anisearchKennungen([...titles.values()].map((t) => ({ id: t.id, mal: t.malId })))
  ergaenzeErstausgabeAngebot({ titles: titles.values(), releases, kennungen })
}

/** Die Ausgaben neben dem Datensatz: Wochendatei, Termine für den Worker, Patch Notes. */
function schreibeNebenausgaben(): void {
  schreibeWochenDatei()
  schreibeWorkerTermine()
  schreibePatchnotes()
}

export function schreibeDatensatz({
  allTitles,
  releases,
  kanalJeAdresse,
  motnTon,
  anisearch,
  tmdbTitles,
  mitStimmen,
  verschoben,
  verweiseEntfernt,
  titles,
  jpStartAnzeige,
  events,
  istTot,
  suchOffen,
  meta,
  ohneAngebot,
}: DatensatzEingaben, staffelSammel: StaffelSammel[] = []) {
  /* Der vorige Bestand muss vor dem ersten Schreiben von titles.json gelesen werden (`13-3-listen`). */
  const bekannteSeiten = bekannteSeitenAusBestand()
  const { trenneQuelle, synopses, annKennungen, trailer } = schreibeSynopsenUndReichereAn({ allTitles, releases, kanalJeAdresse, istTot })

  const joynBelegt = belegeJoynTermine(allTitles, releases, events)
  if (joynBelegt) log(`${joynBelegt} Joyn-Termin(e) ohne ≈: Tag aus belegtem Plan, Uhrzeit = Sendeende (abgeleitet)`)

  const spaet = schliesseSpaeteLuecken(allTitles, releases)
  if (spaet) log(`${spaet} spät entstandene Weg(e) über das Urteil aus Stufe 3 belegt`)
  uebernehmeSpaeteBefunde(allTitles)

  tonDerKanalWege(allTitles, releases, jwNeinAnSeite())
  setzePrimeTeileImBau(allTitles, istTot) // nach Terminadressen und Kanal-Ton, vor den Belegen am Weg
  kennzeichneBelegeAusDateien(allTitles, motnTon, releases)
  bereinigeCrFolgenwege(allTitles, verweiseEntfernt) // erst hier stehen dub und dubBeleg
  streicheGesperrteBelegeImBau(allTitles)
  entferneGesperrteWegeImBau(allTitles, [...releases, ...events])
  streicheKuenftigeErstausgabeImBau(allTitles)
  setzeSpaetestensSeit(allTitles, roheHandbelege())
  entferneUeberholteHinweise(allTitles)
  markiereNummernspruengeImBau(allTitles)
  setzeAnbieterStand({ releases, events, titles, meta, ohneAngebot })

  const { slim } = baueAuslieferung({
    allTitles: mitBelegstaerke(allTitles, releases, motnTon),
    anisearch,
    tmdbTitles,
    trenneQuelle,
    synopses,
    mitStimmen,
    annKennungen,
    trailer,
    releases,
    verschoben,
    verweiseEntfernt,
  })

  ergaenzeSaetze(synopses, new Set([...slim, ...verschoben].map((t) => t.id)))
  ergaenzeDeutscheFolgenzahl(synopses, new Map([...titles.values()].map((t) => [t.id, t.episodes])))
  const releasesVorAngebot = releases.length
  ergaenzeErstausgaben(titles, releases)
  schreibeListen({ slim, tmdbTitles, releases, titles, istTot })
  schreibeSuchadressenImEndzustand(suchOffen, slim, offeneTerminSuchen(releases, allTitles))
  ergaenzeAngebotTermine({ events, releases, ab: releasesVorAngebot, slim, titles })
  schreibeKinoZuletzt(titles, tmdbTitles)
  schreibeAktionen()

  schreibeZusatzdateien({ titles, anisearch, slim, verschoben, releases, synopses, jpStartAnzeige, staffelSammel })
  ergaenzeErwartetTermine({ events, releases, heute: todayIso() }) // nach `ohne-synchro.json` (liest die Ankündigungen mit `erwartet`), vor `events.json`
  bereinigePruefliste(slim)
  schreibeLueckenTitel(slim, synopses)
  ordneCartoonsZuAnime(istTot, releases)
  lagereCartoonHandlungenAus()
  schreibeSprecherIndex({ ausgeliefert: new Set(slim.map((t) => t.id)) })
  ergaenzeNamensZusatz({ titles, releases, events })
  gleicheKernAn() // nach allen Schritten, die Felder an titles.json schreiben, vor den Prüfungen und Schnitten am Kern
  const { newsFuerRss } = schreibeKernUndNews({ releases, events, titles, meta, bekannteSeiten })
  ergaenzeKennungen(); ergaenzeTitelRang()
  pruefeKernGleichBestand({ titles, releases })
  schreibeNebenausgaben()
  return { newsFuerRss }
}
