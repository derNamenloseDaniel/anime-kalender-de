import { readJson, log, warn } from '../lib/util.ts'
import { ladeAnisearchAbruf } from '../lib/anisearch-verworfen.ts'
import { type Vorschlag, leereVerluste, releasesAus, nurOriginaltonMeldungen } from '../lib/meldungen.ts'
import { mehrdeutigZeile, verlustZeile } from '../lib/meldungen-ohne-release-zeilen.ts'
import { alsTitel, type CartoonEintrag } from '../lib/cartoons.ts'
import { ohneTote } from '../lib/cartoon-aufnahme.ts'
import { verschiebungenAnwenden } from '../lib/disc-verschiebungen.ts'
import { verschiebungsArtikelVonHand, mitHandartikeln } from '../lib/disc-verschiebungen-hand.ts'
import { discIndexLaden } from '../lib/disc-ean.ts'
import { discAufGeschwisterUmhaengen } from '../lib/disc-geschwister.ts'
import type { DiscAusgabe } from '../lib/disc-termin.ts'
import { aniSearchDatumAnwenden, veroeffentlichungstage } from '../lib/disc-anisearch-datum.ts'
import { vorschlaegeAusAllenSammelartikeln } from '../lib/sammelartikel.ts'
import { schreibeUnzugeordnet } from '../lib/sammel-unzugeordnet.ts'
import { synonymeJeTitel } from '../lib/sammel-titel.ts'
import { schreibeNurOriginalton } from '../lib/nur-originalton-liste.ts'
import { ladeEigeneTitel } from './eigene-titel.ts'
import { termineAusEigenen } from './eigene-termine.ts'
import { todayIso, addDays } from '../../shared/time.ts'
import { type TvSendung } from '../fetch-tv-programm.ts'
import { type WikiListen, sendungNeuZuordnen, einzelsendungenMelden, releasesAusTvProgramm, sendungenAnhaengen } from '../lib/tv-termine.ts'
import { belegeHandTermine } from '../lib/tv-hand-belege.ts'
import { type AnisearchFolgen, anisearchFolgenListe, kennungenVereint } from '../lib/anisearch-folgen-liste.ts'
import { mitAnisearchErsatz } from '../lib/tv-folgen-ersatz.ts'
import { type TmdbFolgenRoh, tmdbFolgenListen } from '../lib/tmdb-folgen-liste.ts'
import { anisearchKennungen } from './anisearch-kennung.ts'
import { loeseAdnTitelIds } from './adn-show-titel.ts'
import { adnFolgenListe, mitAdnFolgen } from '../lib/adn-folgen-liste.ts'
import type { AdnData } from '../lib/adn.ts'
import { quellenHistorieLaden, quellenPflegen } from './nebendateien.ts'
import { type Title, type Release } from '../../shared/types.ts'
import { type NichtZugeordnet } from '../lib/sammel-unzugeordnet.ts'
import { uebernahmeAus, uebernahmeZeile } from '../lib/anime2you-uebernahme.ts'
import type { Bestand as ClaudeBestand } from '../lib/anime2you-bestand.ts'

