/**
 * **TV-Guide neben der Programmseite** (N170): Beide werden getrennt ausgewertet, dann je Termin zusammengelegt. Gemeinsam gezählt kippte die
 * Nummerierung der Programmsendungen (Solo Leveling verlor zehn Folgen, weil die Guide-Sendung die Zielstaffel schon belegte).
 *
 * Der Guide füllt nur Lücken, jede Sichtung der Programmseite bleibt mit Tag und Uhrzeit. Tragen beide belegte Nummern, kommen die fehlenden Folgen dazu.
 * Hat die Programmseite nur Sendetage (Folgentitel in keiner Liste), kommen weitere Sendetage dazu, ohne Nummer. Nennt der Guide keine
 * brauchbare Nummer, die Programmseite aber schon, stehen seine Sendetage in einem eigenen Termin: Gezählte Tage unter belegten Folgen wären falsche Nummern.
 */
import type { Release } from '../../shared/types.ts'

interface Folge {
  nr: number
  tag: string
  zeit?: string
}

const folgenVon = (r: Release): Folge[] =>
  Object.entries(r.schedule.observed ?? {}).map(([n, tag]) => ({ nr: Number(n), tag, zeit: r.schedule.zeiten?.[Number(n)] ?? r.schedule.time }))

/** `basis` mit genau diesen Folgen; Zahl, erste Nummer, Starttag und Uhrzeiten folgen daraus. */
function mitFolgen(basis: Release, guide: Release, folgen: Folge[]): Release {
  const nummern = folgen.map((f) => f.nr)
  const ab = Math.min(...nummern)
  const zeiten = new Set(folgen.map((f) => f.zeit))
  const { time: _time, zeiten: _zeiten, firstEpisodeNumber: _nr, ...plan } = basis.schedule
  const einheitlich = zeiten.size === 1 ? [...zeiten][0] : undefined
  return {
    ...basis,
    schedule: {
      ...plan,
      firstEpisodeDate: [basis.schedule.firstEpisodeDate, guide.schedule.firstEpisodeDate].sort()[0]!,
      ...(einheitlich ? { time: einheitlich } : { zeiten: Object.fromEntries(folgen.flatMap((f) => (f.zeit ? [[f.nr, f.zeit]] : []))) }),
      ...(ab > 1 ? { firstEpisodeNumber: ab } : {}),
      episodeCount: Math.max(...nummern) - ab + 1,
      observed: Object.fromEntries(folgen.map((f) => [f.nr, f.tag])),
    },
    tvLetzteSichtung: [basis.tvLetzteSichtung!, guide.tvLetzteSichtung!].sort()[1]!,
    herkunft: `${basis.herkunft} Weitere Sendetage aus dem TV-Guide von Anime2You.`,
    sources: [...new Set([...basis.sources!, ...guide.sources!])],
  }
}

/** Beide mit belegten Nummern: Der Guide ergänzt die Folgen, die der Programmseite fehlen. */
function mitFehlendenFolgen(basis: Release, guide: Release): Release {
  const da = folgenVon(basis)
  const bekannt = new Set(da.map((f) => f.nr))
  const neu = folgenVon(guide).filter((f) => !bekannt.has(f.nr))
  return neu.length ? mitFolgen(basis, guide, [...da, ...neu]) : basis
}

/** Die Programmseite hat nur gezählte Sendetage: Die Tage des Guides kommen dazu, gezählt wird neu nach Tag. */
function mitFehlendenTagen(basis: Release, guide: Release): Release {
  const da = folgenVon(basis)
  const bekannt = new Set(da.map((f) => f.tag))
  const neu = folgenVon(guide).filter((f) => !bekannt.has(f.tag))
  if (!neu.length) return basis
  const platz = (f: Folge): string => `${f.tag}T${f.zeit ?? ''}`
  const alle = [...da, ...neu].sort((a, b) => platz(a).localeCompare(platz(b)) || a.nr - b.nr)
  return mitFolgen(basis, guide, alle.map((f, i) => ({ ...f, nr: i + 1 })))
}

/** Sendetage des Guides ohne Folgennummer als eigener Termin. */
const eigenerTermin = (guide: Release): Release => ({ ...guide, slug: `${guide.slug}-guide`, herkunft: `${guide.herkunft} Nur Sendetage: Eine Folgennummer in unserer Zählung ist nicht belegt.` })

/** Legt die Guide-Termine über die Programm-Termine gleichen Slugs; die übrigen kommen dazu. `istFilm`: Ein Film bleibt ein Werk, eine spätere Sendung ist keine Folge 2. */
export function mitGuideTerminen(programm: Release[], guide: Release[], istFilm: (titleId: number) => boolean): Release[] {
  const je = new Map(guide.map((r) => [r.slug, r]))
  const aus = programm.map((r) => {
    const g = je.get(r.slug)
    if (!g || (r.folgenBelegt && !g.folgenBelegt)) return r
    je.delete(r.slug)
    if (istFilm(r.titleId)) return r
    return r.folgenBelegt ? mitFehlendenFolgen(r, g) : mitFehlendenTagen(r, g)
  })
  return [...aus, ...[...je.values()].map((g) => (g.folgenBelegt || istFilm(g.titleId) ? g : eigenerTermin(g)))]
}
