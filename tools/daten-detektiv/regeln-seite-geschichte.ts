/**
 * DD-50 (Issue 7938): Eine Meldung sagt „neu“ oder „endlich“, die Geschichte des Titels belegt aber einen früheren deutschen Stream.
 * Hält `news.json` gegen `geschichte.json`; das Urteil ist dasselbe, mit dem der Bau die Meldung berichtigt (`lib/titel-geschichte.ts`).
 */
import { fruehererStreamBelegt, sagtErstmals } from '../../pipeline/lib/titel-geschichte.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'

export function erstmalsTrotzGeschichte(b: Bestand): Regel {
  const belegt = fruehererStreamBelegt(b.geschichten ?? {})
  const titel = new Map(b.titles.map((t) => [t.id, t]))
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const e of b.news)
    for (const m of e.meldungen) {
      if (!sagtErstmals(m)) continue
      geprueft++
      if (!belegt(e, m)) continue
      const id = m.teilId ?? e.titelId
      const t = titel.get(id)
      treffer.push({
        schluessel: `${id}|${e.am}|${m.art}`,
        text: `${t ? titelName(t) : e.titel}: Meldung vom ${e.am} sagt „neu“ oder „Nach N Jahren“, die Geschichte belegt einen früheren deutschen Stream`,
        ...(t ? { ort: `/t/${t.slug}/` } : {}),
      })
    }
  return regel('DD-50', 'Meldung sagt „neu“ trotz früherem deutschem Stream', 'Besucher liest „erstmals“ oder „endlich“ zu etwas, das es schon gab', geprueft, treffer)
}