export function ergaenzeTermineAusNewsUndTv({ titles, releases }: {
  titles: Map<number, Title>
  releases: Release[]
}) {
  // Der letzte Schritt vor der Auswertung, und mit Absicht der letzte: Was aus
  // `data/curated/`, Crunchyroll oder ADN schon da ist, gewinnt gegen den Bot.
  const rohVorschlaege = readJson<{ proposals?: Vorschlag[] }>('data/proposals/anime2you.json', {})
  const sammelV = vorschlaegeAusAllenSammelartikeln(rohVorschlaege.proposals ?? [])
  const teilVerworfen: string[] = []
  const abgedeckt: Vorschlag[] = []
  const verluste = leereVerluste()
  const ausMeldungen = releasesAus(
    [...(rohVorschlaege.proposals ?? []), ...sammelV],
    [...titles.values()],
    releases,
    todayIso(),
    teilVerworfen,
    abgedeckt,
    Object.values(ohneTote(readJson<Record<string, CartoonEintrag>>('data/cartoons.json', {}))).map(alsTitel),
    verluste,
    synonymeJeTitel([...titles.keys()]),
  )
  log(verlustZeile(verluste))
  const mehrdeutig = mehrdeutigZeile(verluste)
  if (mehrdeutig) log(mehrdeutig)
  log(`${teilVerworfen.length} Anime2You-Meldungen mit Part-/Cour-/Box-Hinweis keinem Teil sicher zuzuordnen — verworfen${teilVerworfen.length ? `: ${teilVerworfen.join(' | ')}` : ''}`)
  releases.push(...ausMeldungen)
  const ausClaude = termineAusClaude(titles, releases)
  releases.push(...ausClaude.releases)
  releases.push(...termineAusEigenen(ladeEigeneTitel(), releases))
  /* Kein Termin aus einer Meldung, die nur Originalton nennt — gezählt und gelistet (`listen/23-nur-originalton.md`, Posteingang); über zehn (10.10.2026: 1) greift das Muster vermutlich zu weit. */
  const nurOmu = nurOriginaltonMeldungen(rohVorschlaege.proposals ?? [])
  const melde = nurOmu.length > 10 ? warn : log
  melde(`${nurOmu.length} Anime2You-Meldungen nennen nur Originalton mit Untertiteln — kein deutscher Termin daraus${nurOmu.length ? `: ${nurOmu.map((v) => v.articleTitle).join(' | ')}` : ''}`)
  schreibeNurOriginalton(nurOmu)
  schreibeUnzugeordnet(sammelV, ausMeldungen, abgedeckt, verluste, ausClaude.nichtZugeordnet)
  const umgehaengt = discAufGeschwisterUmhaengen(releases, titles, discIndexLaden().ausgaben as Record<string, DiscAusgabe[]>)
  if (umgehaengt.length) log(`${umgehaengt.length} Disc-Termine an die Staffel umgehängt, deren Ausgabe sie führt: ${umgehaengt.map((v) => `${v.name} (${v.von} → ${v.nach})`).join(', ')}`)
  const verschoben = verschiebungenAnwenden(releases, mitHandartikeln(rohVorschlaege.proposals ?? [], verschiebungsArtikelVonHand()), todayIso(), titles, discIndexLaden())
  if (verschoben.length) log(`${verschoben.length} Disc-Termine laut Anime2You verschoben: ${verschoben.map((v) => `${v.name} (${v.von} → ${v.nach})`).join(', ')}`)
  const neuerBeiAniSearch = aniSearchDatumAnwenden(releases, discIndexLaden(), veroeffentlichungstage(rohVorschlaege.proposals ?? []), todayIso(), quellenHistorieLaden())
  if (neuerBeiAniSearch.length) log(`${neuerBeiAniSearch.length} Disc-Termine laut aniSearch (später gelesen als die Anime2You-Meldung): ${neuerBeiAniSearch.map((v) => `${v.name} (${v.von} → ${v.nach})`).join(', ')}`)
  if (ausMeldungen.length)
    log(
      `${ausMeldungen.length} Termine automatisch aus Anime2You übernommen: ` +
        ausMeldungen.map((r) => `${r.name} (${r.platform}, ${r.schedule.firstEpisodeDate})`).join(', '),
    )

  // --- Termine aus dem TV-Programm (RTL+) -------------------------------------
  // Nach den Handeinträgen: Ein gepflegter TV-Termin kennt die Folgennummern und gewinnt.
  /* Der Schlüssel „tvde_<sender>+<kennung>" trägt die tv.de-Kennung der Sendung — für den Link zum Programm. */
  const tvProgramm = Object.entries(
    readJson<{ sendungen?: Record<string, TvSendung> }>('data/tv-programm.json', {}).sendungen ?? {},
  ).map(([k, s]) => ({ ...s, kennung: /^tvde_[^+]+\+(\d+)$/.exec(k)?.[1] }))
  const tvFolgenListen = folgenListen(titles)
  /*
    Erst umhängen, dann beides füttern: Die Termine entstehen aus den zugeordneten Sendungen, und
    dieselben Sendungen hängen danach an den Terminen. Mit den Rohdaten bekam „One Piece Log:
    Fish-Man Island Saga" am 23.09.2026 zwar ein Release, aber keine einzige Sendung.
  */
  const tvZugeordnet = sendungNeuZuordnen(tvProgramm, titles, tvFolgenListen)
  einzelsendungenMelden(tvZugeordnet, titles, tvFolgenListen)
  const ausTv = releasesAusTvProgramm(tvZugeordnet, titles, releases, tvFolgenListen)
  releases.push(...ausTv)
  const handBelegt = belegeHandTermine(releases, tvZugeordnet, titles, tvFolgenListen)
  if (handBelegt) log(`${handBelegt} Hand-TV-Termine mit den Tagen ihrer gesichteten Folgen belegt`)
  sendungenAnhaengen(releases, tvZugeordnet, addDays(todayIso(), -1), tvFolgenListen)
  if (ausTv.length) log(`${ausTv.length} TV-Termine aus dem RTL+-Programm: ${ausTv.map((r) => `${r.name} (${r.sender})`).join(', ')}`)

  quellenPflegen(releases)
}

/**
 * Belastbare Claude-Vorschläge als automatische Termine (`lib/anime2you-uebernahme.ts`), hinter den Feed-Meldungen: was dort oder von Hand schon steht, gewinnt.
 * Die Verluste (kein Titel, mehrdeutig, Handeintrag gewinnt, Riegel …) gehen mit Grund nach `data/proposals/nicht-zugeordnet.json`.
 */
