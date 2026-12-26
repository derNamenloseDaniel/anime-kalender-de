import { type Release, type Title } from '../../shared/types.ts'
import { log } from '../lib/util.ts'
import { dubKey, wegVerneint } from '../lib/dub-confirmed.ts'
import { istNahAmJapanStart } from '../lib/nah-am-japan-start.ts'
import { KEIN_STREAMING_FILM } from '../../shared/logic.ts'

/** Anbieter, Sender oder Disc, die den Titel schon vor dem Termin führten (eine frühere Disc zählt: „kein Anbieter vorher deutsch“). */
export function fruehererAnbieter(release: Release, geschwister: Release[]): boolean {
  const tag = release.schedule.firstEpisodeDate
  return geschwister.some((o) => !o.widerlegt && o.schedule.firstEpisodeDate < tag)
}

/** Der Tag, ISO oder fehlend, als UTC-Millisekunden. */
const tagMs = (iso: string | undefined): number | undefined => (iso ? Date.parse(iso) : undefined)

/** Verlagsname der aniSearch-Zeile → Anbieter, der unter diesem Namen selbst veröffentlicht; erweiterbar. */
const VERLAG_IST_ANBIETER: Readonly<Record<string, Release['platform']>> = {
  'Netflix, Inc.': 'netflix',
  'Amazon.com, Inc.': 'primevideo',
  'The Walt Disney Company': 'disneyplus',
}

/**
 * Ist der deutsche Verlag der Erstausgabe der Anbieter des Releases selbst? Allein kein Beleg: Disney und Amazon stehen auch beim OmU-Simulcast als Verlag
 * (Bleach „The Calamity“, Disney+ 25.07.2026: Verlag „The Walt Disney Company“, am 20.08. nur Untertitel). Er zählt nur mit `synchroAmTagGeprueft`.
 */
export function verlagIstAnbieter(release: Release, title: Title): boolean {
  const verlag = title.deErstausgabe?.publisher
  return verlag !== undefined && VERLAG_IST_ANBIETER[verlag] === release.platform
}

/** Synchro-Prüfungen je `anilistId|platform` mit Tag und Urteil (Ja = `dub: true`, Nein = `dub: false`), aus den unverschmolzenen Zeilen von `dub-confirmed.yaml`. */
export type SynchroPruefungen = ReadonlyMap<string, readonly { am: string; ja: boolean }[]>
const KEINE_PRUEFUNGEN: SynchroPruefungen = new Map()

/** Eine Ja-Prüfung bis so viele Tage nach dem Katalogtag belegt diesen Tag (Zeitzone, Abruf am Morgen danach); die Augustprüfungen liegen Wochen danach. */
export const SYNCHRO_BELEG_TOLERANZ_TAGE = 1

const isoTag = (d: unknown): string => (d instanceof Date ? d.toISOString().slice(0, 10) : String(d ?? ''))

export function synchroPruefungen(zeilen: readonly { anilistId: number; platform: string; dub?: boolean; checkedAt?: unknown }[]): SynchroPruefungen {
  const m = new Map<string, { am: string; ja: boolean }[]>()
  for (const z of zeilen) {
    if (typeof z.dub !== 'boolean' || !z.checkedAt) continue
    const k = dubKey(z.anilistId, z.platform)
    m.set(k, [...(m.get(k) ?? []), { am: isoTag(z.checkedAt), ja: z.dub }])
  }
  return m
}

/** Fand eine Prüfung ab dem Katalogtag keinen deutschen Ton? Dann begann die Synchro nicht an diesem Tag (Bleach „The Calamity“: Nein am 20.08., Ja erst ab 08.10.). */
export function synchroNeinAbTag(release: Release, pruefungen: SynchroPruefungen): boolean {
  const tag = release.schedule.firstEpisodeDate
  return (pruefungen.get(dubKey(release.titleId, release.platform)) ?? []).some((p) => !p.ja && p.am >= tag)
}

/** Fand eine Prüfung am Katalogtag (bis zur Toleranz danach) deutschen Ton, und keine ab dem Tag keinen? (Fool Night: Netflix 26.11.2026, geprüft am 26.11.) */
export function synchroAmTagGeprueft(release: Release, pruefungen: SynchroPruefungen): boolean {
  const tag = release.schedule.firstEpisodeDate
  const bis = new Date(Date.parse(tag) + SYNCHRO_BELEG_TOLERANZ_TAGE * 864e5).toISOString().slice(0, 10)
  const liste = pruefungen.get(dubKey(release.titleId, release.platform)) ?? []
  return liste.some((p) => p.ja && p.am >= tag && p.am <= bis) && !synchroNeinAbTag(release, pruefungen)
}

/**
 * **Weltweiter Start an einem Tag bei Netflix** (Baki-Dou, 26.02.2026): Netflix ist selbst der deutsche Verlag, aniSearch nennt nur diesen Tag und
 * keinen Zeitraum, und das Original endet laut AniList am selben Tag. Das ist die Form der Eigenproduktionen, deren Synchro zum Start da ist (wie
 * `netflixOriginal`); ein OmU-Simulcast läuft über Wochen und hat ein späteres Ende. Disney und Amazon zählen nicht: dort fehlt ein solcher Beleg.
 */
