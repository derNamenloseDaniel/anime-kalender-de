/** Was der Start von der Saison braucht (`saison-kopf.ts`); der Rest in `saison.ts` lädt erst mit seinen Ansichten. */

/** Die vier Anime-Saisons Japans; `jpSeason` am Titel nutzt dieselben Namen wie AniList. */
export type Saison = 'WINTER' | 'SPRING' | 'SUMMER' | 'FALL'
export interface SaisonTag {
  jahr: number
  saison: Saison
}

export const FOLGE: Saison[] = ['WINTER', 'SPRING', 'SUMMER', 'FALL']

/** Die Saison eines Datums (`JJJJ-MM-TT`): Januar bis März Winter, April bis Juni Frühling, Juli bis September Sommer, Rest Herbst. */
export function saisonVon(datum: string): SaisonTag {
  const monat = Number(datum.slice(5, 7))
  return { jahr: Number(datum.slice(0, 4)), saison: FOLGE[Math.min(3, Math.floor((monat - 1) / 3))]! }
}

/** Fernseh- und Web-Serien — Filme, OVAs und Specials gehören nicht in den Saison-Überblick. */
export const istSerie = (format: string | undefined): boolean => format === 'TV' || format === 'ONA'

export const gleicheSaison = (a: SaisonTag | undefined, b: SaisonTag): boolean => a?.jahr === b.jahr && a.saison === b.saison
