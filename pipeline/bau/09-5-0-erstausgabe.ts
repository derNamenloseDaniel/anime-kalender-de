import { ladeAnisearchAbruf } from '../lib/anisearch-verworfen.ts'
import { readJson, log } from '../lib/util.ts'
import { sammeleintragTitel, ladeJustwatchDeutsch, ohneSammelSynchro } from '../lib/anisearch-sammeleintrag.ts'
import { anisearchBruecke } from '../lib/anisearch-katalog-ids.ts'
import {
  mitDubKennzeichen,
  terminAusEintrag,
  eigenerTerminVerdraengt,
  verlagAlsDienst,
  type AnisearchTermin,
} from '../lib/anisearch-termine.ts'
import { japanStartTag, istNahAmJapanStart } from '../lib/nah-am-japan-start.ts'
import { ERSTE_WOCHEN_SYNCHRO } from '../lib/crunchyroll-termine.ts'
import { type Release, type Title } from '../../shared/types.ts'
import { anisearchFelderAnwenden } from '../lib/anisearch-felder.ts'
import { ladeErstausgabeVonHand, handErstausgabe, echterStartGehtVor } from '../lib/erstausgabe-von-hand.ts'
import { discBeginn, discReihen, vorgaengerReichtHeran, type DiscAusgabe } from '../lib/disc-beginn.ts'
import { hatDeutschenTon } from '../lib/disc-bonus.ts'
import { ersteAusstrahlung, vorherDeutsch, type WikipediaFolgen } from '../lib/frueher-deutsch.ts'
import type { Artikel } from '../lib/anisearch-artikel.ts'
import type { CrSerie } from '../lib/crunchyroll-dub.ts'
import { vorJapanStart } from '../lib/invarianten.ts'
import { entfalleneDiscTage } from './erstausgabe-spaetestens.ts'
import { katalogTage } from './anisearch-titel.ts'
import { streicheKatalogSubTag } from '../lib/katalog-subtag.ts'

const ladeWikipediaFolgen = (): WikipediaFolgen =>
  readJson<{ titel?: WikipediaFolgen }>('data/wikipedia-folgen.json', {}).titel ?? {}

export function ergaenzeErstausgabeAusWikiUndHand({ titles }: {
  titles: Map<number, Title>
}) {
  /*
    **Erste deutsche Ausstrahlung aus der Wikipedia-Episodenliste** (19.09.2026). Titel mit
    eigenem Termin bekommen von aniSearch kein Datum (siehe oben) — eine TV-Sichtung ist aber
    kein Starttermin. Dragon Ball, One Piece, Conan, Dragon Ball Super, Pokémon Horizonte und
    Daima standen deshalb ohne „Auf Deutsch seit". Die Liste nennt je Folge `EAD`; die früheste
    gilt, wenn der Titel noch keine Zeitangabe hat; eine schon belegte Synchro (Disc-Liste ohne Band 1) behält ihre Marke.
  */
  {
    const wiki = ladeWikipediaFolgen()
    let ausWiki = 0
    for (const [id, liste] of Object.entries(wiki)) {
      const title = titles.get(Number(id))
      const erste = ersteAusstrahlung(liste)
      const alt = title?.deErstausgabe
      if (!title || alt?.von || alt?.zeitraum || !erste) continue
      title.deErstausgabe = { von: erste, quelle: 'wikipedia', ...(alt?.synchro ? { synchro: true } : {}), ...(alt?.teil ? { teil: true } : {}) }
      ausWiki++
    }
    if (ausWiki) log(`${ausWiki} deutsche Erstausstrahlungen aus Wikipedia-Episodenlisten`)

    log(anisearchFelderAnwenden(titles))
    /* Von Hand, wo aniSearchs Datum nicht die Synchro meint (`data/erstausgabe-von-hand.yaml`). */
    for (const e of ladeErstausgabeVonHand()) {
      const title = e.anilistId ? titles.get(e.anilistId) : undefined
      if (!title || !(e.von || e.zeitraum) || !e.sources?.length) continue
      if (echterStartGehtVor(e, title.deErstausgabe)) continue
      title.deErstausgabe = handErstausgabe(e, title)
    }
  }
}

/** Führt die Liste nur Ausgaben ohne deutschen Ton, belegt ihr frühester Tag nichts; der Simulcast-Tag gilt darum trotzdem nicht. */
const unbelegt = (b: ReturnType<typeof discBeginn>) => b && { ...b, belegt: false }

