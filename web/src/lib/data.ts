import { ANILIST_COVER_BASIS } from '@shared/mappings.ts'
import { datenAdresse, imBau } from './daten-adresse.ts'
import { DatenLadefehler, gemerkt, holeMitNeuversuch, zusageVon, type NeuversuchOptionen } from './lade-neuversuch.ts'
import { gibGrosseFrei, nachGrossen, nachKopfBild } from './kopf-bild-signal.ts'
import { ecchiZeigen, istEcchi, ohneEcchi } from './ecchi.ts'
import { merkeSammelartikel } from './sammel-belege.ts'
import type { StartKopf } from '@shared/start-koepfe.ts'
import type { NewsErst } from '@shared/news-teil.ts'
import type { DiscAusgabe, GeschichteEintrag, Geschichten } from '@shared/types.ts'
import { istFilmKennung } from '@shared/film-kennung.ts'
import { gruppeVon, synopsenDatei } from '@shared/synopsis-gruppe.ts'
import { NAECHSTE_WOCHE, WOCHE_REST, WOCHE_START, type WochenErst, type WochenTeil } from '@shared/wochen-teil.ts'
import { DB_KACHEL_DATEI } from '@shared/datenbank-kacheln.ts'
import { DB_KOPF_DATEI, kopfSeite, type DatenbankKopf, type KopfZahlen } from '@shared/datenbank-kopf.ts'
import { todayIso } from '@shared/time.ts'
import { SAISON_KOPF_DATEI, type SaisonKopf } from '@shared/saison-kopf.ts'
import type { SaisonTag } from '@shared/saison.ts'
import { entpackeKachel } from '@shared/wochen-packen.ts'
import { fuerBesucher, istNurUntertitel } from '@shared/nur-deutsch.ts'
import type { DataMeta, FranchiseMember, Franchises, Meldung, NewsEintrag, Release, ReleaseEvent, Title } from '@shared/types.ts'

export interface Dataset {
  titles: Title[]
  titleById: Map<number, Title>
  releases: Release[]
  releaseBySlug: Map<string, Release>
  events: ReleaseEvent[]
  eventsByDate: Map<string, ReleaseEvent[]>
  releasesByTitle: Map<number, Release[]>
  /** Releases, die nur Untertitel nennen: nie angezeigt, nur zum Ausblenden der zugehörigen Wege (`wege-nur-deutsch.ts`). */
  nurUntertitelByTitle: Map<number, Release[]>
  meta: DataMeta
  /** Nur ein Ausschnitt (Kopfdatei oder `meta.json` allein): Ansichten, die mehr lesen, warten auf den vollen Datensatz. */
  teil?: true
  /** Nur aus der Kopfdatei der News: die Meldungen, die ihre Seite beim Öffnen zeigt (`shared/news-fenster.ts`). */
  news?: NewsEintrag[]
  /** Ebenda, solange `news` nur der Anfang ist: was die Seite über den Rest schon weiß (`shared/news-teil.ts`). */
  newsErst?: NewsErst
  /** Nur im Start der Woche, solange er nur ein Anfang ist: was die Seite über die übrigen Tage schon weiß (`shared/wochen-teil.ts`). */
  wocheErst?: WochenErst
  /** Nur im Ausschnitt einer Titelseite (`titel-start-laden.ts`): holt einen Titel, den er nicht kennt. */
  ladeTitel?: (id: number) => Promise<void>
  /** Ebenda: ruft `f` mit dem vollen Datensatz, sobald er da ist. */
  dannVoll?: (f: (voll: Dataset) => void) => void
  /** Reihen, die schon mit einer Titelseite kamen; für sie holt das Panel `franchises.json` nicht. */
  reihen?: Franchises
}

/**
 * Kennung des Builds, in `vite.config.ts` einkompiliert.
 *
 * Im Test- und Pipeline-Kontext gibt es sie nicht — dort steht `dev`, und das
 * genügt: Beim Entwickeln gibt es keinen Service Worker, der etwas festhält.
 */
declare const __BUILD_ID__: string | undefined
const BUILD_ID = typeof __BUILD_ID__ === 'string' ? __BUILD_ID__ : 'dev'
declare const __DATEI_KENNUNGEN__: Record<string, string> | undefined
const KENNUNGEN = typeof __DATEI_KENNUNGEN__ === 'object' ? __DATEI_KENNUNGEN__ : {}

