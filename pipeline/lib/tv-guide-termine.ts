/**
 * **TV-Guide neben der Programmseite** (N170): Beide werden getrennt ausgewertet, dann je Termin zusammengelegt. Gemeinsam gezählt kippte die
 * Nummerierung der Programmsendungen (Solo Leveling verlor zehn Folgen, weil die Guide-Sendung die Zielstaffel schon belegte).
 *
 * Steht die Nummer der Programmseite in einer Folgenliste (`folgenBelegt`), gilt sie und der Guide ergänzt. Ist sie nur gezählt, gilt der Guide;
 * gezählte Folgen bleiben nur, wo sie nach Nummer und Tag vor seiner ersten liegen.
 */
import type { Release } from '../../shared/types.ts'

type Beobachtet = Record<number, string>

const zeitDer = (r: Release, nr: number): string | undefined => r.schedule.zeiten?.[nr] ?? r.schedule.time

/** Die Folgen beider Termine, je Folge mit Tag und Uhrzeit ihrer Quelle. */
function folgenVereint(basis: Release, guide: Release): { observed: Beobachtet; zeiten: Beobachtet } {
  const g = guide.schedule.observed as Beobachtet
  const ersteNr = Math.min(...Object.keys(g).map(Number))
  const ersterTag = Object.values(g).sort()[0]!
  const observed: Beobachtet = {}
  const zeiten: Beobachtet = {}
  const nimm = (r: Release, gilt: (nr: number, tag: string) => boolean): void => {
    for (const [n, tag] of Object.entries(r.schedule.observed as Beobachtet)) {
      const nr = Number(n)
      if (!gilt(nr, tag)) continue
      observed[nr] = tag
      const zeit = zeitDer(r, nr)
      if (zeit) zeiten[nr] = zeit
      else delete zeiten[nr]
    }
  }
  if (basis.folgenBelegt) {
    nimm(guide, () => true)
    nimm(basis, () => true)
  } else {
    nimm(basis, (nr, tag) => nr < ersteNr && tag < ersterTag)
    nimm(guide, () => true)
  }
  return { observed, zeiten }
}

function vereint(basis: Release, guide: Release): Release {
  const { observed, zeiten } = folgenVereint(basis, guide)
  const nummern = Object.keys(observed).map(Number)
  const ab = Math.min(...nummern)
  const uhrzeiten = new Set(Object.values(zeiten))
  const { time: _time, zeiten: _zeiten, firstEpisodeNumber: _nr, ...plan } = basis.schedule
  return {
    ...basis,
    schedule: {
      ...plan,
      firstEpisodeDate: [basis.schedule.firstEpisodeDate, guide.schedule.firstEpisodeDate].sort()[0]!,
      ...(uhrzeiten.size === 1 ? { time: [...uhrzeiten][0] } : { zeiten }),
      ...(ab > 1 ? { firstEpisodeNumber: ab } : {}),
      episodeCount: Math.max(...nummern) - ab + 1,
      observed,
    },
    tvLetzteSichtung: [basis.tvLetzteSichtung!, guide.tvLetzteSichtung!].sort()[1]!,
    folgenBelegt: true,
    herkunft: `${basis.herkunft} Weitere Sendetage aus dem TV-Guide von Anime2You.`,
    sources: [...new Set([...basis.sources!, ...guide.sources!])],
  }
}

/** Legt die Guide-Termine über die Programm-Termine gleichen Slugs; die übrigen kommen dazu. */
export function mitGuideTerminen(programm: Release[], guide: Release[]): Release[] {
  const je = new Map(guide.map((r) => [r.slug, r]))
  const aus = programm.map((r) => {
    const g = je.get(r.slug)
    je.delete(r.slug)
    return g ? vereint(r, g) : r
  })
  return [...aus, ...je.values()]
}
