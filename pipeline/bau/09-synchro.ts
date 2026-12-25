import { type Title, type Release } from '../../shared/types.ts'
import { type CrunchyrollEntry } from '../lib/crunchyroll.ts'
import { type CrDubData } from '../lib/crunchyroll-dub.ts'
import { type AdnData } from '../lib/adn.ts'
import { type KatalogEintrag } from '../lib/anilist.ts'
import { hebeFolgenzahlAnnahmeAuf } from '../lib/folgenzahl-belegt.ts'
import { hebeFolgenzahlDurchAnilistAuf } from '../lib/folgenzahl-anilist.ts'
import { hebeFolgenzahlAufBeobachtung } from '../lib/folge-ueber-anzahl.ts'
import { log, readJson } from '../lib/util.ts'
import { todayIso } from '../../shared/time.ts'
import { type EntfernterVerweis } from './grundlagen.ts'
import { type AnisearchEintrag, type TmdbTitelEintrag } from './01-quellen.ts'
import { sammleBelege } from './09-1-belege.ts'
import { werteLinkpruefungAus } from './09-2-linkpruefung.ts'
import { uebernehmePrimeUndCrVorschlaege } from './09-3-prime.ts'
import { werteCrunchyrollDubAus } from './09-4-crunchyroll-dub.ts'
import { werteWeitereQuellenAus } from './09-5-weitere-quellen.ts'
import { ergaenzeAnisearchWege } from './09-6-anisearch-wege.ts'
import { schliesseSynchroAb } from './09-7-abschluss.ts'
import { haltePunkt } from './phasen-zustand.ts'
import { kennzeichneAdnNeuzugaengeOhneSprache } from './adn-sprache-offen.ts'
import { kennzeichneNeinTermineAlsOffen } from './nein-sprache-offen.ts'
import { kennzeichneKanalVorSynchro } from './kanal-vor-synchro.ts'
import { widerlegeNeinNachStart } from './nein-nach-start-widerlegt.ts'
import { werteKanalNeinNachStart } from './kanal-nein-nach-start.ts'
import { adressenMitSynchroZusage, klaereDeutschBelegteTermine } from './deutsch-belegt-klaeren.ts'
import { ladeHandbelege } from '../lib/dub-confirmed.ts'
import { baueNeinGilt } from '../lib/maengel-nein.ts'
import { ohneAbgeloesteAbrufe } from '../lib/cr-abgeloest.ts'
import { ladeSpaetesteTage, mitSpaetestenTagen, platzhalterBericht } from '../lib/cr-spaetester-termin.ts'
import { ausgelassen } from '../lib/crunchyroll-termine.ts'

/**
 * Crunchyrolls deutscher Bestand mit den gemerkten Tagen. Was sein Datum für „kein Termin“ behält, steht im Lauf und in `data/termine-ausgelassen.json`,
 * soweit ein Titel auf die Serie zeigt: Ohne Titel fehlt kein Termin.
 */
export function ladeCrDub(titles: Map<number, Title>): CrDubData {
  const abrufe = readJson<CrDubData>('data/crunchyroll-dub.json', { scrapedAt: '', serien: [] })
  const serien = ohneAbgeloesteAbrufe(abrufe.serien)
  const gemerkt = ladeSpaetesteTage()
  const unsere = new Set([...titles.values()].flatMap((t) => (t.streams ?? []).map((s) => s.url)))
  const { ersetzt, verworfen } = platzhalterBericht(serien.filter((s) => unsere.has(s.url)), gemerkt)
  ausgelassen.push(...verworfen)
  if (ersetzt.length) log(`${ersetzt.length} Crunchyroll-Blöcke mit dem Datum für „kein Termin“ haben ihren gemerkten Tag: ${ersetzt.join(', ')}`)
  if (verworfen.length) log(`${verworfen.length} Crunchyroll-Blöcke bleiben ohne Tag: ${verworfen.map((v) => `${v.zahl} (${v.grund})`).join('; ')}`)
  return { ...abrufe, serien: mitSpaetestenTagen(serien, gemerkt) }
}

/**
 * Synchro-Verfügbarkeit je Plattform: Ein Stream-Link allein sagt nichts über die Sprache —
 * belegt ist die Synchro nur dort, wo sie nachgewiesen wurde. Die Teilschritte liegen in
 * `09-N-*.ts` in Aufrufreihenfolge.
 */