/** Montag der Woche nach dem Datenstand, in `vite.config.ts` einkompiliert; `null` ohne ihre Dateien. */
declare const __NAECHSTE_WOCHE__: string | null | undefined

/** Das Dateipaar, das die Woche dieses Tages trägt (`shared/wochen-teil.ts`): dieselbe Wahl wie im Skript im Kopf (`tools/vite-vorladen.ts`). */
export const wochenPaar = (tag: string): { start: string; rest: string } =>
  typeof __NAECHSTE_WOCHE__ === 'string' && tag >= __NAECHSTE_WOCHE__ ? NAECHSTE_WOCHE : { start: WOCHE_START, rest: WOCHE_REST }

/**
 * Adresse einer Datendatei — mit der Inhalts-Kennung der Datei (`daten-adresse.ts`).
 *
 * Ohne sie blieb nach einem Deploy die alte Fassung stehen, und nur ein hartes
 * Neuladen half. Die Kennung macht daraus eine neue Adresse; für Browser-Cache
 * und Service Worker ist das ein Erstabruf, kein Auffrischen.
 *
 * Der Service Worker weiß davon (siehe `public/sw.js`): Er antwortet bei
 * gleicher Kennung sofort aus dem Cache und fällt offline auf die letzte
 * bekannte Fassung zurück, egal welche Kennung die trägt. Bei einer 5xx-Antwort
 * tut er das bewusst nicht (alte und neue Dateien würden unbemerkt gemischt):
 * da greifen die Neuversuche von `loadJson`.
 */
function url(path: string): string {
  return datenAdresse(import.meta.env?.BASE_URL ?? '/', path, KENNUNGEN, BUILD_ID)
}

/** Mit Neuversuchen bei Netzfehler, 5xx und 429 (`lade-neuversuch.ts`); `opt` setzen nur Tests. */
export function loadJson<T>(path: string, opt?: NeuversuchOptionen): Promise<T> {
  return holeMitNeuversuch<T>(url(path), path, opt)
}

/** `meta.json` wird vom Wochen-Start und vom vollen Datensatz gebraucht — ein Abruf; ein Fehlschlag wird nicht gemerkt (`gemerkt`), damit „Erneut versuchen“ neu abruft. */
export const loadMeta = () => gemerkt('meta', () => loadJson<DataMeta>('meta.json'))

export async function loadDataset(): Promise<Dataset> {
  const [titles, releases, events, meta] = await Promise.all([
    loadJson<Title[]>('titles-core.json'),
    loadJson<Release[]>('releases.json'),
    loadJson<ReleaseEvent[]>('events.json'),
    loadMeta(),
  ])
  return baueDataset(titles, releases, events, meta)
}

/** Der Wochen-Start: die Woche des Baus als kleiner Datensatz (`shared/wochen-datei.ts`). */
export interface WochenStart {
  data: Dataset
  von: string
  bis: string
  /** Die Datei selbst, ausgepackt (`ganzeWoche` fügt den Rest an). */
  teil: WochenTeil
}

export const wochenStart = (teil: WochenTeil, meta: DataMeta): WochenStart => ({
  data: { ...baueDataset(teil.titles, teil.releases, teil.events, meta), wocheErst: teil.erst },
  von: teil.von,
  bis: teil.bis,
  teil,
})

/** `woche-start.json` (nur Kachelfelder, `shared/wochen-kacheln.ts`; höchstens `WOCHE_START_GRENZE`) + `meta.json` statt der drei vollen Dateien — für den Erstaufruf der Wochenansicht.
 * Das Paar der Folgewoche fehlt offline, wenn der letzte Besuch in der Woche davor lag: Dann kommen gleich die vollen Dateien aus dem Cache, ohne Pausen dazwischen. */
export function loadWochenStart(heute: string): Promise<WochenStart> {
  const { start } = wochenPaar(heute)
  return gemerkt(start, () => Promise.all([loadJson<WochenTeil>(`${start}.json`, start === WOCHE_START ? undefined : { pausen: [0] }), loadMeta()]).then(([gepackt, meta]) => wochenStart(entpackeKachel(gepackt), meta)))
}

/** Der Start der Datenbank: die ersten Karten der Vorgabe als kleiner Datensatz (`shared/datenbank-kopf.ts`) samt den Zahlen der ganzen Liste. */
export interface DatenbankStart {
  data: Dataset
  /** Der Tag, für den die Karten geordnet sind (`kopfSeite`): Bautag oder Folgetag. */
  stand: string
  gesamt: KopfZahlen
}

