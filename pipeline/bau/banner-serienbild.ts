import type { Title } from '../../shared/types.ts'

/** Zuordnung Titel → TMDB (`data/tmdb-titles.json`, mit Handvorrang). */
export type SerienZuordnung = Record<string, { tmdbId?: number; kind?: string; miss?: true; suchfehler?: true } | null | undefined>
/** Folgen der TMDB-Serie je Titel (`data/tmdb-folgen.json`); Staffel 0 sind Specials. */
export type SerienFolgen = Record<string, { tmdbId?: number; folgen?: { s: number }[] } | undefined>

/** TMDB-Serien, auf die mehr als ein Titel zeigt: Deren Hintergrundbild kann höchstens zu einem davon gehören. */
export function geteilteSerien(zuordnung: SerienZuordnung): Set<number> {
  const zahl = new Map<number, number>()
  for (const z of Object.values(zuordnung)) if (z?.tmdbId && z.kind === 'tv') zahl.set(z.tmdbId, (zahl.get(z.tmdbId) ?? 0) + 1)
  return new Set([...zahl].filter(([, n]) => n > 1).map(([id]) => id))
}

/**
 * Zeigt das TMDB-Hintergrundbild womöglich einen anderen Teil als diesen Titel? TMDB führt Hintergrundbilder nur je Serie; umfasst die Serie
 * mehr als den Titel (ein weiterer Titel zeigt auf sie, oder sie hat mindestens zwei reguläre Staffeln mit mehr Folgen als der Titel),
 * gehört das Bild nicht belegt zu ihm (JoJo 2012 trug das Bild von Steel Ball Run, 27.11.2026).
 */
export function serienbildFremd(t: Pick<Title, 'id' | 'episodes'>, zuordnung: SerienZuordnung, folgen: SerienFolgen, geteilt: Set<number>): boolean {
  const z = zuordnung[String(t.id)]
  if (!z?.tmdbId || z.kind !== 'tv') return false
  if (geteilt.has(z.tmdbId)) return true
  const f = folgen[String(t.id)]
  const regulaer = f?.tmdbId === z.tmdbId ? (f.folgen ?? []).filter((x) => x.s > 0) : []
  return new Set(regulaer.map((x) => x.s)).size >= 2 && (t.episodes ?? 0) > 0 && t.episodes! < regulaer.length
}

/**
 * Titel, die TMDB nur als Staffel einer Reihenserie führt: ohne eigene Kennung, aber mit Plakat — das kommt dann aus der Staffelwahl der Serie
 * eines anderen Reihenteils (`staffelPlakate` in `pipeline/fetch-tmdb-poster.ts`). Ein Hintergrundbild dieses Teils gibt es dort nicht:
 * `/tv/<Serie>/season/<n>/images` antwortet nur mit `posters` (geprüft 18.12.2026), und das Bild der Serie zeigt einen anderen Teil
 * (`serienbildFremd`). Für sie ist „nie gesucht“ beim Banner so falsch wie bei `bildOhneTmdbWerk`.
 */
export function nurStaffelDerReihe(
  titel: Pick<Title, 'id' | 'franchiseId'>[],
  zuordnung: SerienZuordnung,
  plakat: (id: number) => { p?: string } | null | undefined,
): Set<number> {
  const jeReihe = new Map<number, number[]>()
  for (const t of titel) {
    const reihe = t.franchiseId ?? t.id
    jeReihe.set(reihe, [...(jeReihe.get(reihe) ?? []), t.id])
  }
  const kennung = (id: number): SerienZuordnung[string] => zuordnung[String(id)]
  const aus = new Set<number>()
  for (const teile of jeReihe.values()) {
    if (!teile.some((id) => kennung(id)?.kind === 'tv' && kennung(id)?.tmdbId)) continue
    for (const id of teile) if (!kennung(id)?.tmdbId && plakat(id)?.p) aus.add(id)
  }
  return aus
}

/** Gründe in `data/tmdb-poster-grund.json`, bei denen TMDB ein Werk kennt oder Kandidaten nennt (Handarbeit oder Neuabruf): kein Beleg für „TMDB führt den Teil nicht“. */
const GRUND_MIT_WERK = new Set(['unsicher', 'mehrere Kandidaten', 'kein Plakat'])

/**
 * Titel ohne eigene TMDB-Kennung, für die der Namensabgleich fertig nichts fand: `miss` ohne `suchfehler` (ein gescheiterter Abruf trägt den Vermerk,
 * `lookup` in `lib/tmdb-titel-lookup.ts`) und die Plakatsuche ebenfalls leer (`null`, kein Grund „unsicher“ o. Ä.), dazu kein TMDB-Cover im Bau.
 * Ohne Kennung holt `holeBanner` nichts, ein Hintergrundbild dieses Teils gibt es bei TMDB also nicht: das AniList-Key-Visual steht zu Recht,
 * „nie gesucht“ wäre für sie falsch. Titel 336 (TMDB-Cover, Kennung verworfen) bleibt draußen.
 */
export function ohneTmdbTreffer(
  titel: Pick<Title, 'id' | 'coverImage'>[],
  zuordnung: SerienZuordnung,
  plakat: (id: number) => unknown,
  grund: Record<string, { grund?: string } | undefined>,
): Set<number> {
  const aus = new Set<number>()
  for (const t of titel) {
    const z = zuordnung[String(t.id)]
    if (!z || z.tmdbId || z.miss !== true || z.suchfehler) continue
    if (plakat(t.id) !== null || (t.coverImage ?? '').includes('image.tmdb.org')) continue
    if (GRUND_MIT_WERK.has(grund[String(t.id)]?.grund ?? '')) continue
    aus.add(t.id)
  }
  return aus
}
