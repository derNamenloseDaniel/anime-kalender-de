/**
 * Reine Rechnung der Datenbilanz (tools/pr-datenbilanz.mjs, Job PR-Datenbau): was ändert ein PR am gebauten Datensatz, je Titel-Kennung?
 * Anlass (13.11.2026, Prüfer-Mängel, Vorschlag 2): Prüfer rechneten die Wirkung eines Daten-PR nach und fanden einen Rest, den der PR-Text
 * nicht nannte (PR 5388: 60 Titel verloren den Händler-Weg); die Kette bestätigte nur, rechnete aber nicht. Hier wird gemessen
 * (Basis gegen PR, vier Arten) und jede Änderung gegen den PR-Text und die geänderten Handdateien gehalten; was keiner nennt, ist der Rest.
 *
 * Arten je Titel: `termin` (Termine, Veröffentlichungsdaten), `weg` (Streams und Händler-Links), `sprache` (Synchro, Dub-Angaben),
 * `titel` (Titel neu im Datensatz oder weg). Richtung je Art: `+` nur dazugekommen, `-` nur weggefallen, `~` beides.
 */

/** Was die Messung liest: Dateiname unter public/data → Schlüssel in `momentaufnahme`. */
export const MESS_DATEIEN = { titles: 'titles.json', events: 'events.json', releases: 'releases.json' }
export const ARTEN = ['termin', 'weg', 'sprache', 'titel']

const json = (x) => JSON.stringify(x ?? null)

/** Mengen eines Titels (Streams/Links als Weg, Dub-Angaben als Sprache, Termine); Schlüssel je Eintrag fest, damit Mengen vergleichbar sind. */
function titelMengen(t) {
  const streams = t.streams ?? []
  const weg = new Set([
    ...streams.map((s) => `stream|${s.platform}|${s.url ?? ''}`),
    ...(t.watchLinks ?? []).map((l) => `link|${l.name}|${l.url ?? ''}|${l.kind ?? ''}`),
  ])
  // Sprache je Plattform: ein weggefallener Stream ist ein Weg-Verlust, kein Sprachwechsel (sonst zählte er doppelt).
  const sprache = new Map(streams.map((s) => [`stream|${s.platform}`, `${json(s.dub)}|${json(s.dubRanges)}`]))
  // Links tragen die Dub-Angabe ihres Anbieters (dubRanges, dubAbgeleitet); gleiche Regel: nur Links, die auf beiden Seiten stehen.
  for (const l of t.watchLinks ?? []) sprache.set(`link|${l.name}|${l.url ?? ''}`, `${json(l.dubRanges)}|${json(l.dubAbgeleitet)}`)
  sprache.set('dubConfidence', json(t.dubConfidence))
  sprache.set('hasVoices', json(t.hasVoices))
  sprache.set('synchro', json(t.deErstausgabe?.synchro))
  const termin = new Set(
    ['angebotSeit', 'ankuendigung', 'jpEnd', 'synchroAnkuendigung'].map((f) => `${f}|${json(t[f])}`).concat(
      `deErstausgabe|${json(t.deErstausgabe?.von)}|${json(t.deErstausgabe?.bis)}`,
    ),
  )
  return { weg, sprache, termin }
}

/** Eine Momentaufnahme: Kennung → { slug, namen, weg, sprache, termin }; `events` und `releases` ergänzen die Termine je `titleId`. */
export function momentaufnahme({ titles = [], events = [], releases = [] }) {
  const karte = new Map()
  for (const t of titles) {
    const m = titelMengen(t)
    karte.set(t.id, { slug: t.slug, namen: [t.titleRomaji, t.titleEn, t.titleDe].filter(Boolean), ...m })
  }
  const termin = (id) => {
    if (!karte.has(id)) karte.set(id, { slug: undefined, namen: [], weg: new Set(), sprache: new Map(), termin: new Set() })
    return karte.get(id).termin
  }
  for (const e of events) termin(e.titleId).add(`event|${e.id ?? `${e.releaseSlug}@${e.date}`}`)
  for (const r of releases) termin(r.titleId).add(`release|${r.slug}|${r.releaseType ?? ''}|${r.schedule?.firstEpisodeDate ?? ''}`)
  return karte
}

/** Richtung aus Zahl neuer und weggefallener Einträge; null, wenn nichts anders ist. */
export function richtung(plus, minus) {
  if (plus && minus) return '~'
  if (plus) return '+'
  return minus ? '-' : null
}

/** Unterschied zweier Mengen als Eintrag { richtung, plus, minus } oder null. */
function mengenUnterschied(a, b) {
  const plus = [...b].filter((x) => !a.has(x)).length
  const minus = [...a].filter((x) => !b.has(x)).length
  const r = richtung(plus, minus)
  return r ? { richtung: r, plus, minus } : null
}

/** Sprach-Unterschied: nur Plattformen und Felder, die auf beiden Seiten stehen; geändert zählt als `~`. */
function spracheUnterschied(a, b) {
  const geaendert = [...a].filter(([k, v]) => b.has(k) && b.get(k) !== v).length
  return geaendert ? { richtung: '~', plus: geaendert, minus: geaendert } : null
}

/** Änderungen je Kennung: Liste { id, slug, namen, arten: { art: { richtung, plus, minus } } }, nach Kennung sortiert; unveränderte fehlen. */
export function messeBilanz(basis, pr) {
  const ausgabe = []
  for (const id of new Set([...basis.keys(), ...pr.keys()])) {
    const a = basis.get(id)
    const b = pr.get(id)
    const arten = {}
    const titelNeu = !a?.slug !== !b?.slug
    if (titelNeu) arten.titel = { richtung: b?.slug ? '+' : '-', plus: b?.slug ? 1 : 0, minus: b?.slug ? 0 : 1 }
    if (a?.slug && b?.slug) {
      const weg = mengenUnterschied(a.weg, b.weg)
      const sprache = spracheUnterschied(a.sprache, b.sprache)
      if (weg) arten.weg = weg
      if (sprache) arten.sprache = sprache
    }
    const termin = mengenUnterschied(a?.termin ?? new Set(), b?.termin ?? new Set())
    if (termin && !titelNeu) arten.termin = termin
    if (Object.keys(arten).length) ausgabe.push({ id, slug: (b ?? a).slug, namen: (b ?? a).namen, arten })
  }
  return ausgabe.sort((x, y) => x.id - y.id)
}
