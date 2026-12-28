/**
 * DD-45, zweiter Teil (Daniel, 23.12.2026, DRAMAtical Murder: drei Knöpfe, eine Prime-Seite): zwei Knöpfe desselben Anbieters führen zur selben
 * Seite. Gelesen wird der ganze Kasten, auch „Weitere Anbieter“. Der erste Teil (mehrere Pillen in einem Bereich): `regeln-seite-meldungen.ts`.
 */
import type { Title } from '../../shared/types.ts'
import { titelName } from './laden.ts'
import type { Regel, Treffer } from './regel.ts'
import { anbieterMehrfach } from './regeln-seite-meldungen.ts'
import { panelTitelAlle, type SeitenBestand } from './seite-hilfen.ts'
import { hoechstensAngaben, kastenVon, type Bereich, type KastenSicht } from './seite-kasten.ts'

/** TMDBs Übersicht nennt mehrere Anbieter auf einer Seite; sie ist keine Seite des Anbieters. */
const ZIEL_UEBERSICHT = /themoviedb\.org/

function gleichesZiel(t: Title, bereiche: Bereich[]): Treffer[] {
  const je = new Map<string, { name: string; href: string; anzahl: number }>()
  for (const a of bereiche.flatMap((x) => x.angaben)) for (const o of a.optionen) {
    if (!o.href || ZIEL_UEBERSICHT.test(o.href)) continue
    const k = `${a.anbieter}|${o.href}`
    je.set(k, { name: a.name, href: o.href, anzahl: (je.get(k)?.anzahl ?? 0) + 1 })
  }
  return [...je].filter(([, z]) => z.anzahl > 1).map(([k, z]) => ({
    schluessel: `${t.id}|ziel|${k}`,
    text: `${titelName(t)}: ${z.anzahl} Knöpfe von „${z.name}“ führen zur selben Seite (${z.href.replace(/^https?:\/\//, '').slice(0, 80)})`,
    ort: `/t/${t.slug}/`,
  }))
}

/** DD-45 ganz: mehrere Pillen eines Anbieters in einem Bereich, dazu mehrere seiner Knöpfe zur selben Seite. */
export function anbieterOderZielMehrfach(b: SeitenBestand, kasten: KastenSicht = kastenVon(b)): Regel {
  const r = anbieterMehrfach(b, kasten)
  return { ...r, treffer: [...r.treffer, ...panelTitelAlle(b).filter((t) => hoechstensAngaben(b, t) > 1).flatMap((t) => gleichesZiel(t, kasten(t)))] }
}
