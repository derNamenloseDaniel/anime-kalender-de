import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { newsWert } from '../../shared/news-aufmacher.ts'
import { addDays } from '../../shared/time.ts'
import type { NewsEintrag, NewsMeldung, Release, Title } from '../../shared/types.ts'

/**
 * **Woran die News-Seite erkennt, was groß gezeigt wird** (27.12.2026): Beliebtheit, Banner und gemeinsames Studio je Eintrag. Im Seitenbau, nicht im Datenbau: Es
 * sind Angaben zum Titel, keine Meldungen, und sie sollen nie im Verlauf der News landen.
 */

/** So viele Tage zurück bekommen Einträge ein Gesicht: das Fenster der Seite und ein Schritt „Ältere News“. */
const TAGE = 28
/** So viele Einträge je Tag tragen ihr Banner (die Kopfdatei soll klein bleiben). */
const BANNER_JE_TAG = 4
/** Ab so vielen Einträgen eines Studios am selben Tag ist es die Überschrift wert. */
const STUDIO_AB = 3

type Roh = { tmdbId?: number; beliebtheit?: number }
const begrenzt = (wert: number, hoechstens: number): number => Math.round(Math.max(0, Math.min(hoechstens, wert)))

/** 0 bis 40: kommende Filme nach TMDB-Beliebtheit (sie haben noch keine Wertung), alles andere nach Wertung und Zahl der Anbieter. */
export function beliebtVon(titel: Pick<Title, 'score' | 'streams'> | undefined, beliebtheit: number | undefined): number {
  const gefragt = beliebtheit ? 10 * Math.log2(1 + beliebtheit) : 0
  const gelobt = titel?.score ? (titel.score - 60) * 1.2 + Math.min(3, titel.streams?.length ?? 0) * 3 : 0
  return Math.max(begrenzt(gefragt, 40), begrenzt(gelobt, 36))
}

