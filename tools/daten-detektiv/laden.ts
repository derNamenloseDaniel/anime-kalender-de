/**
 * Lädt den veröffentlichten Datensatz (`public/data/*`) und die Zweitquellen aus `data/`, gegen die
 * der Detektiv prüft. Alles wird nur gelesen; Zweitquellen, die fehlen, liefern leere Strukturen,
 * damit der Lauf auch auf einem Rechner ohne vollständiges `data/` durchläuft.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse as yaml } from 'yaml'
import type { DataMeta, Franchises, NewsEintrag, Release, ReleaseEvent, Title } from '../../shared/types.ts'
import { todayIso } from '../../shared/time.ts'
import { ladeGewerteteBefunde } from '../../pipeline/lib/netflix-404-gate.ts'
import type { BelegSonder } from '../../pipeline/lib/bereich-folgenzahl.ts'
import type { AnisearchFolgen } from '../../pipeline/lib/anisearch-folgen-liste.ts'
import type { CrSerie } from '../../pipeline/lib/crunchyroll-dub.ts'
import type { TmdbPlakate } from '../../pipeline/lib/cover-quelle.ts'
import type { LinkBefund } from '../../pipeline/lib/link-befund.ts'
import { ladeKatalogBelegEintraege, type KatalogBelegEintrag } from '../../pipeline/lib/katalog-belege.ts'

export const WURZEL = process.env.AK_ROOT ?? resolve(fileURLToPath(new URL('../../', import.meta.url)))

function lies<T>(pfad: string, leer: T): T {
  const voll = resolve(WURZEL, pfad)
  if (!existsSync(voll)) return leer
  return JSON.parse(readFileSync(voll, 'utf8')) as T
}

export interface JustwatchAngebot { anbieter: string; art: string; audio: string[]; untertitel: string[]; url: string }
export interface MotnTonspur { titleId: number; platform: string; deutsch: boolean; von: number; bis: number; stand: string }

/** Die Folgenliste eines Titels (`public/data/folgen/<id>.json`), soweit die Staffel-Reiter sie lesen. */
export interface FolgenListeKurz { f: [nr: number, titel: string, minuten?: number][]; de: [number, number][]; s?: [number, number, number?][]; sn?: Record<string, string>; c?: unknown }

export interface Bestand {
  heute: string
  /** Der Zeitpunkt der Rechnung (Seiten-Detektiv); ohne Angabe Mittag des Stichtags in Berlin. */
  jetzt?: Date
  /** Handbelege für den Katalog-Release (`data/katalog-release-von-hand.yaml`). */
  katalogBelege?: KatalogBelegEintrag[]
  /** Folgenliste eines Titels, `undefined` ohne Datei (Seiten-Detektiv, Staffel-Reiter). */
  folgenListe?: (titelId: number) => FolgenListeKurz | undefined
  titles: Title[]
  ohneSynchro: Title[]
  cartoons: Title[]
  releases: Release[]
  events: ReleaseEvent[]
  franchises: Franchises
  /** Echter Typ aus `shared/news-typen.ts`: ein falscher Feldname (`titleId` statt `titelId`) ist ein tsc-Fehler (N-476). */
  news: NewsEintrag[]
  meta: DataMeta
  synopsen: Set<number>
  // Zweitquellen
  linkCheck: Record<string, LinkBefund>
  /** `linkCheck` so, wie der Bau es liest: Netflix-404 ohne Rückhalt (Massen-404-Lauf, `rausch`, JustWatch führt die Adresse) stehen als `unklar` (`pipeline/lib/netflix-404-gate.ts`). */
  linkGewertet: Record<string, LinkBefund>
  anisearchDubs: Record<string, string>
  anisearchDubIds: Record<string, string>
  /** Folgenlisten je aniSearch-Kennung (`data/anisearch-folgen.json`). */
  anisearchFolgen: AnisearchFolgen
  anisearchCover: Record<string, { cover: string }>
  tmdbPoster: TmdbPlakate
  justwatch: Record<string, { angebote?: JustwatchAngebot[] }>
  motnTonspur: MotnTonspur[]
  crDub: CrSerie[]
  /** Handbelege `anilistId|platform` → dub (true/false), höchste Beweisstufe. */
  dubConfirmed: Map<string, boolean>
  /** Handbelege mit `sonderfolgen` (Bonusfolgen, die keine Folge des Titels sind); DD-18 zählt sie nicht als Bereich über der Folgenzahl. */
  belegeSonder: BelegSonder[]
  /** AniList-Kennungen mit Handbeleg `dub: true`, ohne die bewusst nicht im Bestand geführten (`nichtImBestand`). */
  handbelegteIds: Set<number>
  /** AniList-Kennungen mit Handurteil „keine Synchro" samt Quelle (`data/ohne-synchro-von-hand.yaml`). */
  handKeine: Set<number>
  /** AniList-Kennungen aus `data/synchro-von-hand.yaml` (Synchro von Hand belegt, mindestens zwei Quellen wie im Bau, `loadSynchroVonHand`). */
  synchroVonHand: Set<number>
  /** Gemessene Urteile `titleId|platform` → Menge der Urteile („deutsch", „kein deutsch", …). */
  urteile: Map<string, Set<string>>
  /** aniSearch-Rohdaten je Titel-Kennung — nur `descriptionDe`, die Datei ist 24 MB. */
  anisearchBeschreibung: Set<number>
}