function termineAusClaude(titles: Map<number, Title>, vorhanden: Release[]): { releases: Release[]; nichtZugeordnet: NichtZugeordnet[] } {
  const bestand = readJson<ClaudeBestand>('data/proposals/anime2you-extraktion.json', { gelesen: {}, vorschlaege: [] })
  const discTage = new Set(Object.entries(discIndexLaden().ausgaben).flatMap(([id, l]) => l.map((a) => `${id}|${a.datum}`)))
  const erg = uebernahmeAus({
    vorschlaege: bestand.vorschlaege,
    titel: [...titles.values()],
    cartoons: Object.values(ohneTote(readJson<Record<string, CartoonEintrag>>('data/cartoons.json', {}))).map(alsTitel),
    vorhanden,
    heute: todayIso(),
    synonyme: synonymeJeTitel([...titles.keys()]),
    discTage,
  })
  log(uebernahmeZeile(erg.gezaehlt))
  if (erg.releases.length) log(`Aus Claude-Vorschlägen übernommen: ${erg.releases.map((r) => `${r.name} (${r.sender ?? r.platform}, ${r.schedule.firstEpisodeDate})`).join(', ')}`)
  const nichtZugeordnet = erg.verluste.map(({ v, grund, text }) => ({ titel: v.titel, artikel: v.quelle, tag: v.datum!, anbieter: [v.plattform ?? ''], quelle: 'Claude-Lesung', grund: `${grund}: ${text}` }))
  return { releases: erg.releases, nichtZugeordnet }
}

/** Woher `folgenListen` liest; im Test ersetzt. */
export interface FolgenQuellen {
  lies: typeof readJson
  kennungen: typeof anisearchKennungen
  /** Setzt `titleId` an die ADN-Shows (im Test ersetzt, weil die echte die Kennungstabellen liest). */
  adnZuordnung: typeof loeseAdnTitelIds
}

/** Folgentitel je Titel für die TV-Termine: aniSearch als Grundstock, spätere Listen gewinnen. */
export function folgenListen(titles: Map<number, Title>, dep: Partial<FolgenQuellen> = {}): WikiListen {
  const lies = dep.lies ?? readJson
  const kennungenVon = dep.kennungen ?? anisearchKennungen
  // Einmal lesen: Je Eintrag neu geparst kostete die ~10-MB-Datei über 10 Minuten (10.10.2026).
  const kennungenDerTitel = kennungenVon([...titles.values()].map((t) => ({ id: t.id, mal: t.malId })))
  const anisearchFolgen = lies<AnisearchFolgen>('data/anisearch-folgen.json', {})
  const anisearch = anisearchFolgenListe(kennungenVereint(ladeAnisearchAbruf<{ anisearchId?: number }>(lies), kennungenDerTitel), anisearchFolgen)
  const ohneAdn = mitAnisearchErsatz({
    /*
      **aniSearch-Folgentitel als Grundstock** (23.09.2026). Ohne sie hat ein Titel ohne
      Wikipedia-Liste gar keine Folgennamen — „One Piece Log: Fish-Man Island Saga" (183423)
      zum Beispiel, dessen vier Sendungen am 28./29.09.2026 unter One Piece liefen. Steht
      weiter unten eine bessere Liste (TMDB, RTL+, Wikipedia), gewinnt sie: Sie kommt später.
    */
    ...anisearch,
      /*
        TMDB zuletzt: deutsche Folgentitel, über Staffeln durchgezählt (Staffel 0 = Specials
        zählt nicht). Bei Solo Leveling die einzige Liste; bei Eyeshield 21 passten 0 von 5
        TV-Titeln — dann bleibt es beim Zählen (19.09.2026).
      */
      ...tmdbFolgenListen(lies<TmdbFolgenRoh>('data/tmdb-folgen.json', {})),
      /* RTL+ nur, wo die Wikipedia keine Liste hat (Beyblade X, 19.09.2026). */
      ...Object.fromEntries(
        Object.entries(
          lies<{ titel?: Record<string, { programm: string; folgen: WikiListen[string]['folgen'] }> }>(
            'data/rtlplus-folgen.json',
            {},
          ).titel ?? {},
        ).map(([id, x]) => [id, { seite: 'den Folgenseiten von RTL+', url: `https://plus.rtl.de/${x.programm}`, folgen: x.folgen }]),
      ),
      ...(lies<{ titel?: WikiListen }>('data/wikipedia-folgen.json', {}).titel ?? {}),
  }, anisearch)
  // ADN zuletzt und nur als Nummer für Sendungen, die keine andere Liste findet (Eyeshield 21: „Der Götterbote“ = Folge 85).
  const adnShows = lies<Pick<AdnData, 'shows'>>('data/adn-catalog.json', { shows: [] }).shows
  const adnZuordnen = dep.adnZuordnung ?? loeseAdnTitelIds
  adnZuordnen(adnShows, titles, () => {})
  return mitAdnFolgen(ohneAdn, adnFolgenListe(adnShows, titles, ohneAdn))
}