export function weltstartAnEinemTag(release: Release, title: Title): boolean {
  const tag = release.schedule.firstEpisodeDate
  const bis = title.deErstausgabe?.bis
  return release.platform === 'netflix' && verlagIstAnbieter(release, title) && (!bis || bis === tag) && title.jpEnd === tag
}

/**
 * Trägt ein Beleg, dass die Synchro an diesem Tag begann? `deErstausgabe.synchro` allein tut es nicht, es ist nur das „dubbed“-Kennzeichen der
 * deutschen aniSearch-Zeile: 13 von 17 Terminen lagen 0–1 Tage nach dem japanischen Start, dem Tag des OmU-Simulcasts. Ein Beleg ist
 * (a) ein Termin mehr als 30 Tage nach Japan (`istNahAmJapanStart`; fehlt der japanische Starttag, ist es kein Beleg),
 * (b) ein Handbeleg „Premiere“ am Release (`Release.premiere`, Weg Streaming, ohne frühere Ausgabe), (c) eine Netflix-Eigenproduktion
 * (`netflixOriginal` oder an ihrer Form erkannt, `weltstartAnEinemTag`) oder
 * (d) der Verlag der Erstausgabe ist der Anbieter selbst und eine Prüfung fand am Katalogtag deutschen Ton (`synchroAmTagGeprueft`).
 */
function synchroAnDiesemTagBelegt(release: Release, title: Title, pruefungen: SynchroPruefungen): boolean {
  const jpTag = tagMs(title.jpStartTag)
  const spaeterAlsJapan = jpTag !== undefined && !istNahAmJapanStart(tagMs(release.schedule.firstEpisodeDate), jpTag, title.format)
  const handbeleg = release.premiere?.weg === 'stream' && !release.premiere.vorher
  const eigenerVerlag = verlagIstAnbieter(release, title) && synchroAmTagGeprueft(release, pruefungen)
  return spaeterAlsJapan || handbeleg || (release.platform === 'netflix' && release.netflixOriginal === true) || weltstartAnEinemTag(release, title) || eigenerVerlag
}

/**
 * Ist dieses Katalogdatum (`available-from`) oder dieser Starttag eines Streaming-Films zugleich der erste Tag der deutschen Fassung? Das heißt es, wenn aniSearch die Synchro-Erstausgabe genau
 * auf diesen Tag legt, kein Anbieter und keine Disc des Titels früher liegt, kein Handbeleg „nur Untertitel“ (`dub: false`) dem Anbieter widerspricht
 * und die Synchro an diesem Tag belegt ist (F9, Daniel 14.10.2026; Prüfer-Befund Bleach „The Calamity“, Disney+ 25.07.2026: Handbeleg „nur mit Untertiteln“).
 * `handNein`: die Schlüssel aus `neinHandbelege`; `pruefungen`: die Synchro-Prüfungen mit Tag (`synchroPruefungen`).
 */
export function istErstausgabe(
  release: Release,
  title: Title | undefined,
  geschwister: Release[],
  handNein: ReadonlySet<string>,
  pruefungen: SynchroPruefungen = KEINE_PRUEFUNGEN,
): boolean {
  if (release.rueckkehr) return false
  const film = release.releaseType === 'movie' && !KEIN_STREAMING_FILM.has(release.platform)
  if ((release.dateMeaning !== 'available-from' && !film) || release.platform === 'disc' || release.platform === 'tv') return false
  const erst = title?.deErstausgabe
  /* „Spätestens seit“ nennt keinen ersten Tag. */
  if (!title || !erst?.synchro || erst.spaetestens || erst.von !== release.schedule.firstEpisodeDate) return false
  if (wegVerneint(handNein, release.titleId, release.platform, release.platformUrl)) return false
  return !fruehererAnbieter(release, geschwister) && synchroAnDiesemTagBelegt(release, title, pruefungen)
}

type MarkierArgs = { alle: Release[]; pruefen: Release[]; titles: Map<number, Title>; handNein: ReadonlySet<string>; pruefungen?: SynchroPruefungen }

/** Setzt `erstausgabe` an die Katalog-Releases unter `pruefen`, die den ersten Tag der deutschen Fassung tragen; liefert deren Zahl. */
export function markiereErstausgabe({ alle, pruefen, titles, handNein, pruefungen }: MarkierArgs): number {
  const jeTitel = new Map<number, Release[]>()
  for (const r of alle) jeTitel.set(r.titleId, [...(jeTitel.get(r.titleId) ?? []), r])
  let anzahl = 0
  for (const r of pruefen) {
    if (r.erstausgabe || !istErstausgabe(r, titles.get(r.titleId), jeTitel.get(r.titleId) ?? [], handNein, pruefungen)) continue
    r.erstausgabe = true
    anzahl++
  }
  if (anzahl) log(`${anzahl} Katalogtermine sind laut aniSearch die deutsche Erstveröffentlichung („Erstveröffentlichung“ statt „Neu bei“)`)
  return anzahl
}


/** Die Releases mit `erstausgabe`, obwohl ein Nein-Handbeleg ihren Anbieter verneint — das darf nie vorkommen (`check:handbelege`). */
export function erstausgabeTrotzNein(releases: Release[], handNein: ReadonlySet<string>): string[] {
  return releases.filter((r) => r.erstausgabe && wegVerneint(handNein, r.titleId, r.platform, r.platformUrl)).map((r) => r.slug)
}