export function pruefeSynchroJePlattform({
  releases,
  titles,
  crBySeriesId,
  tmdbMehrdeutig,
  tmdbTitles,
  tvJeTmdb,
  toteAdressen,
  anisearch,
  verweiseEntfernt,
  katalogEintraege,
  adnKatalog,
  adnVerweiseErgaenzt,
  vorherTitles,
  schreibWurzel,
  handbelege,
}: {
  releases: Release[]
  titles: Map<number, Title>
  crBySeriesId: Map<string, CrunchyrollEntry>
  tmdbMehrdeutig: Set<string>
  tmdbTitles: Record<string, TmdbTitelEintrag>
  tvJeTmdb: Set<string>
  toteAdressen: Set<string>
  anisearch: Record<string, AnisearchEintrag>
  verweiseEntfernt: EntfernterVerweis[]
  katalogEintraege: KatalogEintrag[]
  adnKatalog: AdnData
  adnVerweiseErgaenzt: number
  /** Nur für Tests: voriger Bestand und Wurzel der Prüflisten statt `public/data` und `data/`. */
  vorherTitles?: Title[]
  schreibWurzel?: string
  /** Nur für Tests: Handbelege als Fixture statt `data/dub-confirmed.yaml`. */
  handbelege?: ReturnType<typeof ladeHandbelege>
}) {
  const crDub = ladeCrDub(titles)
  const belege = sammleBelege({ releases, titles, crBySeriesId, tmdbMehrdeutig, tmdbTitles, tvJeTmdb, toteAdressen, crDub })
  const pruefung = werteLinkpruefungAus({ ...belege, titles, vorherTitles })
  uebernehmePrimeUndCrVorschlaege({ ...belege, ...pruefung, titles, tmdbTitles, anisearch })
  haltePunkt('09-3-prime', titles)
  werteCrunchyrollDubAus({
    crDub,
    titles,
    usNeinWiderlegt: belege.usNeinWiderlegt,
    verweiseEntfernt,
    katalogEintraege,
    anisearch,
    releases,
  })
  haltePunkt('09-4-crunchyroll-dub', titles)
  const { adnArchiv, adnStreamSchaerfen, motnBelege, motnTon } = werteWeitereQuellenAus({
    releases,
    titles,
    adnKatalog,
    adnVerweiseErgaenzt,
    verweiseEntfernt,
    schreibWurzel,
    crSerien: crDub.serien,
  })
  haltePunkt('09-5-weitere-quellen', titles)
  ergaenzeAnisearchWege({
    ...belege,
    ...pruefung,
    verweiseEntfernt,
    crDub,
    titles,
    anisearch,
    adnArchiv,
    adnStreamSchaerfen,
  })
  haltePunkt('09-6-anisearch-wege', titles)
  schliesseSynchroAb({ titles, verweiseEntfernt, releases, crDub, belegFuer: belege.belegFuer, schreibWurzel })
  kennzeichneAdnNeuzugaengeOhneSprache(releases, titles, belege.belegFuer)
  ordneSpracheDerTermine(releases, titles, handbelege ?? ladeHandbelege())
  hebeFolgenzahlen(releases, titles)
  return synchroErgebnis(belege, pruefung, motnBelege, motnTon)
}

/** Erst am Ende der Phase sind alle Crunchyroll-Termine da; vor Phase 10 übernehmen die Ereignisse das Flag. */
function hebeFolgenzahlen(releases: Release[], titles: Map<number, Title>) {
  hebeFolgenzahlAufBeobachtung(releases)
  hebeFolgenzahlAnnahmeAuf(releases)
  hebeFolgenzahlDurchAnilistAuf(releases, titles)
}

/** Widerlegen vor dem Klären: das Klären räumt „offen“ ab, das Widerlegen braucht es. */
function ordneSpracheDerTermine(releases: Release[], titles: Map<number, Title>, belegeHand: ReturnType<typeof ladeHandbelege>) {
  kennzeichneNeinTermineAlsOffen(releases, titles, baueNeinGilt(belegeHand))
  widerlegeNeinNachStart(releases, belegeHand, todayIso())
  klaereDeutschBelegteTermine(releases, titles, adressenMitSynchroZusage(), belegeHand, todayIso())
  /* Nach dem Klären: ein altes Ja des Titels räumt „offen“ sonst wieder ab, obwohl die Seite seit dem Start kein Deutsch zeigt. */
  werteKanalNeinNachStart(releases, belegeHand, todayIso())
  kennzeichneKanalVorSynchro(releases)
}

/** Was die Phasen nach der Synchro-Prüfung brauchen (`build.ts` reicht es als `synchro` weiter). */
function synchroErgebnis(
  belege: ReturnType<typeof sammleBelege>,
  pruefung: ReturnType<typeof werteLinkpruefungAus>,
  motnBelege: ReturnType<typeof werteWeitereQuellenAus>['motnBelege'],
  motnTon: ReturnType<typeof werteWeitereQuellenAus>['motnTon'],
) {
  const { zugangJeAdresse, crAdresseZu, beantworteteSuchen, suchOffen, alleChecks, checksJePlattform, kanalJeAdresse } =
    belege
  const { linkBefunde, lautPruefungTot } = pruefung
  return {
    zugangJeAdresse,
    linkBefunde,
    crAdresseZu,
    beantworteteSuchen,
    suchOffen,
    alleChecks,
    lautPruefungTot,
    checksJePlattform,
    belegFuer: belege.belegFuer,
    motnBelege,
    motnTon,
    kanalJeAdresse,
  }
}