function handbelege(): Map<string, boolean> {
  const pfad = resolve(WURZEL, 'data/dub-confirmed.yaml')
  const m = new Map<string, boolean>()
  if (!existsSync(pfad)) return m
  for (const e of (yaml(readFileSync(pfad, 'utf8')) as Array<{ anilistId: number; platform: string; dub?: boolean }>) ?? [])
    if (typeof e.dub === 'boolean') m.set(`${e.anilistId}|${e.platform}`, e.dub)
  return m
}

function belegeSonder(): BelegSonder[] {
  const pfad = resolve(WURZEL, 'data/dub-confirmed.yaml')
  const liste = (existsSync(pfad) ? yaml(readFileSync(pfad, 'utf8')) : []) as BelegSonder[] | null
  return (liste ?? []).filter((e) => e.sonderfolgen?.length)
}

function handbelegteIds(): Set<number> {
  const pfad = resolve(WURZEL, 'data/dub-confirmed.yaml')
  const liste = (existsSync(pfad) ? yaml(readFileSync(pfad, 'utf8')) : []) as Array<{ anilistId: number; dub?: boolean; nichtImBestand?: boolean }> | null
  return new Set((liste ?? []).filter((e) => e.dub === true && !e.nichtImBestand).map((e) => e.anilistId))
}

function handKeine(): Set<number> {
  const pfad = resolve(WURZEL, 'data/ohne-synchro-von-hand.yaml')
  const liste = (existsSync(pfad) ? yaml(readFileSync(pfad, 'utf8')) : []) as Array<{ anilistId?: number; sources?: string[] }> | null
  return new Set((liste ?? []).filter((e) => e.anilistId && e.sources?.length).map((e) => e.anilistId!))
}

/** Wie der Bau (`loadSynchroVonHand`): ein Eintrag zählt nur mit Kennung und mindestens zwei Quellen. */
export function synchroVonHandIds(liste: Array<{ anilistId?: number; sources?: string[] }> | null): Set<number> {
  return new Set((liste ?? []).filter((e) => e?.anilistId && (e.sources?.length ?? 0) >= 2).map((e) => e.anilistId!))
}

export function synchroVonHand(): Set<number> {
  const pfad = resolve(WURZEL, 'data/synchro-von-hand.yaml')
  return synchroVonHandIds(existsSync(pfad) ? (yaml(readFileSync(pfad, 'utf8')) as Array<{ anilistId?: number; sources?: string[] }> | null) : [])
}

