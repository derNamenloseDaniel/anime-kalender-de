/**
 * **Eine Nummer, eine Zeile** je Folgenliste (30.10.2026): aniSearch führt manche Folgen doppelt, einmal mit Datum und
 * englischem/japanischem Titel, einmal ohne Datum mit dem deutschen Titel (Sieben Schatten, Teufelsprinzen, Makabe, 1575, 877).
 * Zeilen derselben Nummer, die sich nicht widersprechen, werden zu einer ergänzt. Widersprechen sie sich (zwei Fassungen
 * mit eigenem Titel und Datum), sind es echte Doppelungen: sie bleiben beide stehen und stehen in `ECHTE_DOPPELUNGEN`.
 */
export interface NummernFolge {
  nr: number
  minuten?: number
  de?: string
  en?: string
  ja?: string
  datum?: string
}

/** Titel (AniList-ID) → Nummern, die in der Quelle wirklich zweimal vorkommen: 151126 Folge 13 (Teil 1 und Teil 2). */
export const ECHTE_DOPPELUNGEN: Record<number, number[]> = { 151126: [13] }

const FELDER = ['minuten', 'de', 'en', 'ja', 'datum'] as const

/**
 * Zeilen, die aniSearch in die Folgenliste schreibt, die aber keine Folge des Titels sind (N-220, 12.12.2026). Belegt ist jede Zeile dadurch, dass die übrigen
 * Zeilen die Folgenzahl des Titels ergeben, die AniList und aniSearch (`info.episodes`) nennen:
 * - 131586 (86 Teil 2, 12 Folgen): die zweite Nummer 10 vom 05.03.2022 ist die Zusammenfassung „At Least as a Human“ (Folge 21.5 der en.wikipedia-Liste „List of 86 episodes“), keine Ausstrahlung von Folge 10.
 * - 151126 (OVA, 2 Folgen): die leeren Zeilen 1 und 2 (ohne Titel, Datum, Minuten) stehen neben den zwei belegten Teilen (Nummer 13, Teil 1 und 2; aniSearch zählt 2).
 * - 188055 (Tayo 2, 26 Folgen): die leere Zeile 26 steht neben Folge 27 „Hanas besonderer Tag“; ohne sie bleiben 26 Zeilen (TMDB Staffel 2: 26).
 * `datum` nennt die Zeile genau (nur sie fällt); `leer` trifft nur eine Zeile, die außer der Nummer kein Feld trägt.
 */
export const KEINE_FOLGE: Record<number, { nr: number; datum?: string; leer?: true }[]> = {
  131586: [{ nr: 10, datum: '2022-03-05' }],
  151126: [{ nr: 1, leer: true }, { nr: 2, leer: true }],
  188055: [{ nr: 26, leer: true }],
}

const ohneFelder = (z: NummernFolge): boolean => FELDER.every((k) => z[k] === undefined)

/** Die Liste ohne die Zeilen, die `KEINE_FOLGE` für diesen Titel nennt. */
export function ohneKeineFolge<T extends NummernFolge>(titelId: number, f: T[]): T[] {
  const weg = KEINE_FOLGE[titelId] ?? []
  return f.filter((z) => !weg.some((w) => w.nr === z.nr && (w.leer ? ohneFelder(z) : w.datum === z.datum)))
}

/**
 * Ohne die leeren Zeilen über der Folgenzahl, wenn aniSearch seine eigene Zahl als Schätzung führt (26.12.2026: Psyren, aniSearch „vorläufige Schätzung“ 12,
 * AniList 10 bis zum 28.12.; die Liste zeigte zwei Folgen, die es nicht gibt). Eine Zeile mit Titel, Datum oder Minuten bleibt, ebenso jede Nummer bis
 * `belegtBis` (höchste belegte deutsche Folge); ohne Folgenzahl gilt die Liste, wie sie ist.
 */
export function ohneGeschaetzteUeberzahl<T extends NummernFolge>(f: T[], folgenzahl: number | undefined, geschaetzt: boolean, belegtBis: number): T[] {
  if (!geschaetzt || !folgenzahl) return f
  const bis = Math.max(folgenzahl, belegtBis)
  return f.filter((z) => z.nr <= bis || !ohneFelder(z))
}

/** Zwei Zeilen widersprechen sich, wenn ein Feld in beiden steht und verschieden ist. */
function widersprechen(a: NummernFolge, b: NummernFolge): boolean {
  return FELDER.some((k) => a[k] !== undefined && b[k] !== undefined && a[k] !== b[k])
}

/** Ergänzt `a` um die Felder von `b`, die `a` fehlen. */
function ergaenze(a: NummernFolge, b: NummernFolge): NummernFolge {
  const aus: NummernFolge = { ...a }
  for (const k of FELDER) if (aus[k] === undefined && b[k] !== undefined) Object.assign(aus, { [k]: b[k] })
  return aus
}

/** Fasst Zeilen gleicher Nummer zusammen, die sich nicht widersprechen; die Reihenfolge der ersten Zeile bleibt. `verschmolzen` zählt die entfallenen Zeilen. */
export function eineZeileJeNummer<T extends NummernFolge>(f: T[]): { folgen: T[]; verschmolzen: number } {
  const aus: T[] = []
  let verschmolzen = 0
  for (const zeile of f) {
    const index = aus.findIndex((x) => x.nr === zeile.nr && !widersprechen(x, zeile))
    if (index < 0) {
      aus.push(zeile)
      continue
    }
    aus[index] = ergaenze(aus[index], zeile) as T
    verschmolzen++
  }
  return { folgen: aus, verschmolzen }
}

/** Nummern, die in einer Folgenliste mehrfach vorkommen. */
export function doppelteNummern(nummern: number[]): number[] {
  const gesehen = new Set<number>()
  const doppelt = new Set<number>()
  for (const n of nummern) (gesehen.has(n) ? doppelt : gesehen).add(n)
  return [...doppelt].sort((a, b) => a - b)
}

/** Doppelte Nummern einer Liste, die nicht als echte Doppelung des Titels vermerkt sind. */
export function unerlaubteDoppelte(titelId: number, nummern: number[]): number[] {
  const erlaubt = ECHTE_DOPPELUNGEN[titelId] ?? []
  return doppelteNummern(nummern).filter((n) => !erlaubt.includes(n))
}