/** `datenbank-kopf.json` + `meta.json` statt der drei vollen Dateien, der Kachel-Datei und der Cartoons — für den Erstaufruf der Datenbank in der Vorgabe. */
export function loadDatenbankKopfStart(): Promise<DatenbankStart> {
  return gemerkt('dbKopfStart', () => Promise.all([loadJson<DatenbankKopf>(`${DB_KOPF_DATEI}.json`), loadMeta()]).then(([k, meta]) => {
    const seite = kopfSeite(k, todayIso())
    return { data: baueDataset(seite.titles, k.releases, [], meta), stand: seite.stand, gesamt: seite.gesamt }
  }))
}

/** Der Start der Saison: die Serien der laufenden Saison als kleiner Datensatz (`shared/saison-kopf.ts`); `data.teil` markiert ihn als Ausschnitt. */
export interface SaisonStart {
  data: Dataset
  stand: string
  saison: SaisonTag
}

/** `saison-kopf.json` + `meta.json` statt der drei vollen Dateien — für den Erstaufruf der Saison (Reiter „Jetzt“). */
export function loadSaisonKopfStart(): Promise<SaisonStart> {
  return gemerkt('saisonKopfStart', () => Promise.all([loadJson<SaisonKopf>(`${SAISON_KOPF_DATEI}.json`), loadMeta()]).then(([k, meta]) => ({
    data: { ...baueDataset(k.titles, k.releases, [], meta), teil: true as const },
    stand: k.stand,
    saison: k.saison,
  })))
}

export function baueDataset(alleTitel: Title[], releasesRoh: Release[], eventsRoh: ReleaseEvent[], meta: DataMeta): Dataset {
  /* Nur deutsche Fassungen sind sichtbar (`shared/nur-deutsch.ts`); die Releases mit Untertiteln allein bleiben als `nurUntertitelByTitle` für die Wege. */
  const alleReleases = fuerBesucher(releasesRoh)
  const alleEvents = fuerBesucher(eventsRoh)
  const nurUntertitelByTitle = new Map<number, Release[]>()
  for (const r of releasesRoh) {
    if (!istNurUntertitel(r)) continue
    const liste = nurUntertitelByTitle.get(r.titleId)
    if (liste) liste.push(r)
    else nurUntertitelByTitle.set(r.titleId, [r])
  }
  /* Nachschlagen (Panel, geteilter Link) kennt alle Titel; die Listen der Ansichten nur die nicht ausgeblendeten (`ecchi.ts`). */
  const titleById = new Map(alleTitel.map((t) => [t.id, t]))
  const releaseBySlug = new Map(alleReleases.map((r) => [r.slug, r]))
  const titles = ohneEcchi(alleTitel)
  const ausgeblendet = titles.length !== alleTitel.length
  /* Merker je Titelkennung: Releases und Termine sind viele, ihre Titel wenige (Kalender: ~6800 Prüfungen statt einer je Kennung). */
  const sichtbarMerker = new Map<number, boolean>()
  const sichtbar = (id: number): boolean => {
    let s = sichtbarMerker.get(id)
    if (s === undefined) {
      s = !istEcchi(titleById.get(id) ?? { genres: [] })
      sichtbarMerker.set(id, s)
    }
    return s
  }
  const releases = ausgeblendet ? alleReleases.filter((r) => sichtbar(r.titleId)) : alleReleases
  const events = ausgeblendet ? alleEvents.filter((e) => sichtbar(e.titleId)) : alleEvents

  const eventsByDate = new Map<string, ReleaseEvent[]>()
  for (const ev of events) {
    const list = eventsByDate.get(ev.date)
    if (list) list.push(ev)
    else eventsByDate.set(ev.date, [ev])
  }

  const releasesByTitle = new Map<number, Release[]>()
  for (const r of alleReleases) {
    const list = releasesByTitle.get(r.titleId)
    if (list) list.push(r)
    else releasesByTitle.set(r.titleId, [r])
  }

  /* Solange Ecchi ausgeblendet ist, gibt es auch den Genre-Filter dafür nicht. */
  const filterMeta = !ecchiZeigen() ? { ...meta, genres: meta.genres.filter((g) => g !== 'Ecchi') } : meta
  return { titles, titleById, releases, releaseBySlug, events, eventsByDate, releasesByTitle, nurUntertitelByTitle, meta: filterMeta }
}