/** Beginn der Disc-Liste und die Frage, ob die deutsche Fassung vor einem Tag schon lief (`lib/frueher-deutsch.ts`). */
type DiscBeginn = NonNullable<ReturnType<typeof discBeginn>> & { liefVor: (tag: string) => boolean }

type AnisearchSprache = { language?: string; released?: string; publisher?: string[] }

/** Wie viele Titel die Übernahme in welchen Pfad geschickt hat (nur für die Baumeldung). */
interface ErstausgabeZaehler {
  neu: number
  vorJp: number
  simulcast: number
  disc: number
  ohneBand1: number
}

/**
 * Frühester eigener Starttag je Titel. Eine Sichtung im TV-Programm (`tvLetzteSichtung`, Termin aus `releasesAusTvProgramm`) ist kein Start: Sie verdrängte
 * sonst aniSearchs Erstausgabe (Special 8963, Sichtung 15.11.2026 gegen Disney 02.08.2010, 17.12.2026, N-446).
 */
function eigeneStartTage(releases: Release[]): Map<number, string> {
  const eigenerStart = new Map<number, string>()
  for (const r of releases) {
    if (r.platform === 'tv' && r.tvLetzteSichtung) continue
    if (r.schedule?.firstEpisodeDate && !(eigenerStart.get(r.titleId)! <= r.schedule.firstEpisodeDate)) eigenerStart.set(r.titleId, r.schedule.firstEpisodeDate)
  }
  return eigenerStart
}

const tagAus = (s?: string) => {
  const m = /(\d{2})\.(\d{2})\.(\d{4})/.exec(s ?? '')
  return m ? Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1])) : undefined
}

/**
 * Spricht ein heutiger deutscher Stream beim Verlags-Dienst dafür, dass der Tag der Synchro gilt? Bei Crunchyroll nicht für Tage vor dem
 * ersten Express-Dub: Dort ist es das japanische Sendedatum (Akashic Records, 04.04.2017; Issue 8049 D, wie `istJapanischesSubDatum`).
 */
function streamBelegtDenTag(title: Title, dienst: string, deTag: number): boolean {
  if (dienst === 'crunchyroll' && deTag < Date.parse(ERSTE_WOCHEN_SYNCHRO)) return false
  return (title.streams ?? []).some((s) => s.dub === true && s.platform === dienst)
}

/**
 * Setzt `deErstausgabe` für einen Titel, dessen aniSearch-Termin feststeht und nicht vor Japan liegt. Drei Pfade:
 * früheste Disc statt Simulcast-/Nah-am-Start-Datum (ohne Tag, wenn der Liste Band 1 fehlt oder die deutsche Fassung laut `liefVor` vorher lief; dann auch ohne den Disc-Verlag),
 * Simulcast ohne Datum (nur ein Disc-Verlag bleibt), sonst der Termin selbst.
 */