/** Nur TMDB: AniList liefert Banner in einer einzigen Größe (bis 500 KB). */
const bannerVon = (url: string | undefined): string | undefined => (url && /\/t\/p\/w\d+\//.test(url) ? url.replace(/\/t\/p\/w\d+\//, '/t/p/w500/') : undefined)

/** Wie oft jedes Studio unter den Einträgen eines Tages vorkommt. */
function studioZahl(tag: NewsEintrag[], titel: ReadonlyMap<number, Title>): Map<string, number> {
  const zahl = new Map<string, number>()
  for (const e of tag) for (const s of new Set(titel.get(e.titelId)?.studios)) zahl.set(s, (zahl.get(s) ?? 0) + 1)
  return zahl
}

/** Die Einträge eines Tages mit Gesicht, in ihrer Reihenfolge. */
function tagMitGesicht(tag: NewsEintrag[], titel: ReadonlyMap<number, Title>, beliebtheit: (t: Title) => number | undefined): NewsEintrag[] {
  const studios = studioZahl(tag, titel)
  const mit = tag.map((e): NewsEintrag => {
    const t = titel.get(e.titelId)
    const studio = t?.studios?.find((s) => studios.get(s)! >= STUDIO_AB)
    return { ...e, beliebt: beliebtVon(t, t && beliebtheit(t)), ...(studio ? { studio } : {}) }
  })
  const vorn = new Set([...mit].sort((a, b) => newsWert(b) - newsWert(a)).slice(0, BANNER_JE_TAG))
  return mit.map((e) => {
    const banner = vorn.has(e) ? bannerVon(titel.get(e.titelId)?.bannerImage) : undefined
    return banner ? { ...e, banner } : e
  })
}

/** Alle Einträge; ältere als `TAGE` bleiben, wie sie sind. */
export function mitNewsGesicht(news: NewsEintrag[], titel: ReadonlyMap<number, Title>, beliebtheit: (t: Title) => number | undefined, stand: string): NewsEintrag[] {
  const ab = addDays(stand, -TAGE)
  const jeTag = new Map<string, NewsEintrag[]>()
  for (const e of news) if (e.am >= ab) jeTag.set(e.am.slice(0, 10), [...(jeTag.get(e.am.slice(0, 10)) ?? []), e])
  const neu = new Map<NewsEintrag, NewsEintrag>()
  for (const tag of jeTag.values()) tagMitGesicht(tag, titel, beliebtheit).forEach((e, i) => neu.set(tag[i]!, e))
  return news.map((e) => neu.get(e) ?? e)
}

/** „Folgen 284–348“ oder „ab Folge 13“ einer Ankündigung, die nicht bei Folge 1 beginnt. */
const folgenVon = (m: NewsMeldung): string | undefined =>
  m.art !== 'angekuendigt' || !m.von ? undefined : m.bis && m.bis !== m.von ? `Folgen ${m.von}–${m.bis}` : m.bis ? `Folge ${m.von}` : `ab Folge ${m.von}`

/** „Staffel 2“ aus dem Vermerk des Termins, sonst die Folgen: Ohne sie läse sich der Start der zweiten Staffel wie der des ganzen Titels. Ein Teil der Reihe nennt seine Staffel selbst, nicht seine Folgen. */
export function mitStaffel(news: NewsEintrag[], releases: readonly Pick<Release, 'slug' | 'hinweis'>[]): NewsEintrag[] {
  const jeRelease = new Map(releases.flatMap((r) => { const s = /^Staffel \d+(?=[,:. ])/.exec(r.hinweis ?? '')?.[0]; return s ? [[r.slug, s] as const] : [] }))
  return news.map((e) => {
    const teilVon = (m: NewsMeldung) => (m.release && !m.teil && jeRelease.get(m.release)) || folgenVon(m)
    if (!e.meldungen.some(teilVon)) return e
    return { ...e, meldungen: e.meldungen.map((m) => (teilVon(m) ? { ...m, staffel: teilVon(m)! } : m)) }
  })
}

const lies = <T>(ordner: string, datei: string, sonst: T): T => (existsSync(join(ordner, datei)) ? (JSON.parse(readFileSync(join(ordner, datei), 'utf8')) as T) : sonst)

/** Schreibt die Gesichter in `news.json` des übersetzten Datenordners; muss vor den Kopfdateien laufen. `roh`: Ordner der Rohdateien mit der TMDB-Beliebtheit. */
export function ergaenzeNewsGesicht(datenOrdner: string, roh = 'data'): void {
  const news = lies<NewsEintrag[]>(datenOrdner, 'news.json', [])
  const stand = lies<{ generatedAt?: string }>(datenOrdner, 'meta.json', {}).generatedAt?.slice(0, 10)
  if (!news.length || !stand) return
  const filme = lies<Title[]>(datenOrdner, 'animationsfilme.json', [])
  const titel = new Map([...lies<Title[]>(datenOrdner, 'cartoons.json', []), ...filme, ...lies<Title[]>(datenOrdner, 'titles.json', [])].map((t) => [t.id, t]))
  /* Nach TMDB-Kennung: Die Rohdateien kennen unsere eigene Kennung nicht. Film und Serie zählen dort getrennt. */
  const jeTmdb = (datei: string) => new Map(Object.values(lies<Record<string, Roh>>(roh, datei, {})).map((r) => [r.tmdbId, r.beliebtheit]))
  const [film, serie] = [jeTmdb('animationsfilme.json'), jeTmdb('cartoons.json')]
  const istFilm = new Set(filme.map((t) => t.id))
  const beliebtheit = (t: Title) => (t.westlich ? (istFilm.has(t.id) ? film : serie).get(t.tmdbId) : undefined)
  writeFileSync(join(datenOrdner, 'news.json'), JSON.stringify(mitStaffel(mitNewsGesicht(news, titel, beliebtheit, stand), lies<Release[]>(datenOrdner, 'releases.json', []))))
}