type Einfuehren = (roh: Title[], data: Dataset) => Title[]
const eingefuehrt = new WeakMap<Title[], WeakMap<Dataset, Title[]>>()

/**
 * Eine gemerkte Titeldatei in den Index **dieses** Datensatzes bringen, je Datensatz einmal (dieselbe Liste bei jedem Aufruf). Eine Titelseite hat zwei: den
 * Ausschnitt ihres Panels und danach den vollen. Vorher bekam nur der erste Aufrufer die Titel; das Panel verschwand beim Antippen eines ähnlichen Titels.
 * Der Ausschnitt nimmt nur die Liste: Er kennt zu fremden Titeln keine Veröffentlichungen. Den Index bekommt der volle Datensatz, sobald er da ist.
 */
async function fuehreEin(data: Dataset, datei: Promise<Title[]>, ein: Einfuehren): Promise<Title[]> {
  const roh = await datei
  const je = eingefuehrt.get(roh) ?? new WeakMap<Dataset, Title[]>()
  eingefuehrt.set(roh, je)
  const da = je.get(data)
  if (da) return da
  const liste = ein(roh, data.dannVoll ? { ...data, titleById: new Map(data.titleById) } : data)
  je.set(data, liste)
  data.dannVoll?.((voll) => void fuehreEin(voll, datei, ein))
  return liste
}

/** Nur was der Index noch nicht kennt. */
const nurNeue: Einfuehren = (roh, data) => {
  for (const t of roh) if (!data.titleById.has(t.id)) data.titleById.set(t.id, t)
  return roh
}

/**
 * Vollständige Titelliste — mehrere Megabyte, deshalb erst beim Öffnen der
 * Datenbank-Ansicht. Die geladenen Titel wandern in den bestehenden Index,
 * damit das Detail-Panel sie danach ohne weiteren Abruf findet.
 */
export function loadAllTitles(data: Dataset): Promise<Title[]> {
  gibGrosseFrei() /* `franchises.json` wartete auf diese Anforderung (`kopf-bild-signal.ts`, N-640) */
  return fuehreEin(data, gemerkt('allTitles', () => loadJson<Title[]>('titles.json')), (titles, ziel) => ohneEcchi(titles.map((t) => {
    const existing = ziel.titleById.get(t.id)
    // Kuratierte Ergänzungen aus dem Kern-Datensatz nicht überschreiben. Kopie statt `Object.assign(t, …)`: `t` gehört beiden Datensätzen (~800 Titel, rund 1 ms).
    const ganz = existing ? { ...t, ...existing } : t
    ziel.titleById.set(t.id, ganz)
    return ganz
  })))
}

/**
 * Der Start der Datenbank: die Kachel-Datei (`shared/datenbank-kacheln.ts`, rund 565 KB gzip statt 889 KB) trägt dieselben Titel in derselben
 * Reihenfolge wie `titles.json`, nur ohne die Felder, die Liste, Filter und Suche nie lesen. Der Kern geht vor (wie in `loadAllTitles`), Ecchi
 * bleibt ausgeblendet. Der Index (`titleById`) bleibt unberührt: Die Kachel-Titel sind nicht vollständig, das Panel holt sich die vollen.
 */
export function loadDatenbankStart(data: Dataset): Promise<Title[]> {
  return gemerkt('dbStart', () => loadJson<Title[]>(`${DB_KACHEL_DATEI}.json`).then((kacheln) => ohneEcchi(kacheln.map((t) => {
    const kern = data.titleById.get(t.id)
    return kern ? { ...t, ...kern } : t
  }))))
}

/**
 * Macht einen unbekannten Titel auffindbar: erst der Hauptbestand (791 KB gzip), den Katalog ohne Synchro (1,9 MB gzip)
 * nur, wenn der Titel dort noch fehlt. Vorher holte jeder Titel außerhalb des Kalenders beide (Stand 08.10.2026).
 */
export async function ladeTitelBestand(data: Dataset, id: number): Promise<void> {
  if (data.ladeTitel) return data.ladeTitel(id)
  /* Eine negative Kennung ist ein Cartoon oder westlicher Film; die beiden großen Dateien führen keinen. */
  if (id < 0) return void (await ladeWestliche(data, istFilmKennung(id) ? FILME : 'cartoons.json'))
  await loadAllTitles(data)
  if (!data.titleById.has(id)) await loadOhneSynchro(data)
}