function setzeErstausgabe(title: Title, termin: AnisearchTermin, asDe: AnisearchSprache[], beginn: DiscBeginn | undefined, z: ErstausgabeZaehler): void {
  /*
    **Ein Simulcast-Datum ist kein Synchro-Datum.** aniSearchs deutscher Block
    nennt die erste deutsche Veröffentlichung überhaupt, und das ist oft der
    OmU-Simulcast: „Dragon Quest: The Adventure of Dai" — 03.10.2020, Publisher
    Crunchyroll, Kazé Deutschland. Die Synchro gibt es nur auf Kazés Disc; im
    Panel stand „Auf Deutsch seit 03.10.2020 · Crunchyroll".
    Gemessen: 375 Titel mit deutschem Datum am japanischen Start und einem
    Streamingdienst als erstem Verlag, 119 davon ohne belegten Dub-Stream dort.
    Bei denen fallen Datum und Dienst weg; ein Disc-Verlag bleibt als Spur.
  */
  const deTag = tagAus(asDe.find((l) => l.language === 'Deutsch')?.released)
  const jpTag = japanStartTag(asDe)
  const verlage = asDe.find((l) => l.language === 'Deutsch')?.publisher ?? []
  const simulcast =
    deTag !== undefined && jpTag !== undefined && Math.abs(deTag - jpTag) <= 7 * 864e5 &&
    verlage.length > 0 && verlagAlsDienst(verlage[0]!) !== undefined &&
    !streamBelegtDenTag(title, verlagAlsDienst(verlage[0]!)!, deTag)
  /*
    **Und ein Datum dicht am japanischen Start ist Simulcast, wenn die Discs erst später kamen.**
    „Undefeated Bahamut Chronicle": deutscher Block 20.01.–02.04.2016 (neun Tage nach dem
    japanischen Start, Verlag Nipponart), die deutschen Discs ab 30.06.2017 — Volume 1 bis 4,
    Gesamtausgabe 25.05.2020. Dann gilt das früheste Disc-Datum.

    **Fehlt der Liste Band 1, ist auch dieser Tag keiner** (Boruto: erst ab „Vol. 09“ geführt, 20.04.2023): Die Synchro bleibt belegt, „seit“ entfällt
    (Daniel, 23.12.2026: lieber keine Angabe als eine falsche). Schließt der erste Band an den Vorgänger an (Cour 2 ab „Vol. 3/4“), ist er der Beginn.
  */
  const nahAmStart = istNahAmJapanStart(deTag, jpTag, title.format)
  const discDatumGilt =
    beginn !== undefined && (simulcast || nahAmStart) && (!termin.start || beginn.tag > termin.start)
  if (discDatumGilt) {
    const disc = verlage.find((v) => verlagAlsDienst(v) === undefined)
    const liefVorher = beginn.belegt && beginn.liefVor(beginn.tag)
    title.deErstausgabe = { ...(beginn.belegt && !liefVorher ? { von: beginn.tag } : {}), ...(disc && !liefVorher ? { publisher: disc } : {}), ...(termin.synchro ? { synchro: true } : {}), ...(termin.teil ? { teil: true } : {}) }
    if (liefVorher) entfalleneDiscTage.set(title.id, beginn.tag)
    else if (beginn.belegt) z.disc++
    else z.ohneBand1++
    z.neu++
    return
  }
  if (simulcast) {
    const disc = verlage.find((v) => verlagAlsDienst(v) === undefined)
    z.simulcast++
    if (!disc) return
    title.deErstausgabe = { publisher: disc, ...(termin.synchro ? { synchro: true } : {}), ...(termin.teil ? { teil: true } : {}) }
    z.neu++
    return
  }
  title.deErstausgabe = {
    ...(termin.start ? { von: termin.start } : {}),
    ...(termin.zeitraum ? { zeitraum: termin.zeitraum } : {}),
    ...(termin.ende ? { bis: termin.ende } : {}),
    ...(termin.publisher ? { publisher: termin.publisher } : {}),
    ...(termin.synchro ? { synchro: true } : {}), ...(termin.teil ? { teil: true } : {}),
  }
  z.neu++
}

function meldeErstausgaben(z: ErstausgabeZaehler): void {
  if (!z.neu) return
  log(
    `${z.neu} deutsche Erstausgaben aus aniSearch übernommen ` +
      `(${z.vorJp} vor der japanischen Ausstrahlung verworfen, ` +
      `${z.simulcast} Simulcast-Daten ohne Dub-Stream nicht als Synchro-Datum, ` +
      `${z.disc} durch das früheste Disc-Datum ersetzt, ${z.ohneBand1} ohne Tag, weil der Disc-Liste Band 1 fehlt)`,
  )
  if (entfalleneDiscTage.size) log(`${entfalleneDiscTage.size} Disc-Tage entfallen, die deutsche Fassung lief vorher: ${[...entfalleneDiscTage.keys()].join(', ')}`)
}

/** Titel, die der Detailpfad nicht neu gesetzt hat, tragen noch den Katalogtag. */
function pruefeKatalogTage(titles: Map<number, Title>, gesetzt: Set<number>): void {
  const weg: number[] = []
  for (const [id, katalog] of katalogTage) {
    const title = titles.get(id)
    if (title && !gesetzt.has(id) && streicheKatalogSubTag(title, katalog, (deTag) => streamBelegtDenTag(title, 'crunchyroll', deTag))) weg.push(id)
  }
  if (weg.length) log(`${weg.length} Katalogtage von Crunchyroll am japanischen Start ohne deutschen Ton dort, nicht als Synchro-Datum: ${weg.join(', ')}`)
}

