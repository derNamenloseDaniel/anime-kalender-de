import type { Title } from '../../shared/types.ts'
import { FORMATE, echterTitel, passtZu, serieHeisstGleich, type TmdbEintrag, type TmdbFolge } from './folgentitel-tmdb.ts'

/**
 * **Zwei Wege zu deutschen TMDB-Folgentiteln, die `tmdbFolgentitel` bewusst ablehnt** (Messung 09.12.2026 an den 273 offenen
 * Mängeln `folgentitel` mit frischem Abruf `language=de-DE`, Bericht in `docs/wissen/folgentitel-quellen.md`): Jede Zuordnung
 * bleibt belegt, nur der Beleg ist ein anderer als der Serienname.
 *
 * 1. **Gegenprobe statt Name** (`tmdbStaffelMitGegenprobe`): Zwei TMDB-Staffeln gleicher Länge und gleichen Jahres (Baki 2001) oder ein
 *    anderer Serienname (Bakugan Mechtanium Surge gegen „Bakugan Battle Brawlers“, Pokémon Horizonte gegen „Pocket Monsters“) ließen
 *    `tmdbFolgentitel` aufgeben. Die schon benannten Folgen (aniSearch o. ä.) entscheiden hier: Genau **eine** Staffel gleicher Länge
 *    muss an denselben Nummern dieselben Titel tragen, sonst gibt es nichts.
 * 2. **Kurze Serie** (`tmdbKurzeSerie`): OVA und Kurzserien mit 2 bis 5 Folgen fallen unter die Sechs-Folgen-Grenze, die lange Reihen
 *    vor Verwechslung schützt. Dort hat TMDB meist genau eine Staffel unter genau dem Namen; Name, Länge und Jahr müssen alle stimmen.
 *
 * Beides nimmt nur echte deutsche Titel (`echterTitel`), nie den englischen Rückfall.
 */

/** Wie viele benannte Folgen die Gegenprobe mindestens vergleichen muss; weniger sagt über die Nummerierung nichts. */
const MIN_VERGLICHEN = 5
/** Anteil der verglichenen Folgen, die gleich heißen müssen (Übersetzungen weichen manchmal ab, Verschiebungen nicht). */
const MIN_ANTEIL = 0.9

/** OVA ist in `FORMATE` nicht enthalten, weil lange Reihen dort selten sind; für Kurzserien zählt es mit. */
const KURZ_FORMATE = new Set([...FORMATE, 'OVA'])
const KURZ_MIN = 2

export const istKurzeSerie = (format: string | null | undefined, episodes: number | null | undefined): boolean =>
  KURZ_FORMATE.has(format ?? '') && (episodes ?? 0) >= KURZ_MIN && (episodes ?? 0) < 6

/** Ob der Folgen-Abruf für diesen Titel dem Bau etwas bringen kann (der Sammler holt nur dafür). */
export const tmdbFolgenNutzbar = (format: string | null | undefined, episodes: number | null | undefined): boolean =>
  (FORMATE.has(format ?? '') && (episodes ?? 0) >= 6) || istKurzeSerie(format, episodes)

/** Die TMDB-Staffeln ab 1 mit lückenlosen Nummern 1 bis N, nach Staffelnummer. */
function staffelnAb1(eintrag: TmdbEintrag | undefined): TmdbFolge[][] {
  const je = new Map<number, TmdbFolge[]>()
  for (const f of eintrag?.folgen ?? []) if (f.s >= 1) je.set(f.s, [...(je.get(f.s) ?? []), f])
  return [...je.entries()].sort((a, b) => a[0] - b[0]).map(([, fs]) => [...fs].sort((a, b) => a.e - b.e)).filter((fs) => fs.every((f, i) => f.e === i + 1))
}

/** Erstausstrahlungsjahr der Staffel; ohne ein einziges Datum `undefined`. */
function jahrDerStaffel(fs: TmdbFolge[]): number | undefined {
  const jahre = fs.map((f) => Number(f.datum?.slice(0, 4))).filter((j) => j > 0)
  return jahre.length ? Math.min(...jahre) : undefined
}

function titelAus(fs: TmdbFolge[], nummern: number[]): Map<number, string> | undefined {
  const aus = new Map<number, string>()
  for (const f of fs) {
    const t = echterTitel(f)
    if (t && nummern.includes(f.e)) aus.set(f.e, t)
  }
  return aus.size ? aus : undefined
}

/** Genug schon benannte Folgen tragen in dieser Staffel an derselben Nummer denselben Titel (englischer TMDB-Titel zählt als Vergleich mit). */
export function staffelStimmtMitVorhandenem(staffel: TmdbFolge[], vorhanden: Map<number, string>): boolean {
  const nachNummer = new Map(staffel.map((f) => [f.e, f]))
  let verglichen = 0
  let gleich = 0
  for (const [nr, v] of vorhanden) {
    const f = nachNummer.get(nr)
    if (!f) continue
    verglichen++
    if (passtZu(v, f)) gleich++
  }
  return verglichen >= MIN_VERGLICHEN && gleich >= verglichen * MIN_ANTEIL
}

/**
 * Serie ab sechs Folgen: die eine TMDB-Staffel mit unserer Folgenzahl und (±1) unserem Beginnjahr, deren Titel an den Nummern der schon
 * benannten Folgen stimmen. Der Serienname bleibt unbeachtet, die Gegenprobe ist die schärfere Bedingung. Zwei Staffeln, die bestehen, oder keine: `undefined`.
 */
export function tmdbStaffelMitGegenprobe(titel: Title, eintrag: TmdbEintrag | undefined, nummern: number[], vorhanden: Map<number, string>): Map<number, string> | undefined {
  if (!FORMATE.has(titel.format ?? '') || !titel.episodes || titel.episodes < 6 || !titel.jpYear) return undefined
  const passend = staffelnAb1(eintrag).filter((fs) => {
    const jahr = jahrDerStaffel(fs)
    return fs.length === titel.episodes && jahr !== undefined && Math.abs(jahr - titel.jpYear!) <= 1 && staffelStimmtMitVorhandenem(fs, vorhanden)
  })
  return passend.length === 1 ? titelAus(passend[0]!, nummern) : undefined
}

/**
 * OVA oder Kurzserie mit 2 bis 5 Folgen: TMDB führt unter unserem Namen genau eine Staffel ab 1 mit unserer Folgenzahl und (±1) unserem Beginnjahr.
 * Ohne benannte Folge gibt es keine Gegenprobe der Nummern, darum muss hier alles andere stimmen.
 */
export function tmdbKurzeSerie(titel: Title, tmdbNameDe: string | undefined, eintrag: TmdbEintrag | undefined, nummern: number[]): Map<number, string> | undefined {
  if (!istKurzeSerie(titel.format, titel.episodes) || !titel.jpYear || !serieHeisstGleich(titel, eintrag?.nameDe ?? tmdbNameDe)) return undefined
  const staffeln = staffelnAb1(eintrag)
  const nurEine = new Set((eintrag?.folgen ?? []).filter((f) => f.s >= 1).map((f) => f.s)).size === 1
  const fs = staffeln[0]
  const jahr = fs && jahrDerStaffel(fs)
  if (!nurEine || !fs || fs.length !== titel.episodes || jahr === undefined || Math.abs(jahr - titel.jpYear) > 1) return undefined
  return titelAus(fs, nummern)
}