/**
 * Anime **ohne** belegte deutsche Synchro — die größte Datei des Projekts.
 *
 * Geholt wird sie erst, wenn jemand den Schalter in der Datenbank umlegt. Das
 * ist der ganze Grund, warum sie nicht in `titles.json` steht: Es sind ein
 * Vielfaches des gepflegten Bestands, und die überwältigende Mehrheit der
 * Besucher braucht sie nie.
 *
 * Wie bei `loadAllTitles` wandern die Titel in den bestehenden Index — sonst
 * fände das Detail-Panel einen gemerkten Titel nicht wieder.
 */
export function loadOhneSynchro(data: Dataset): Promise<Title[]> {
  return fuehreEin(data, gemerkt('ohneSynchro', () => loadJson<OhneSynchroRoh[]>('ohne-synchro.json')
    .then((roh) => roh.map((t): Title => ({
        ...t,
        // Der Adressvorsatz der Cover fehlt in der Datei — siehe
        // ANILIST_COVER_BASIS. Hier ist die einzige Stelle, an der er wieder
        // angehängt wird; danach sieht der Rest der App nur vollständige
        // Adressen. Ein bereits vollständiger Wert bleibt unangetastet.
        coverImage:
          t.coverImage && !t.coverImage.startsWith('http')
            ? ANILIST_COVER_BASIS + t.coverImage
            : t.coverImage,
        /**
         * Drei Felder, die die Datei nicht mitschickt, weil sie für jeden
         * dieser Titel leer wären — 900 KB, die niemand übertragen muss. Der
         * Rest der Anwendung darf sie trotzdem wie gewohnt vorfinden.
         *
         * Der Slug ist die Kennung als Text: Zu diesen Titeln gibt es keine
         * eigene Seite, also auch keinen sprechenden Namen dafür.
         */
        slug: String(t.id),
        keywords: [],
        streams: [],
      })))
    , () => []), (roh, ziel) => ohneEcchi(nurNeue(roh, ziel)))
}


/**
 * Nur die Namen und Filterfelder der Titel ohne Synchro (`ohne-synchro-namen.json`) — für den Suchhinweis, der sonst die ganze Datei
 * (gzip 1,7 MB) laden müsste. Die Titel wandern nicht in den Index der App (kein Panel dazu); fehlt die Datei, gibt es keinen Hinweis.
 */
export function loadOhneSynchroNamen(): Promise<Title[]> {
  return gemerkt('ohneNamen', () => loadJson<Title[]>('ohne-synchro-namen.json')
    .then((zeilen) => ohneEcchi(zeilen.map((t) => ({ ...t, slug: String(t.id), genres: t.genres ?? [], keywords: [], streams: [], dubConfidence: 'low' as const, ohneSynchro: true }))))
    , () => [])
}


/**
 * **Westliche Animationsserien — immer geladen, ausblendbar über den Schnellfilter „Cartoon".**
 *
 * Daniel am 12.09.2026: alle 906 aufnehmen, immer sichtbar; seit 09.10.2026 schaltet sie nur noch der
 * Schnellfilter (nicht mehr ein Schalter in den Einstellungen).
 *
 * Sie stehen in einer eigenen Datei (372 KB), nicht in `titles.json`: Wer nur
 * den Kalender aufruft, soll sie nicht mitladen. Geholt wird beim ersten
 * Aufbau der Titelliste, nicht beim Start.
 *
 * Die Titel wandern in denselben Index wie alle anderen — sonst fände das
 * Detail-Panel einen gemerkten Titel nicht wieder.
 */
export async function loadCartoons(data: Dataset): Promise<Title[]> {
  const [serien, filme] = await Promise.all([ladeWestliche(data, 'cartoons.json'), imBau(FILME, KENNUNGEN) ? ladeWestliche(data, FILME) : []])
  if (!filme.length) return serien
  const da = westlicheListe.get(serien)
  if (da?.filme === filme) return da.liste
  const liste = [...serien, ...filme]
  westlicheListe.set(serien, { filme, liste })
  return liste
}

const FILME = 'animationsfilme.json'

