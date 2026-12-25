/**
 * Woran die Quell-Dateien einen Titel erkennen, wenn sie seine Kennung nicht führen (22.12.2026, `tools/sammel-zurueckhalten.mjs`): seine Adressen, je mit der
 * Zahl der anderen Titel, die sie teilen (`crunchyroll-offene.json`, Meldungen), seine Namen (die Teile eines Sammelartikels) und seine aniSearch-Seite samt allen
 * Titeln, die sie tragen: Die Dub-Listen führen Seite und AniList-Titel getrennt (25.12.2026, PR 8107: Zeile 10021731, Seite 21731, AniList-Titel 213131).
 */

/** Kennung einer Zeile, die es nur bei aniSearch gibt: dieser Wert plus die Seite (`pipeline/bau/anisearch-titel.ts`). */
const ANISEARCH_ID_BASIS = 10_000_000
const seiteVon = (t) => (t.id >= ANISEARCH_ID_BASIS ? t.id - ANISEARCH_ID_BASIS : t.anisearchId)

const urlsDesTitels = (t) => [...(t.streams ?? []), ...(t.watchLinks ?? [])].map((w) => w.url)
const urlsDesTermins = (r) => [r.platformUrl, ...(r.sources ?? [])]

export function kennzeichenDesTitels(id, titles, releases) {
  const jeUrl = new Map()
  const merke = (titleId, urls) => {
    for (const u of urls) if (u) jeUrl.set(u, (jeUrl.get(u) ?? new Set()).add(titleId))
  }
  const namen = new Set()
  const jeSeite = new Map()
  let seite
  for (const t of titles) {
    merke(t.id, urlsDesTitels(t))
    const s = seiteVon(t)
    if (s) jeSeite.set(s, (jeSeite.get(s) ?? new Set()).add(t.id))
    if (t.id === id) seite = s
    if (t.id === id) for (const n of [t.titleDe, t.titleEn, t.titleRomaji]) if (n) namen.add(n)
  }
  for (const r of releases) merke(r.titleId, urlsDesTermins(r))
  return { adressen: Object.fromEntries([...jeUrl].filter(([, ids]) => ids.has(id)).map(([u, ids]) => [u, ids.size - 1])), namen: [...namen], ...(seite ? { seite: { id: seite, titel: [...jeSeite.get(seite)] } } : {}) }
}
