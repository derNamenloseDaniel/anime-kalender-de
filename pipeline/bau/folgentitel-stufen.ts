import { resolve } from 'node:path'
import type { Title } from '../../shared/types.ts'
import { ROOT, readJson } from '../lib/util.ts'
import { mitHandvorrang } from '../lib/tmdb-von-hand.ts'
import { crFolgentitel, ladeCrArchiv, mitCrTiteln, type CrSerie } from './folgentitel-cr.ts'
import { crFolgentitelGeteilt } from './folgentitel-cr-geteilt.ts'
import { tmdbFolgentitel, type TmdbEintrag } from './folgentitel-tmdb.ts'
import { tmdbKurzeSerie, tmdbStaffelMitGegenprobe } from './folgentitel-tmdb-gegenprobe.ts'
import { alleinInhaber, tmdbAlleinStaffel } from './folgentitel-tmdb-allein.ts'
import { verlaengereBisFolgenzahl } from './folgentitel-verlaengern.ts'
import { tmdbStaffelFolgentitel } from './folgentitel-tmdb-staffel.ts'
import { tmdbTitelNachDatum } from './folgentitel-tmdb-datum.ts'
import { mitKitsuTiteln, type KitsuEintrag } from './folgentitel-kitsu.ts'
import { rtlplusFolgentitel, type RtlplusEintrag } from './folgentitel-rtlplus.ts'
import { ladeHandTitel, mitHandTiteln } from './folgentitel-hand.ts'
import { ohnePlatzhalterTitel } from './folgentitel-zeilen.ts'

interface Folge {
  nr: number
  minuten?: number
  de?: string
  en?: string
  ja?: string
  datum?: string
}

/** Die Dateien, aus denen die Stufen nach aniSearch Titel holen: deutsche Crunchyroll-Serien nach Adresse, TMDB-Folgen und RTL+-Titel je Titel, Handzuordnung. */
export interface TitelQuellen {
  crSerien: Map<string, CrSerie>
  tmdbFolgen: Record<string, TmdbEintrag>
  tmdbNamen: Record<string, { nameDe?: string }>
  /** Titel, denen ihre TMDB-Serie allein gehört; fehlt das Feld, gilt keiner als Alleininhaber (`tmdbAlleinStaffel` bleibt aus). */
  tmdbAllein?: Set<number>
  kitsu: Record<string, KitsuEintrag>
  rtlplus: Record<string, RtlplusEintrag>
  hand: Record<string, Map<number, string>>
}

export function ladeTitelQuellen(): TitelQuellen {
  const cr = readJson<{ serien: (CrSerie & { url: string; katalog?: string })[] }>('data/crunchyroll-dub.json', { serien: [] }).serien
  const tmdbNamen = mitHandvorrang(readJson<Record<string, { nameDe?: string; tmdbId?: number }>>('data/tmdb-titles.json', {}))
  return {
    crSerien: new Map(cr.filter((s) => s.katalog === 'de').map((s) => [s.url, s])),
    tmdbFolgen: readJson('data/tmdb-folgen.json', {}),
    tmdbNamen,
    tmdbAllein: alleinInhaber(tmdbNamen),
    kitsu: readJson('data/kitsu-folgen.json', {}),
    rtlplus: readJson<{ titel?: Record<string, RtlplusEintrag> }>('data/rtlplus-folgen.json', {}).titel ?? {},
    hand: ladeHandTitel(resolve(ROOT, 'data/folgentitel-hand.yaml')),
  }
}

/** Ein Titel hat keine Folge ohne Namen mehr — dann braucht keine weitere Stufe zu laden. */
export function luecke(f: Folge[] | undefined): boolean {
  return !f || f.length < 2 || f.some((x) => !x.de)
}

/** Nummer → Titel der Folgen, die schon einen Titel (deutsch, sonst englisch oder japanisch) tragen. */
function vorhandeneTitel(f: Folge[] | undefined): Map<number, string> {
  return new Map((f ?? []).flatMap((x) => (x.de ?? x.en ?? x.ja ? [[x.nr, (x.de ?? x.en ?? x.ja) as string] as [number, string]] : [])))
}

/** Nummer → deutscher Titel; englische/japanische Rückfälle würden den Abgleich gegen deutsche Quellen (RTL+) kippen. */
export function deutscheTitel(f: Folge[] | undefined): Map<number, string> {
  return new Map((f ?? []).flatMap((x) => (x.de ? [[x.nr, x.de] as [number, string]] : [])))
}