/** Serien und Filme zusammen: Jeder Aufruf gibt dieselbe Liste zurück, sonst rechnet die Datenbank ihre Filter neu. */
const westlicheListe = new WeakMap<Title[], { filme: Title[]; liste: Title[] }>()

const ladeWestliche = (data: Dataset, datei: string): Promise<Title[]> => fuehreEin(data, gemerkt(datei, () => loadJson<Title[]>(datei), () => []), nurNeue)

/** Wie ein Eintrag in `ohne-synchro.json` wirklich aussieht — drei Felder fehlen. */
type OhneSynchroRoh = Omit<Title, 'slug' | 'keywords' | 'streams'>


/** Der Adressvorsatz der Cover fehlt in der Datei — hier kommt er zurück, an genau einer Stelle. Siehe ANILIST_COVER_BASIS. */
export function ergaenzeReihenCover(reihe: FranchiseMember[]): FranchiseMember[] {
  for (const m of reihe) if (m.cover && !m.cover.startsWith('http')) m.cover = ANILIST_COVER_BASIS + m.cover
  return reihe
}

/**
 * Welche Staffeln, Filme und Specials zu einer Reihe gehören.
 *
 * Eigene Datei (33 KB gzip), geholt beim ersten Öffnen eines Detail-Panels.
 * Vorher las das Panel dafür `data.titles` — im Kalender sind das aber nur die
 * 133 Titel **mit Termin**. „That Time I Got Reincarnated as a Slime" zeigte
 * deshalb allein Staffel 4 als verwandten Eintrag, „I've Been Killing Slimes"
 * gar nichts (gemeldet von Daniel, 12.08.2026).
 */
export function loadFranchises(): Promise<Franchises> {
  return gemerkt('franchises', () => loadJson<Franchises>('franchises.json')
    .then((reihen) => {
      Object.values(reihen).forEach(ergaenzeReihenCover)
      return reihen
    })
    , () => ({}) as Franchises)
}

/**
 * Wie `loadFranchises`, aber erst nach `titles.json`, wenn diese schon unterwegs ist (Direktaufruf eines Titels in der Datenbank).
 * Beide teilen sich auf dem Handy dieselbe Leitung; die Reihe (Reiter, Reihenname) braucht das Panel nicht für den ersten Aufbau,
 * die Liste wartet aber auf den vollen Bestand. Hat niemand `titles.json` angefordert (Kalender), lädt die Reihe ohne sie und löst die große Datei nicht aus.
 * In beiden Fällen erst nach dem Kopfbild des Panels (`nachKopfBild`, N-442): Die Datei wiegt 225 KB gzip, das Banner ist das größte Bild.
 * Ist `titles.json` eingeplant, wartet aber auf die Bilder der Liste, wartet die Reihe mit (`nachGrossen`, N-640): sonst liefe sie allein vor den Kachelbildern.
 */
export function loadFranchisesNachTiteln(): Promise<Franchises> {
  return nachKopfBild().then(nachGrossen).then(() => {
    const titel = zusageVon('allTitles')
    if (!titel) return loadFranchises()
    return titel.then(() => undefined, () => undefined).then(() => loadFranchises())
  })
}

/**
 * Die Meldungen der Nachrichtenseite — eigene Datei, geholt beim Öffnen.
 *
 * Sie gehört nicht in den Startdatensatz: Wer den Kalender aufschlägt, will
 * Termine sehen, nicht die Chronik. 275 Meldungen sind rund 60 KB.
 */
export function loadNews(): Promise<NewsEintrag[]> {
  return gemerkt('news', () => loadJson<NewsEintrag[]>('news.json').then(bereiteNewsAuf), () => [])
}

/** Eine Kopfdatei (`shared/start-koepfe.ts`) als kleiner Datensatz; `teil`: Was darüber hinausgeht, wartet auf den vollen. */
export const kopfDatensatz = (k: StartKopf, meta: DataMeta): Dataset => ({
  ...baueDataset(k.titles, k.releases, [], meta),
  teil: true,
  ...(k.news ? { news: bereiteNewsAuf(k.news), newsErst: k.erst } : {}),
})

/** Ergänzt die gekürzten Cover-Adressen und merkt sich die Sammelartikel der Liste. */
export function bereiteNewsAuf(liste: NewsEintrag[]): NewsEintrag[] {
  for (const m of liste) if (m.cover && !m.cover.startsWith('http')) m.cover = ANILIST_COVER_BASIS + m.cover
  merkeSammelartikel(liste)
  return liste
}