function urteile(): Map<string, Set<string>> {
  const m = new Map<string, Set<string>>()
  for (const [k, v] of Object.entries(lies<Record<string, { urteil: string; art: string }>>('data/urteile.json', {}))) {
    if (v.art !== 'gemessen') continue
    const [id, plattform] = k.split('|')
    const key = `${id}|${plattform}`
    ;(m.get(key) ?? m.set(key, new Set()).get(key)!).add(v.urteil)
  }
  return m
}

function anisearchBeschreibungen(): Set<number> {
  const roh = lies<Record<string, { descriptionDe?: string }>>('data/anisearch.json', {})
  return new Set(Object.entries(roh).filter(([, v]) => v.descriptionDe).map(([k]) => Number(k)))
}

function synopsenIds(): Set<number> {
  const ids = new Set<number>()
  for (let g = 0; g < 32; g++) {
    const datei = lies<Record<string, unknown>>(`public/data/synopses/${g}.json`, {})
    for (const id of Object.keys(datei)) ids.add(Number(id))
  }
  return ids
}

export function ladeBestand(heute = todayIso()): Bestand {
  return {
    heute,
    titles: lies('public/data/titles.json', []),
    ohneSynchro: lies('public/data/ohne-synchro.json', []),
    cartoons: lies('public/data/cartoons.json', []),
    releases: lies('public/data/releases.json', []),
    events: lies('public/data/events.json', []),
    franchises: lies('public/data/franchises.json', {}),
    news: lies('public/data/news.json', []),
    meta: lies<DataMeta>('public/data/meta.json', { titleCount: 0, releaseCount: 0, eventCount: 0, generatedAt: '', genres: [], keywords: [], platforms: [], providers: [], years: [], attribution: [] }),
    synopsen: synopsenIds(),
    linkCheck: lies('data/link-check.json', {}),
    linkGewertet: ladeGewerteteBefunde(heute).befunde,
    anisearchDubs: lies('data/anisearch-dubs.json', {}),
    anisearchDubIds: lies('data/anisearch-dub-ids.json', {}),
    anisearchFolgen: lies('data/anisearch-folgen.json', {}),
    anisearchCover: lies('data/anisearch-cover.json', {}),
    tmdbPoster: lies('data/tmdb-poster.json', {}),
    justwatch: lies('data/justwatch-audio.json', {}),
    motnTonspur: lies('data/motn-tonspur.json', []),
    crDub: lies<{ serien: CrSerie[] }>('data/crunchyroll-dub.json', { serien: [] }).serien,
    dubConfirmed: handbelege(),
    belegeSonder: belegeSonder(),
    handbelegteIds: handbelegteIds(),
    handKeine: handKeine(),
    synchroVonHand: synchroVonHand(),
    urteile: urteile(),
    anisearchBeschreibung: anisearchBeschreibungen(),
    jetzt: heute === todayIso() ? new Date() : undefined,
    katalogBelege: ladeKatalogBelegEintraege(resolve(WURZEL, 'data/katalog-release-von-hand.yaml')),
    folgenListe: (id) => {
      const pfad = resolve(WURZEL, `public/data/folgen/${id}.json`)
      return existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as FolgenListeKurz) : undefined
    },
  }
}

/** aniSearchs Dub-Kennzeichen des Titels: AniList-Kennung zuerst, sonst über seine aniSearch-Kennung (reine aniSearch-Titel). */
export const anisearchMarke = (b: Bestand, t: Title): string | undefined => b.anisearchDubs[String(t.id)] ?? b.anisearchDubIds[String(t.anisearchId ?? '')]

/** Lesbarer Name eines Titels — nie eine nackte Nummer. */
export function titelName(t: Title | undefined, id?: number): string {
  if (!t) return `Titel ${id ?? '?'}`
  return `${t.titleDe ?? t.titleRomaji ?? t.titleEn ?? t.id} (${t.jpYear ?? '?'}, ${t.episodes ?? '?'} Fg.)`
}
