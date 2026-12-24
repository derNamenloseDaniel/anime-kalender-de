/**
 * Titelmarken für Widersprüche, an denen der Bau selbst abbricht (22.12.2026). Anlass: Die Sammel-PRs 7213, 7654, 7656, 7662 und 7736 blieben wegen
 * ein bis drei Titeln ganz liegen: Der Bau endet vor `check:bestand`, und nur dessen Prüfungen druckten Marken (`lib/quarantaene.ts`).
 * Der Bau bricht weiter ab; die Marke sagt nur, wessen neuer Stand im Sammel-PR draußen bleiben kann (`tools/sammel-zurueckhalten.mjs`).
 */
import { kennzeichenDesTitels } from '../../tools/quarantaene-kennzeichen.mjs'
import { markenZeile } from '../../tools/quarantaene.mjs'
import type { Release, Title } from '../../shared/types.ts'

export const PRUEFUNG = 'bau-widerspruch'

export interface MarkenBestand {
  titles: ReadonlyMap<number, Title>
  releases: Release[]
  /** Titel hinter dem Schalter (`ohne-synchro.json`): DD-06 nennt nur solche (24.12.2026, 202282 blieb ohne Marke). Gelesen erst beim Abbruch. */
  hinterToggle?: () => Title[]
}

/**
 * Der eine Titel, von dem eine Fehlerzeile spricht: Sie beginnt mit `Titel <id>`, `Anime <id>` oder `"<slug>"` und nennt keinen zweiten.
 * Alles andere (zwei Titel, unbekannte Kennung, Struktur) ist `undefined` und bekommt keine Marke.
 */
export function titelDesFehlers(zeile: string, slugs: ReadonlyMap<string, number>, bekannt: (id: number) => boolean): number | undefined {
  const ids = new Set<number>()
  for (const m of zeile.matchAll(/\b(?:Titel|Anime) (-?\d+)\b/g)) ids.add(Number(m[1]))
  for (const m of zeile.matchAll(/"([\w.-]+)"/g)) if (slugs.has(m[1]!)) ids.add(slugs.get(m[1]!)!)
  const [id] = ids
  const amAnfang = /^(?:Titel|Anime) -?\d+\b/.test(zeile) || slugs.has(/^"([\w.-]+)"/.exec(zeile)?.[1] ?? '')
  return ids.size === 1 && amAnfang && bekannt(id!) ? id : undefined
}

/** Eine Marke je Fehlerzeile mit eindeutigem Titel. Weniger Marken als Fehler heißt für den Leser: nicht zurückhalten. */
export function widerspruchMarken(fehler: string[], { titles, releases, hinterToggle }: MarkenBestand): string[] {
  const slugs = new Map(releases.map((r) => [r.slug, r.titleId]))
  const alle = new Map([...(hinterToggle?.() ?? []).map((t) => [t.id, t] as const), ...titles])
  return fehler.flatMap((f) => {
    const id = titelDesFehlers(f, slugs, (x) => alle.has(x))
    return id === undefined ? [] : [markenZeile(id, PRUEFUNG, f, kennzeichenDesTitels(id, alle.values(), releases))]
  })
}