/**
 * Fundstellen aus den Nachrichtenquellen, nach Titel gebündelt.
 *
 * Eigene Datei und erst beim Öffnen eines Panels geholt: Sie betrifft eine
 * Handvoll Titel, und für alle anderen wäre sie Ladelast ohne Gegenwert.
 */
export function loadMeldungen(): Promise<Map<number, Meldung[]>> {
  return gemerkt('meldungen', () => loadJson<Meldung[]>('meldungen.json')
    .then((liste) => {
      const nachTitel = new Map<number, Meldung[]>()
      for (const m of liste) nachTitel.set(m.titleId, [...(nachTitel.get(m.titleId) ?? []), m])
      return nachTitel
    })
    , () => new Map<number, Meldung[]>())
}

/** Die Angaben eines Titels in `synopses/`, wie `pipeline/lib/handlung-ausliefern.ts` sie ausliefert: unser Satz, nie der Text einer Quelle. */
export interface Synopsis {
  /** Unser Satz zur Handlung genau dieses Titels. */
  satz?: string
  /** Seite des Titels bei der Quelle, die auch seine deutsche Beschreibung führt (aniSearch oder TMDB). */
  deSource?: { name: string; url: string }
  /** Eine Beschreibung gibt es nur auf Englisch, bei AniList. */
  nurEn?: true
  asUrl?: string
  /** Zusammenfassung aus Fakten mehrerer Quellen: alle Quellen und ihre Lizenz. */
  eigen?: { quellen: { name: string; url: string }[]; lizenz: string }
  /** Nur ein Teil der Folgen liegt auf Deutsch vor: Zahl, Quelle und kurzes Zitat daraus. */
  deFolgen?: { n: number; quelle: { name: string; url: string }; zitat: string }
  /** Größtes brauchbares Plakat (TMDB): Pfad, Breite, Höhe — nur für die Vergrößerung des Covers. */
  cg?: [string, number, number]
}

/** Eine Gruppe, einmal geholt. Ohne Datei (404) führt sie niemanden; ein Fehlschlag bleibt ein Fehlschlag und wird nicht gemerkt, sonst hieße er „keine Handlung“. */
const holeSynopsen = (gruppe: string) =>
  gemerkt(`synopses/${gruppe}`, () =>
    loadJson<Record<number, Synopsis>>(`synopses/${gruppe}.json`).catch((e: unknown): Record<number, Synopsis> => {
      if (e instanceof DatenLadefehler && e.status === 404) return {}
      throw e
    }),
  )

/** Die Angaben zur Handlung eines Titels: holt nur die Gruppe, in der er liegt (rund neunzig Titel; wer sich durch eine Reihe klickt, trifft oft dieselbe). */
export async function loadSynopsis(titleId: number): Promise<Synopsis | undefined> {
  const gruppe = synopsenDatei(titleId)
  return gruppe === undefined ? undefined : (await holeSynopsen(gruppe))[titleId]
}

/** Eine deutsche Sprechrolle: Figur und Stimme. */
export interface VoiceRole {
  character: string
  actor: string
  /** 'MAIN' | 'SUPPORTING' | 'BACKGROUND' */
  role?: string
  /**
   * Woher die Rolle stammt. Fehlt = AniList.
   *
   * Anime News Network verlangt fuer die Nutzung seiner Encyclopedia-Daten eine
   * Quellennennung **und** einen Link zum jeweiligen Eintrag auf jeder Seite,
   * die die Angaben zeigt. Ohne dieses Feld liesse sich nicht sagen, ob der
   * Link ueberhaupt faellig ist.
   */
  von?: 'ann' | 'anisearch' | 'wikipedia'
}

/** Die Sprecherliste eines Titels samt Herkunft. */
export interface Voices {
  roles: VoiceRole[]
  /** Adresse des ANN-Encyclopedia-Eintrags, wenn von dort Rollen stammen. */
  annUrl?: string
  /** de.wikipedia-Seite der Rollen (CC BY-SA: Quelle mit Link); `unsicher` = Tabelle nennt diesen Teil nicht. */
  wikipedia?: { seite: string; url: string; unsicher?: string }
}

const voiceCache = new Map<number, Promise<Voices>>()

