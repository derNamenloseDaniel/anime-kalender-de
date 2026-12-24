/**
 * Seiten-Detektiv DD-53 (23.12.2026, Issue 7911): Ein Handbeleg sagt „bei diesem Anbieter auf Deutsch“, der Titel zeigt dort keinen Weg (The Irregular,
 * Visitor Arc: Beleg bei Prime seit August, auf der Seite „Sprache offen“). Je Titel und Anbieter zählt der jüngste Beleg; nur Titel im Datensatz.
 */
import { hatKeineEigeneSeite } from '../../shared/kanal-anbieter.ts'
import { PLATFORMS, type PlatformId, type StreamLink, type Title } from '../../shared/types.ts'
import { titelName } from './laden.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'

const AMAZON = /amazon\.|primevideo\./

/** Meint der Weg den Anbieter des Belegs? Ein Anbieter ohne eigene Webseite (Aniverse) steht als Kanal an der Prime-Seite. */
const meint = (s: StreamLink, plattform: PlatformId): boolean =>
  s.platform === plattform ||
  (hatKeineEigeneSeite(plattform) && s.platform === 'primevideo' && [s.kanal, ...(s.kanaele ?? [])].some((k) => k?.toLowerCase() === PLATFORMS[plattform].name.toLowerCase()))

/** Zeigt der Titel beim Anbieter einen Weg (Stream oder, bei Prime, ein Amazon-Bezugsweg)? */
const hatWeg = (t: Title, plattform: PlatformId): boolean =>
  (t.streams ?? []).some((s) => meint(s, plattform)) || (plattform === 'primevideo' && (t.watchLinks ?? []).some((w) => w.kind === 'stream' && AMAZON.test(w.url)))

/** Ist der Weg seit dem Beleg abgegangen? Dann ist der Beleg überholt, und die Seite nennt den Abgang. Ein Beleg nach dem Abgang zählt weiter. */
const seitherEntfernt = (t: Title, plattform: PlatformId, belegAm: string | undefined): boolean =>
  Boolean(belegAm) && (t.entfernteStreams ?? []).some((s) => meint(s, plattform) && (s.entferntAm ?? '') >= belegAm!)

export function handbelegOhneWeg(b: Bestand): Regel {
  const juengster = new Map<string, NonNullable<Bestand['handbelege']>[number]>()
  for (const e of b.handbelege ?? []) {
    const k = `${e.anilistId}|${e.platform}`
    if ((e.checkedAt ?? '') >= (juengster.get(k)?.checkedAt ?? '')) juengster.set(k, e)
  }
  const jeId = new Map(b.titles.map((t) => [t.id, t]))
  const ja = [...juengster.values()].filter((e) => e.dub === true && e.available !== false && jeId.has(e.anilistId))
  const treffer: Treffer[] = ja
    .filter((e) => !hatWeg(jeId.get(e.anilistId)!, e.platform) && !seitherEntfernt(jeId.get(e.anilistId)!, e.platform, e.checkedAt))
    .map((e) => {
      const t = jeId.get(e.anilistId)!
      return { schluessel: `${e.anilistId}|${e.platform}`, text: `${titelName(t)}: Handbeleg vom ${e.checkedAt ?? '?'} „${e.platform} auf Deutsch“, die Seite zeigt dort keinen Weg`, ort: `/t/${t.slug}/` }
    })
  return regel('DD-53', 'Handbeleg „auf Deutsch“ ohne Weg beim Anbieter', 'Besucher sieht den belegten deutschen Weg nicht', ja.length, treffer)
}
