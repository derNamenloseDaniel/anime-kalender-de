/**
 * **Filmreihen der westlichen Animationsfilme** aus dem Feld `reihe` der Rohdatei (TMDB `belongs_to_collection`). Reine Logik, kein Dateizugriff;
 * der Bauschritt ist `bau/film-reihen.ts`. In der Ausgabe dieselbe Form wie die Reihen der Cartoons: `franchiseId` am Titel, Glieder in `franchises.json`.
 *
 * Ein Film, der schon als Anime geführt wird, steht nicht in `animationsfilme.json` (`animationsfilm-zwilling.ts`). Führt ihn genau ein Anime-Titel unter
 * derselben TMDB-Filmkennung, treten die übrigen Filme der Reihe dieses Titels bei; der Anime-Titel selbst bleibt unverändert.
 */
import { istFilmKennung } from '../../shared/film-kennung.ts'
import { nachKinostart } from '../../shared/film-reihe.ts'
import type { FranchiseMember, Franchises, Title } from '../../shared/types.ts'
import type { FilmRoh } from './animationsfilm-roh.ts'

type FilmTitel = Pick<Title, 'id' | 'franchiseId' | 'jpStart' | 'jpYear'>
type ReihenRoh = Record<string, Pick<FilmRoh, 'id' | 'tmdbId' | 'reihe'>>

export interface FilmReihe {
  /** Wird `franchiseId`: die Reihe des Anime-Zwillings, sonst die kleinste Kennung der Filme (wie bei den Cartoons). */
  id: number
  /** Kennung der TMDB-Reihe. */
  tmdb: number
  /** Die ausgelieferten Filme in der Reihenfolge ihres Kinostarts. */
  filme: number[]
  /** Anime-Titel, die Filme derselben TMDB-Reihe sind und dieser Reihe angehören. */
  zwillinge: number[]
}

/** TMDB-Filmkennung → der eine Anime-Titel mit dieser Kennung. Tragen mehrere Titel sie, ist die Zuordnung nicht sicher und fehlt. */
export function zwillingeJeTmdb<T extends FilmTitel>(anime: T[], tmdbTitles: Record<string, { tmdbId?: number; kind?: string }>): Map<number, T> {
  const je = new Map<number, T[]>()
  for (const t of anime) {
    const e = tmdbTitles[String(t.id)]
    if (e?.kind === 'movie' && e.tmdbId) je.set(e.tmdbId, [...(je.get(e.tmdbId) ?? []), t])
  }
  return new Map([...je].flatMap(([tmdbId, titel]) => (titel.length === 1 ? [[tmdbId, titel[0]!] as const] : [])))
}

/** Eine Reihe ab zwei Teilen, davon mindestens ein ausgelieferter Film. Nicht ausgelieferte Filme ohne sicheren Zwilling fehlen: Eine Nummer ohne Titel gibt es nicht. */
export function bildeFilmReihen(filme: FilmTitel[], roh: ReihenRoh, zwillinge: ReadonlyMap<number, FilmTitel>): FilmReihe[] {
  const ausgeliefert = new Map(filme.map((t) => [t.id, t]))
  const je = new Map<number, { filme: FilmTitel[]; anime: FilmTitel[] }>()
  for (const f of Object.values(roh)) {
    if (!f.reihe) continue
    const g = je.get(f.reihe.id) ?? { filme: [], anime: [] }
    const film = ausgeliefert.get(f.id)
    const anime = film ? undefined : zwillinge.get(f.tmdbId)
    if (film) g.filme.push(film)
    if (anime) g.anime.push(anime)
    je.set(f.reihe.id, g)
  }
  const reihen: FilmReihe[] = []
  for (const [tmdb, g] of je) {
    if (!g.filme.length || g.filme.length + g.anime.length < 2) continue
    const erster = g.anime.sort(nachKinostart)[0]
    const reiheVon = (t: FilmTitel): number => t.franchiseId ?? t.id
    const id = erster ? reiheVon(erster) : Math.min(...g.filme.map((t) => t.id))
    reihen.push({ id, tmdb, filme: g.filme.sort(nachKinostart).map((t) => t.id), zwillinge: g.anime.filter((t) => reiheVon(t) === id).map((t) => t.id) })
  }
  return reihen.sort((a, b) => a.id - b.id)
}

/**
 * Die Filme in `franchises.json`: in der Reihenfolge des Kinostarts, ohne die Marke „ohne Synchro“ (ob es eine deutsche Fassung gibt, ist bei ihnen offen
 * oder „laut JustWatch“, nie widerlegt). Ein Film ohne jedes Datum gilt als noch nicht erschienen. Reihen ohne Film bleiben, wie sie sind.
 * In einer Reihe nur aus Filmen fehlt das Cover: Ihre Teile stehen als Nummern da, das Bild trägt der Film selbst, und die Datei lädt jedes Panel.
 */
export function mitFilmGliedern(reihen: Franchises): Franchises {
  for (const glieder of Object.values(reihen)) {
    if (!glieder.some((m) => istFilmKennung(m.id))) continue
    const nurFilme = glieder.every((m) => istFilmKennung(m.id))
    for (const m of glieder) if (istFilmKennung(m.id)) richteFilmGlied(m, nurFilme)
    glieder.sort(nachKinostart)
  }
  return reihen
}

function richteFilmGlied(m: FranchiseMember, ohneCover: boolean): void {
  delete m.ohneSynchro
  if (ohneCover) delete m.cover
  if (!m.jpStart && !m.jpYear) m.jpStatus = 'NOT_YET_RELEASED'
}

/** Was an den ausgelieferten Filmreihen nicht stimmt, je Fund die Kennung des Titels (leer = in Ordnung). `bekannt`: Kennungen aller ausgelieferten Titel. */
export function filmReihenFehler(filme: FilmTitel[], roh: ReihenRoh, franchises: Franchises, bekannt: ReadonlySet<number>): { id: number; text: string }[] {
  const fehler: { id: number; text: string }[] = []
  const jeTmdb = new Map<number, FilmTitel[]>()
  for (const t of filme) {
    const reihe = roh[String(t.id)]?.reihe
    if (reihe) jeTmdb.set(reihe.id, [...(jeTmdb.get(reihe.id) ?? []), t])
  }
  for (const [tmdb, teile] of jeTmdb) {
    if (teile.length < 2) continue
    const soll = teile[0]!.franchiseId
    for (const t of teile) {
      if (t.franchiseId === undefined || t.franchiseId !== soll) fehler.push({ id: t.id, text: `Film ${t.id}: TMDB-Reihe ${tmdb} mit ${teile.length} Filmen, aber keine gemeinsame Reihe (${t.franchiseId ?? 'keine'} statt ${soll ?? 'keiner'})` })
      else if (!franchises[soll!]?.some((m) => m.id === t.id)) fehler.push({ id: t.id, text: `Film ${t.id}: fehlt in franchises.json unter ${soll}` })
    }
  }
  for (const [reihe, glieder] of Object.entries(franchises)) {
    if (!glieder.some((m) => istFilmKennung(m.id))) continue
    for (const m of glieder) if (!bekannt.has(m.id)) fehler.push({ id: m.id, text: `Reihe ${reihe}: „${m.name}“ (${m.id}) ist kein ausgelieferter Titel` })
  }
  return fehler
}
