import { readJson, log, warn } from '../lib/util.ts'
import { ladeAnisearchAbruf } from '../lib/anisearch-verworfen.ts'
import { type Vorschlag, leereVerluste, releasesAus, nurOriginaltonMeldungen } from '../lib/meldungen.ts'
import { mehrdeutigZeile, verlustZeile } from '../lib/meldungen-ohne-release-zeilen.ts'
import { alsTitel, type CartoonEintrag } from '../lib/cartoons.ts'
import { ohneTote } from '../lib/cartoon-aufnahme.ts'
import { verschiebungenAnwenden } from '../lib/disc-verschiebungen.ts'
import { verschiebungsArtikelVonHand, mitHandartikeln } from '../lib/disc-verschiebungen-hand.ts'
import { discIndexLaden, type DiscIndex } from '../lib/disc-ean.ts'
import { discAufGeschwisterUmhaengen } from '../lib/disc-geschwister.ts'
import type { DiscAusgabe } from '../lib/disc-termin.ts'
import { discsAusListenImBau } from '../lib/disc-aus-uebersicht.ts'
import { auslandsausgabenEntfernen } from '../lib/disc-auslandsausgabe.ts'
import { aniSearchDatumAnwenden, veroeffentlichungstage, verschiebungstage } from '../lib/disc-anisearch-datum.ts'
import { vorschlaegeAusAllenSammelartikeln } from '../lib/sammelartikel.ts'
import { meldungenFuerBau } from '../lib/deutsch-termin-offen.ts'
import { schreibeUnzugeordnet, staffelUnklarMelden } from '../lib/sammel-unzugeordnet.ts'
import { synonymeJeTitel } from '../lib/sammel-titel.ts'
import { schreibeNurOriginalton } from '../lib/nur-originalton-liste.ts'
import { ladeEigeneTitel } from './eigene-titel.ts'
import { FILME_AUSGABE } from './animationsfilme.ts'
import { OUT } from './grundlagen.ts'
import { termineAusEigenen } from './eigene-termine.ts'
import { todayIso, addDays } from '../../shared/time.ts'
import { type WikiListen, einzelsendungenMelden, releasesAusTvProgramm, sendungenAnhaengen } from '../lib/tv-termine.ts'
import { sendungenZuordnen } from '../lib/tv-staffelwechsel.ts'
import { belegeHandTermine } from '../lib/tv-hand-belege.ts'
import { type AnisearchFolgen, anisearchFolgenListe, kennungenVereint } from '../lib/anisearch-folgen-liste.ts'
import { mitAnisearchErsatz } from '../lib/tv-folgen-ersatz.ts'
import { type TmdbFolgenRoh, tmdbFolgenListen, wikiMitTmdbAnhang } from '../lib/tmdb-folgen-liste.ts'
import { staffelListenAusAnhang, sendungenHalten } from '../lib/staffel-listen.ts'
import { anisearchKennungen } from './anisearch-kennung.ts'
import { loeseAdnTitelIds } from './adn-show-titel.ts'
import { adnFolgenListe, mitAdnFolgen } from '../lib/adn-folgen-liste.ts'
import type { AdnData } from '../lib/adn.ts'
import { quellenHistorieLaden, quellenPflegen } from './nebendateien.ts'
import { type Title, type Release } from '../../shared/types.ts'
import { juengereMeldungImBau } from '../lib/disc-juengere-meldung.ts'
import { discSchaetzungBestaetigen } from '../lib/disc-schaetzung-bestaetigt.ts'
import { claudeDiscDoppelteEntfernen, discsAbschliessen, schreibeLeserSchatten, termineAusClaude } from './claude-termine.ts'
import { stelleGeschaetzteDoppelstartsEin } from './doppelter-start.ts'
import { mitGuideSendungen, programmSendungen } from './tv-guides.ts'