/**
 * **Seit wann gibt es das auf Deutsch? — die Antwort aus aniSearch.**
 *
 * Gemessen am 03.09.2026: 2.202 Titel im Bestand haben eine belegte deutsche
 * Synchro und keinen einzigen Termin. Der Kasten im Detail-Panel sagt dort
 * „Auf Deutsch verfügbar" und kann nicht sagen, seit wann — obwohl aniSearch
 * es für 1.985 von ihnen weiß, mit Datum und Verlag. „Cowboy Bebop,
 * 08.01.2003 – 02.04.2003, Dybex" liegt seit Wochen im Haus und wurde von
 * nichts gelesen.
 *
 * **Es wird ein Feld, kein Release.** Der erste Anlauf baute daraus 1.985
 * Kalendereinträge — und `titles-core.json`, die Datei, die jeder Besucher
 * beim Erstaufruf lädt, wuchs von 554 KB auf 2,7 MB. Ein DVD-Datum von 2003
 * ist kein Termin, den jemand im Kalender sucht; es beantwortet eine
 * Stammdatenfrage im Detail-Panel. Die Regeln der Übernahme stehen in
 * `lib/anisearch-termine.ts`, die Begründung des Feldes bei `deErstausgabe`
 * in `shared/types.ts`.
 */
export function uebernehmeAnisearchErstausgabe({ releases, titles, crSerien = [] }: {
  releases: Release[]
  titles: Map<number, Title>
  /** Crunchyrolls deutsche Folgentage; ohne sie fehlt nur dieser Gegenbeleg. */
  crSerien?: CrSerie[]
}) {
  const asRoh = ladeAnisearchAbruf<{ info?: { languages?: unknown[] } }>()
  const eigenerStart = eigeneStartTage(releases)
  const z: ErstausgabeZaehler = { neu: 0, vorJp: 0, simulcast: 0, disc: 0, ohneBand1: 0 }
  entfalleneDiscTage.clear()
  const discFuerErstausgabe = readJson<Record<string, DiscAusgabe[]>>('data/disc-ausgaben.json', {})
  const artikel = readJson<Record<string, Artikel>>('data/anisearch-artikel.json', {})
  const reihen = discReihen(discFuerErstausgabe)
  const sprachen = (id: string) => (asRoh[id]?.info?.languages as AnisearchSprache[] | undefined) ?? []
  const japanStart = (t: Title) => japanStartTag(sprachen(String(t.id)))
  const liefVor = vorherDeutsch({ releases, titles: titles.values(), crSerien, wiki: ladeWikipediaFolgen(), japanStart })
  const sammeleintrag = sammeleintragTitel(anisearchBruecke(), titles.keys(), ladeJustwatchDeutsch())
  const gesetzt = new Set<number>()
  for (const title of titles.values()) {
    const info = asRoh[String(title.id)]?.info as { languages?: never[] } | undefined
    const termin = ohneSammelSynchro(mitDubKennzeichen(title.id, terminAusEintrag(info)), sammeleintrag.has(title.id))
    if (!termin || eigenerTerminVerdraengt(eigenerStart.get(title.id), termin)) continue
    /*
      **Eine deutsche Fassung gibt es nicht vor dem Original.** Sechs Einträge
      scheitern daran — meist eine Verwechslung mit einem Vorgänger im
      aniSearch-Datensatz. Sie wären in der Anzeige nicht als falsch zu
      erkennen, also bleiben sie draußen. Ein Start im Dezember zählt bei AniList zum Folgejahr (Attack on Titan: Final Season, 24.12.2026).
    */
    if (termin.start && vorJapanStart({ year: Number(termin.start.slice(0, 4)), schedule: { firstEpisodeDate: termin.start } }, title)) {
      z.vorJp++
      continue
    }
    const asDe = sprachen(String(title.id))
    const jpStart = japanStartTag(asDe)
    const liefFrueher = (id: string) => (japanStartTag(sprachen(id)) ?? Infinity) < (jpStart ?? -Infinity)
    const discs = discFuerErstausgabe[String(title.id)] ?? []
    const deutscheDiscs = discs.filter((a) => hatDeutschenTon(a, artikel))
    const beginn = discBeginn(deutscheDiscs, (a) => vorgaengerReichtHeran(a, reihen, liefFrueher)) ?? unbelegt(discBeginn(discs))
    setzeErstausgabe(title, termin, asDe, beginn && { ...beginn, liefVor: (tag) => liefVor(title, tag) }, z)
    gesetzt.add(title.id)
  }
  meldeErstausgaben(z)
  pruefeKatalogTage(titles, gesetzt)
}