/**
 * Die aniSearch-Liste, wo sie Titel schuldig bleibt, nacheinander gefüllt: Crunchyroll, RTL+, TMDB, zuletzt die Handzuordnung. Ein vorhandener Titel bleibt;
 * die Archive werden nur geöffnet, wo es eine Lücke gibt.
 */
export function mitFremdTiteln(t: Title, ausAsRoh: Folge[] | undefined, q: TitelQuellen): Folge[] | undefined {
  const ausAs = ohnePlatzhalterTitel(ausAsRoh)
  const kitsu = q.kitsu[String(t.id)]
  /* Auch eine Liste, die kürzer ist als die Folgenzahl, hat eine Lücke: TMDB kann die fehlenden Nummern liefern (Kickers 23 von 26). */
  const fehlt = (f: Folge[] | undefined): boolean => luecke(f) || (t.episodes ?? 0) > (f?.length ?? 0)
  if (!fehlt(ausAs)) return mitKitsuTiteln(t, ausAs, kitsu)
  const crUrl = t.streams.find((s) => s.platform === 'crunchyroll')?.url
  const crSerie = crUrl ? q.crSerien.get(crUrl) : undefined
  const archiv = ladeCrArchiv(crSerie?.seriesId)
  const mitCr = mitCrTiteln(ausAs, crFolgentitel(t, crSerie, archiv) ?? crFolgentitelGeteilt(t, crSerie, archiv, vorhandeneTitel(ausAs)))
  const mitRtl = mitCrTiteln(mitCr, rtlplusFolgentitel(deutscheTitel(mitCr), q.rtlplus[String(t.id)]), true)
  if (!fehlt(mitRtl)) return mitKitsuTiteln(t, mitRtl, kitsu)
  const nummern = mitRtl?.length ? mitRtl.map((x) => x.nr) : Array.from({ length: t.episodes ?? 0 }, (_, i) => i + 1)
  /* Eine Liste kürzer als die Folgenzahl (Kickers 23 von 26) bekommt TMDB-Titel auch für die fehlenden Nummern; `verlaengereBisFolgenzahl` prüft sie dann gegen die vorhandenen. */
  const tmdbNummern = (mitRtl?.length ?? 0) >= (t.episodes ?? 0) ? nummern : Array.from({ length: t.episodes ?? 0 }, (_, i) => i + 1)
  const tmdbName = q.tmdbNamen[String(t.id)]?.nameDe
  const tmdbVorhanden = vorhandeneTitel(mitRtl)
  /* Zuletzt die Wege, die der Name nicht trägt: Gegenprobe an den schon benannten Folgen, Kurzserie mit Name, Länge und Jahr (`folgentitel-tmdb-gegenprobe.ts`). */
  const tmdbEigen = tmdbFolgentitel(t, tmdbName, q.tmdbFolgen[String(t.id)], tmdbNummern, tmdbVorhanden)
    ?? (q.tmdbAllein?.has(t.id) ? tmdbAlleinStaffel(t, tmdbName, q.tmdbFolgen[String(t.id)], tmdbNummern, tmdbVorhanden) : undefined)
    ?? tmdbStaffelMitGegenprobe(t, q.tmdbFolgen[String(t.id)], tmdbNummern, tmdbVorhanden)
    ?? tmdbKurzeSerie(t, tmdbName, q.tmdbFolgen[String(t.id)], tmdbNummern)
  // Container-Staffel nur ohne jeden vorhandenen Titel: ohne Reihenfolge-Gegenprobe (vgl. `reihenfolgeStimmt`) füllt sie keine Teillisten.
  const containerStaffel = vorhandeneTitel(mitRtl).size ? undefined : tmdbStaffelFolgentitel(t, q.tmdbFolgen[String(t.franchiseId)], nummern)
  const mitTmdbStaffel = verlaengereBisFolgenzahl(t, mitCrTiteln(mitRtl, tmdbEigen ?? containerStaffel), tmdbEigen, deutscheTitel(mitRtl))
  const mitTmdb = mitCrTiteln(mitTmdbStaffel, tmdbTitelNachDatum(mitTmdbStaffel, q.tmdbFolgen[String(t.id)]))
  return mitKitsuTiteln(t, mitHandTiteln(mitTmdb, q.hand[String(t.id)], t.episodes ?? undefined), kitsu)
}