export function ergaenzeTermineAusNewsUndTv({ titles, releases }: {
  titles: Map<number, Title>
  releases: Release[]
}) {
  // Der letzte Schritt vor der Auswertung, und mit Absicht der letzte: Was aus
  // `data/curated/`, Crunchyroll oder ADN schon da ist, gewinnt gegen den Bot.
  const rohVorschlaege: { proposals?: Vorschlag[] } = { proposals: meldungenFuerBau() }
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
    [...Object.values(ohneTote(readJson<Record<string, CartoonEintrag>>('data/cartoons.json', {}))).map(alsTitel), ...readJson<Title[]>(`${OUT}/${FILME_AUSGABE}`, [])],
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
  schreibeLeserSchatten(ausClaude.leser)
  releases.push(...termineAusEigenen(ladeEigeneTitel(), releases))
  /* Kein Termin aus einer Meldung, die nur Originalton nennt — gezählt und gelistet (`listen/23-nur-originalton.md`, Posteingang); über zehn (10.10.2026: 1) greift das Muster vermutlich zu weit. */
  const nurOmu = nurOriginaltonMeldungen(rohVorschlaege.proposals ?? [])
  const melde = nurOmu.length > 10 ? warn : log
  melde(`${nurOmu.length} Anime2You-Meldungen nennen nur Originalton mit Untertiteln — kein deutscher Termin daraus${nurOmu.length ? `: ${nurOmu.map((v) => v.articleTitle).join(' | ')}` : ''}`)
  schreibeNurOriginalton(nurOmu)
  const discIndex = discIndexLaden()
  const umgehaengt = discAufGeschwisterUmhaengen(releases, titles, discIndex.ausgaben as Record<string, DiscAusgabe[]>)
  if (umgehaengt.length) log(`${umgehaengt.length} Disc-Termine an die Staffel umgehängt, deren Ausgabe sie führt: ${umgehaengt.map((v) => `${v.name} (${v.von} → ${v.nach})`).join(', ')}`)
  const verschiebungsArtikel = mitHandartikeln(rohVorschlaege.proposals ?? [], verschiebungsArtikelVonHand())
  const verschoben = verschiebungenAnwenden(releases, verschiebungsArtikel, todayIso(), titles, discIndex)
  if (verschoben.length) log(`${verschoben.length} Disc-Termine laut Anime2You verschoben: ${verschoben.map((v) => `${v.name} (${v.von} → ${v.nach})`).join(', ')}`)
  /* Erst nach den Verschiebungen (die vorhandenen Discs tragen ihren Tag) und vor dem aniSearch-Tag: der gilt auch für die neuen Ausgaben. */
  const listenOffen = discsAusListenImBau(releases, titles, verschiebungsArtikel, quellenHistorieLaden())
  auslandsausgabenMelden(releases, discIndex)
  const neuerBeiAniSearch = aniSearchDatumAnwenden(releases, discIndex, veroeffentlichungstage(rohVorschlaege.proposals ?? []), todayIso(), quellenHistorieLaden(), verschiebungstage(verschiebungsArtikel))
  if (neuerBeiAniSearch.length) log(`${neuerBeiAniSearch.length} Disc-Termine laut aniSearch (später gelesen als die Anime2You-Meldung): ${neuerBeiAniSearch.map((v) => `${v.name} (${v.von} → ${v.nach})`).join(', ')}`)
  juengereMeldungImBau(releases, rohVorschlaege.proposals ?? [])
  discSchaetzungBestaetigen(releases, rohVorschlaege.proposals ?? [], todayIso())
  const claudeDoppelt = claudeDiscDoppelteEntfernen(releases)
  if (claudeDoppelt.length) log(`${claudeDoppelt.length} Disc-Termine aus Claude-Lesungen entfallen, weil ein anderer Eintrag desselben Titels den Tag führt: ${claudeDoppelt.map((r) => `${r.name} (${r.schedule.firstEpisodeDate})`).join(', ')}`)
  schreibeUnzugeordnet(sammelV, ausMeldungen, abgedeckt, verluste, [...ausClaude.nichtZugeordnet, ...discsAbschliessen(releases, titles, undefined, undefined, claudeDoppelt), ...listenOffen, ...staffelUnklarMelden(rohVorschlaege.proposals ?? [])])
  stelleGeschaetzteDoppelstartsEin(releases)
  meldeUebernommene(ausMeldungen)

  // --- Termine aus dem TV-Programm (RTL+) -------------------------------------
  // Nach den Handeinträgen: Ein gepflegter TV-Termin kennt die Folgennummern und gewinnt.
  const tvProgramm = programmSendungen()
  const tvFolgenListen = folgenListen(titles)
  /*
    Erst umhängen, dann beides füttern: Die Termine entstehen aus den zugeordneten Sendungen, und
    dieselben Sendungen hängen danach an den Terminen. Mit den Rohdaten bekam „One Piece Log:
    Fish-Man Island Saga" am 23.09.2026 zwar ein Release, aber keine einzige Sendung.
  */
  /* Umhängen nur dorthin, wo die Folgen vor der ersten Sendung belegt sind (sonst bliebe `check-folgen-vor-start-bestand` rot): `sendungenHalten` markiert die übrigen. */
  const tvGehalten = sendungenHalten(tvProgramm, titles, releases, todayIso(), tvFolgenListen)
  const gehalten = tvGehalten.filter((s) => s.bleibt).length
  if (gehalten) log(`${gehalten} TV-Sendungen bleiben bei ihrer Kennung, weil die Folgen vor der ersten Sendung der Zielstaffel unbelegt sind`)
  const tvZugeordnet = sendungenZuordnen(tvGehalten, titles, releases, tvFolgenListen)
  einzelsendungenMelden(tvZugeordnet, titles, tvFolgenListen)
  const tvSendungen = mitGuideSendungen(tvZugeordnet, titles, tvFolgenListen)
  const ausTv = releasesAusTvProgramm(tvSendungen, titles, releases, tvFolgenListen)
  releases.push(...ausTv)
  const handBelegt = belegeHandTermine(releases, tvSendungen, titles, tvFolgenListen)
  if (handBelegt) log(`${handBelegt} Hand-TV-Termine mit den Tagen ihrer gesichteten Folgen belegt`)
  sendungenAnhaengen(releases, tvSendungen, addDays(todayIso(), -1), tvFolgenListen)
  if (ausTv.length) log(`${ausTv.length} TV-Termine aus Programmseiten und TV-Guides: ${ausTv.map((r) => `${r.name} (${r.sender})`).join(', ')}`)

  quellenPflegen(releases)
}

