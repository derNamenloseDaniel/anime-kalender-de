/**
 * Woran die Quell-Dateien einen Titel erkennen, wenn sie seine Kennung nicht führen (22.12.2026, `tools/sammel-zurueckhalten.mjs`): seine Adressen, je mit der
 * Zahl der anderen Titel, die sie teilen (`crunchyroll-offene.json`, Meldungen), und seine Namen (die Teile eines Sammelartikels).
 */

const urlsDesTitels = (t) => [...(t.streams ?? []), ...(t.watchLinks ?? [])].map((w) => w.url)
const urlsDesTermins = (r) => [r.platformUrl, ...(r.sources ?? [])]

export function kennzeichenDesTitels(id, titles, releases) {
  const jeUrl = new Map()
  const merke = (titleId, urls) => {
    for (const u of urls) if (u) jeUrl.set(u, (jeUrl.get(u) ?? new Set()).add(titleId))
  }
  const namen = new Set()
  for (const t of titles) {
    merke(t.id, urlsDesTitels(t))
    if (t.id === id) for (const n of [t.titleDe, t.titleEn, t.titleRomaji]) if (n) namen.add(n)
  }
  for (const r of releases) merke(r.titleId, urlsDesTermins(r))
  return { adressen: Object.fromEntries([...jeUrl].filter(([, ids]) => ids.has(id)).map(([u, ids]) => [u, ids.size - 1])), namen: [...namen] }
}