/**
 * Deutsche Synchronsprecher eines Titels — eine eigene Datei je Titel.
 *
 * Anders als die Handlung liegt das **nicht** in Gruppen: Bei rund zwanzig
 * Rollen je Titel wäre eine Gruppe von neunzig Titeln schnell hundert Kilobyte
 * groß, und geholt wird sie für eine einzige aufgeklappte Liste. Eine Datei je
 * Titel sind zwei Kilobyte.
 *
 * Fehlt die Datei, hat AniList für diesen Titel keine deutschen Stimmen — das
 * ist kein Fehler, sondern die Antwort.
 */
export function loadVoices(titleId: number): Promise<Voices> {
  let geladen = voiceCache.get(titleId)
  if (!geladen) {
    geladen = loadJson<{ roles?: VoiceRole[]; annUrl?: string; wikipedia?: Voices['wikipedia'] }>(`voices/${titleId}.json`)
      .then((d) => ({ roles: d.roles ?? [], annUrl: d.annUrl, wikipedia: d.wikipedia }))
      .catch(() => ({ roles: [] }))
    voiceCache.set(titleId, geladen)
  }
  return geladen
}

/**
 * Adresse eines ICS-Feeds — **ohne** Build-Kennung.
 *
 * Das ist kein Versehen, sondern der Unterschied zwischen Abrufen und
 * Abonnieren: Diese Adresse trägt jemand in Google Calendar oder Outlook ein,
 * und die fragt sie monatelang immer wieder ab. Eine Kennung darin würde beim
 * nächsten Deploy auf eine Datei zeigen, die es nicht mehr gibt — das Abo wäre
 * still tot.
 */
export function feedUrl(name: string): string {
  return `${import.meta.env?.BASE_URL ?? '/'}data/feeds/${name}`
}

/** Absolute URL — Google Calendar und Outlook brauchen sie zum Abonnieren. */
export function absoluteFeedUrl(name: string): string {
  return new URL(feedUrl(name), window.location.href).toString()
}

/**
 * **Weitere Namen je Titel — nur für die Suche.**
 *
 * aniSearchs Synonyme tragen oft den deutschen Namen, unter dem jemand sucht („Dais
 * Abenteuer"), ohne dass er angezeigt wird. Sie liegen in einer eigenen Datei und kommen
 * erst mit der Datenbank-Ansicht; bis dahin sucht die Suche wie bisher.
 */
const SYNONYME = new Map<number, string[]>()

export function loadSynonyme(): Promise<void> {
  return gemerkt('synonyme', () => loadJson<Record<string, string[]>>('synonyme.json')
    .then((roh) => {
      for (const [id, namen] of Object.entries(roh)) SYNONYME.set(Number(id), namen)
    })
    , () => {})
}

export function synonymeFuer(id: number): string[] {
  return SYNONYME.get(id) ?? []
}

let kinoZuletztPromise: Promise<Record<number, string>> | undefined

/** Monat (`JJJJ-MM`) des letzten deutschen Kinostarts eines Films — eine kleine Datei, erst geladen, wenn ein Film offen ist. */
export function loadKinoZuletzt(titleId: number): Promise<string | undefined> {
  kinoZuletztPromise ??= loadJson<Record<number, string>>('kino-zuletzt.json').catch(() => ({}))
  return kinoZuletztPromise.then((monate) => monate[titleId])
}

/** Belegte Geschichte eines Titels (`geschichte.json`, Issue 7938): eine kleine Datei, erst geladen, wenn ein Panel offen ist. */
export function loadGeschichte(titleId: number): Promise<GeschichteEintrag[]> {
  return gemerkt('geschichte', () => loadJson<Geschichten>('geschichte.json'), (): Geschichten => ({})).then((alle) => alle[titleId] ?? [])
}

const discGruppen = new Map<number, Promise<Record<number, DiscAusgabe[]>>>()

/** Die deutschen Disc-Ausgaben eines Titels — dieselben Gruppen wie die Handlung. */
export async function loadDiscAusgaben(titleId: number): Promise<DiscAusgabe[]> {
  const gruppe = gruppeVon(titleId)
  if (gruppe === undefined) return []
  let geladen = discGruppen.get(gruppe)
  if (!geladen) {
    geladen = loadJson<Record<number, DiscAusgabe[]>>(`disc/${gruppe}.json`).catch(() => ({}))
    discGruppen.set(gruppe, geladen)
  }
  return (await geladen)[titleId] ?? []
}
