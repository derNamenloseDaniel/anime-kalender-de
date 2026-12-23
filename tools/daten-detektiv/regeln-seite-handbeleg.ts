/**
 * Seiten-Detektiv DD-53 (23.12.2026, Issue 7911): Ein Handbeleg sagt „bei diesem Anbieter auf Deutsch“, der Titel zeigt dort keinen Weg (The Irregular,
 * Visitor Arc: Beleg bei Prime seit August, auf der Seite „Sprache offen“). Je Titel und Anbieter zählt der jüngste Beleg; nur Titel im Datensatz.
 */
import type { Title } from '../../shared/types.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'

const AMAZON = /amazon\.|primevideo\./

/** Zeigt der Titel beim Anbieter einen Weg (Stream oder, bei Prime, ein Amazon-Bezugsweg)? */
const hatWeg = (t: Title, plattform: string): boolean =>
  (t.streams ?? []).some((s) => s.platform === plattform) || (plattform === 'primevideo' && (t.watchLinks ?? []).some((w) => w.kind === 'stream' && AMAZON.test(w.url)))

export function handbelegOhneWeg(b: Bestand): Regel {
  const juengster = new Map<string, NonNullable<Bestand['handbelege']>[number]>()
  for (const e of b.handbelege ?? []) {
    const k = `${e.anilistId}|${e.platform}`
    if ((e.checkedAt ?? '') >= (juengster.get(k)?.checkedAt ?? '')) juengster.set(k, e)
  }
  const jeId = new Map(b.titles.map((t) => [t.id, t]))
  const ja = [...juengster.values()].filter((e) => e.dub === true && e.available !== false && jeId.has(e.anilistId))
  const treffer: Treffer[] = ja
    .filter((e) => !hatWeg(jeId.get(e.anilistId)!, e.platform))
    .map((e) => {
      const t = jeId.get(e.anilistId)!
      return { schluessel: `${e.anilistId}|${e.platform}`, text: `${titelName(t)}: Handbeleg vom ${e.checkedAt ?? '?'} „${e.platform} auf Deutsch“, die Seite zeigt dort keinen Weg`, ort: `/t/${t.slug}/` }
    })
  return regel('DD-53', 'Handbeleg „auf Deutsch“ ohne Weg beim Anbieter', 'Besucher sieht den belegten deutschen Weg nicht', ja.length, treffer)
}
