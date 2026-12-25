/**
 * **Ein aniSearch-Eintrag, zwei Titel** (25.12.2026): aniSearch führt manchmal zwei AniList-Einträge in einer Folgenliste
 * (Cat’s Eye 1983: 73 Folgen, die 36 der ersten und die 37 der zweiten Staffel 146310). Ohne Teilung stehen die Folgen der
 * zweiten auch unter der ersten. Geteilt wird nur mit Beleg: Die Liste ist nach Nummern lückenlos, genau ein Titel derselben
 * Reihe ohne eigenen aniSearch-Eintrag hat genau die überzähligen Folgen, und das Datum an der Nahtstelle ist das
 * AniList-Ende des ersten Teils. Sonst bleibt die Liste, wie sie ist (Hamtaro: die Fortsetzung steht nicht im Bestand).
 */
import type { Title } from '../../shared/types.ts'

interface Zeile {
  nr: number
  datum?: string
}

/** Die Zeilen mit eigener Zählung ab 1. */
const abEins = <F extends Zeile>(f: F[]): F[] => f.map((x, i) => ({ ...x, nr: i + 1 }))

/** Anteile von `t` und `s` an der Liste `f`, oder `undefined`, wenn kein Datum die Naht belegt. */
function anteile<F extends Zeile>(t: Title, s: Title, f: F[]): [F[], F[]] | undefined {
  const n = t.episodes!
  /* `s` folgt auf `t`: die letzte Zeile von `t` trägt dessen Ende, `s` beginnt nicht früher. */
  if (t.jpEnd && f[n - 1]!.datum === t.jpEnd && (s.jpYear ?? 0) >= Number(t.jpEnd.slice(0, 4))) return [f.slice(0, n), abEins(f.slice(n))]
  /* `s` geht `t` voraus (Saint Seiya Teil 1 vor Teil 2): beide Enden müssen stimmen. */
  const k = s.episodes!
  if (s.jpEnd && t.jpEnd && f[k - 1]!.datum === s.jpEnd && f.at(-1)!.datum === t.jpEnd && s.jpEnd < t.jpEnd) return [abEins(f.slice(k)), f.slice(0, k)]
  return undefined
}

/** Je Titel-Kennung die eigene Zeilenliste, nur für die geteilten Einträge. `eigen`: aniSearch-Zeilen, die dem Titel allein gehören. */
export function teileBuendel<F extends Zeile>(titel: Title[], hatEintrag: (id: number) => boolean, eigen: (t: Title) => F[] | undefined): Map<number, F[]> {
  const ohneEintrag = titel.filter((t) => t.franchiseId && t.episodes && !hatEintrag(t.id))
  const funde = titel.flatMap((t) => {
    const f = t.franchiseId && t.episodes ? eigen(t) : undefined
    if (!f || f.length <= t.episodes! || f.some((x, i) => x.nr !== i + 1)) return []
    const treffer = ohneEintrag.flatMap((s) => {
      const a = s.franchiseId === t.franchiseId && s.episodes === f.length - t.episodes! ? anteile(t, s, f) : undefined
      return a ? [{ t, s, a }] : []
    })
    return treffer.length === 1 ? treffer : []
  })
  /* Beanspruchen zwei Listen denselben Titel, ist keine Zuordnung belegt. */
  const einmalig = funde.filter((x) => funde.filter((y) => y.s.id === x.s.id).length === 1)
  return new Map(einmalig.flatMap(({ t, s, a }): [number, F[]][] => [[t.id, a[0]], [s.id, a[1]]]))
}