function auslandsausgabenMelden(releases: Release[], discIndex: DiscIndex): void {
  const weg = auslandsausgabenEntfernen(releases, discIndex)
  if (weg.length) warn(`${weg.length} Disc-Termine entfallen, ihre einzige Quelle ist eine ausländische Ausgabe: ${weg.join(', ')}`)
}

function meldeUebernommene(neu: Release[]): void {
  if (neu.length) log(`${neu.length} Termine automatisch aus Anime2You übernommen: ${neu.map((r) => `${r.name} (${r.platform}, ${r.schedule.firstEpisodeDate})`).join(', ')}`)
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
  const tmdbRoh = lies<TmdbFolgenRoh>('data/tmdb-folgen.json', {})
  const tmdbListen = tmdbFolgenListen(tmdbRoh)
  const grundListen: WikiListen = {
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
      ...tmdbListen,
      /* RTL+ nur, wo die Wikipedia keine Liste hat (Beyblade X, 19.09.2026). */
      ...Object.fromEntries(
        Object.entries(
          lies<{ titel?: Record<string, { programm: string; folgen: WikiListen[string]['folgen'] }> }>(
            'data/rtlplus-folgen.json',
            {},
          ).titel ?? {},
        ).map(([id, x]) => [id, { seite: 'den Folgenseiten von RTL+', url: `https://plus.rtl.de/${x.programm}`, folgen: x.folgen }]),
      ),
      /* Wikipedia ersetzt die Liste darunter; ist sie kürzer als TMDB (Super Wings: 144 von 324), folgen die TMDB-Folgen darüber als Anhang (19.12.2026). */
      ...wikiMitTmdbAnhang(lies<{ titel?: WikiListen }>('data/wikipedia-folgen.json', {}).titel ?? {}, tmdbListen),
  }
  /* Eine franchiseweit durchgezählte Liste mit Anhang gehört den Staffel-Kennungen der Reihe, nicht der ersten allein (Super Wings: 52 Folgen unter Nr. 1 bis 324, 19.12.2026). */
  const ohneAdn = mitAnisearchErsatz(staffelListenAusAnhang(grundListen, titles, tmdbRoh), anisearch)
  // ADN zuletzt und nur als Nummer für Sendungen, die keine andere Liste findet (Eyeshield 21: „Der Götterbote“ = Folge 85).
  const adnShows = lies<Pick<AdnData, 'shows'>>('data/adn-catalog.json', { shows: [] }).shows
  const adnZuordnen = dep.adnZuordnung ?? loeseAdnTitelIds
  adnZuordnen(adnShows, titles, () => {})
  return mitAdnFolgen(ohneAdn, adnFolgenListe(adnShows, titles, ohneAdn))
}
