/**
 * Block „TMDB-Kennungen von Hand (gegen den Bestand)“ aus `check-logic-bestand.ts`: Einlesen und Zusicherungen, ohne eigenen Dateizugriff
 * (`lies` liefert den Text einer Datei relativ zum Repo), damit ein Test die Verdrahtung samt Warnzeile mit Fixtures fahren kann.
 */
import yaml from 'js-yaml'
import type { DataMeta, Title } from '../../shared/types.ts'
import { mitZurueckgestellten, zurueckgestellt as zurueckgestelltIds } from './quarantaene.ts'
import { uebernimmVonHand, type HandCacheEintrag } from './tmdb-von-hand.ts'
import { geteilteFilmeWarnzeile, geteilteFilmGruppen, reihenfremdImBestand } from './tmdb-eindeutig.ts'

type Pruefe = (name: string, bedingung: boolean, gefunden?: unknown) => void

/** Fährt die Zusicherungen und druckt Hinweise über `ausgabe`; gibt die Zahl der Zusicherungen zurück (Abgriff für den Aufrufer). */
export function pruefeTmdbHandBestand(lies: (datei: string) => string, pruefeEinzel: Pruefe, ausgabe: (zeile: string) => void): number {
  let gezaehlt = 0
  const pruefe: Pruefe = (name, bedingung, gefunden) => {
    gezaehlt++
    pruefeEinzel(name, bedingung, gefunden)
  }
  const eintraege = (yaml.load(lies('data/tmdb-von-hand.yaml')) as { anilistId: number; tmdbId?: number; ohne?: true }[] | null) ?? []
  /*
    Dieselbe TMDB-Kennung an zwei Titeln ist erlaubt und kommt vor: TMDB führt „Dragon Ball Z
    Kai" und dessen „Final Chapters" als eine Serie, unser Bestand trennt sie. Erlaubt ist das
    nur innerhalb derselben Reihe — sonst wandern Wege zu einem fremden Werk.
  */
  const jeTmdb = new Map<number, number[]>()
  for (const e of eintraege) {
    if (e.tmdbId) jeTmdb.set(e.tmdbId, [...(jeTmdb.get(e.tmdbId) ?? []), e.anilistId])
  }
  /*
    **Beide Bestände zählen.** „Super Dragon Ball Heroes" hat keine deutsche Synchro und steht
    deshalb in `ohne-synchro.json` — eine TMDB-Kennung braucht es trotzdem, denn genau dort
    beantwortet sie die Frage „gibt es das irgendwo?".
  */
  const imBestand = [
    ...(JSON.parse(lies('public/data/titles.json')) as Title[]),
    ...(JSON.parse(lies('public/data/ohne-synchro.json')) as Title[]),
  ]
  const bestand = new Map(imBestand.map((t) => [t.id, t]))
  const meta = JSON.parse(lies('public/data/meta.json')) as Partial<DataMeta>
  const zurueckgestellt = zurueckgestelltIds(meta).ids
  // Ein zurückgestellter Titel fehlt im Bestand, sein Reihenkopf ist unbekannt: er gälte sonst als eigene Reihe (Miraculous 10016892, 29.12.2026).
  const fremdGeteilt = [...jeTmdb.values()]
    .map((ids) => ids.filter((id) => !zurueckgestellt.has(id)))
    .filter((ids) => ids.length > 1)
    .filter((ids) => new Set(ids.map((id) => bestand.get(id)?.franchiseId ?? `solo-${id}`)).size > 1)
  pruefe('eine geteilte TMDB-Kennung bleibt in ihrer Reihe', fremdGeteilt.length === 0, fremdGeteilt)
  // Dasselbe über den ganzen Cache, nicht nur die Handzeilen (Bestand 12.11.2026: 0 Funde; Einträge ohne Titel im Bestand zählen nicht).
  // Mit Handvorrang wie im Bau: die Handzeile gilt, auch bevor der Wochenabruf sie in die Datei schreibt (Anlass 99196, 23.11.2026).
  const tmdbCache = JSON.parse(lies('data/tmdb-titles.json')) as Record<string, HandCacheEintrag>
  uebernimmVonHand(tmdbCache, eintraege, '')
  const reihenfremd = reihenfremdImBestand(tmdbCache, bestand)
  pruefe('keine TMDB-Kennung hängt an Titeln verschiedener Reihen', reihenfremd.length === 0, reihenfremd)
  // Neue geteilte Filmteile (Kitaro-Kandidaten) warnen nur: die Beteiligten verlieren ihre TMDB-Angaben ohnehin, eine falsche Aussage kommt nicht live.
  const filmWarnung = geteilteFilmeWarnzeile(geteilteFilmGruppen(tmdbCache, (id) => bestand.has(Number(id))))
  if (filmWarnung) ausgabe(filmWarnung)
  // Zurückgestellt ist nicht verloren: Sonst macht ein einziger zurückgestellter Titel mit Handzeile den ganzen Bau rot (21258, 24.12.2026).
  const bekannt = mitZurueckgestellten(new Set(bestand.keys()), meta)
  const ohneTitel = eintraege.filter((e) => !bekannt.has(e.anilistId)).map((e) => e.anilistId)
  pruefe('jede AniList-Kennung steht im Bestand', ohneTitel.length === 0, ohneTitel)
  // Ein Titel ohne eigenen TMDB-Eintrag trägt kein Plakat (Kitaro 10019697: es war das des Originals); die Handzeile räumt es ab, die Plakatläufe sparen ihn aus.
  const plakate = JSON.parse(lies('data/tmdb-poster.json')) as Record<string, unknown>
  const ohneMitPlakat = eintraege.filter((e) => e.ohne && e.anilistId in plakate).map((e) => e.anilistId)
  pruefe('kein Titel mit `ohne` in tmdb-von-hand.yaml steht in tmdb-poster.json', ohneMitPlakat.length === 0, ohneMitPlakat)
  return gezaehlt
}
