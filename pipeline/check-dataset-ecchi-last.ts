/**
 * Soll-Werte (als Literale) für den Aufbau des Datensatzes mit ausgeblendetem Ecchi (`baueDataset` über `loadDataset`) und für das
 * Nachladen der vollen Titelliste (`loadAllTitles`): Welche Titel, Releases und Termine sichtbar bleiben, was die Indizes tragen.
 * Hält fest, dass die Hauptthread-Last (Merker je Kennung, ein Durchlauf statt drei) das Ergebnis nicht ändert (N-636).
 * Die Daten kommen über eine Attrappe von `fetch` (Schlüssel = Dateiname) durch die echten Ladefunktionen.
 */
export {}

const g = globalThis as Record<string, unknown>
const speicher = new Map<string, string>()
g.localStorage = {
  getItem: (k: string) => speicher.get(k) ?? null,
  setItem: (k: string, v: string) => void speicher.set(k, v),
  removeItem: (k: string) => void speicher.delete(k),
}
g.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent: () => true }

const titel = (id: number, genres: string[] | undefined, extra: object = {}) =>
  ({ id, slug: `t-${id}`, titleRomaji: `T${id}`, titleEn: `T${id}`, ...(genres ? { genres } : {}), keywords: [], streams: [], ...extra })
const KERN = [titel(1, ['Comedy']), titel(2, ['Ecchi', 'Comedy']), titel(3, undefined), titel(4, ['Fantasy', 'Ecchi'])]
const rel = (slug: string, titleId: number, extra: object = {}) => ({ slug, titleId, name: slug, ...extra })
const ev = (id: string, titleId: number, date: string, extra: object = {}) => ({ id, releaseSlug: id, titleId, date, ...extra })
const dateien: Record<string, unknown> = {
  'titles-core.json': KERN,
  'releases.json': [rel('r-a', 1), rel('r-b', 2), rel('r-c', 99), rel('r-d', 3), rel('r-e', 4), rel('r-omu1', 1, { sprache: 'omu' }), rel('r-omu2', 2, { sprache: 'omu' }), rel('r-omu3', 1, { sprache: 'omu' })],
  'events.json': [ev('e1', 1, '2999-01-01'), ev('e2', 2, '2999-01-01'), ev('e3', 99, '2999-01-02'), ev('e4', 3, '2999-01-02'), ev('e5', 4, '2999-01-03'), ev('e6', 2, '2999-01-03', { sprache: 'omu' }), ev('e7', 1, '2999-01-01', { sprache: 'omu' })],
  'meta.json': { genres: ['Comedy', 'Ecchi', 'Fantasy'] },
  'titles.json': [titel(1, ['Comedy'], { synopsis: 'voll-1' }), titel(2, ['Ecchi'], { synopsis: 'voll-2' }), titel(3, ['Drama'], { synopsis: 'voll-3' }), titel(5, ['Ecchi']), titel(6, ['Drama']), titel(7, undefined)],
}
g.fetch = async (url: string) => {
  const datei = String(url).split('?')[0].split('/').pop() ?? ''
  const inhalt = dateien[datei]
  return { ok: inhalt !== undefined, status: inhalt === undefined ? 404 : 200, json: async () => inhalt }
}

const { ecchiSetzen, vergissVersteckte, versteckteEcchi } = await import('../web/src/lib/ecchi.ts')
const { loadDataset, loadAllTitles } = await import('../web/src/lib/data.ts')

let fehler = 0
const pruefe = (name: string, ist: unknown, soll: unknown): void => {
  const a = JSON.stringify(ist)
  const b = JSON.stringify(soll)
  if (a === b) console.log(`  ✓ ${name}`)
  else {
    fehler++
    console.log(`  ✖ ${name}\n      ist:  ${a}\n      soll: ${b}`)
  }
}
const ids = (liste: { id: number }[]): number[] => liste.map((t) => t.id)
const schluessel = <V>(m: Map<string | number, V>): (string | number)[] => [...m.keys()]

/* Ecchi ausgeblendet (Vorgabe). */
const d = await loadDataset()
pruefe('Titel ohne Ecchi, Reihenfolge der Datei', ids(d.titles), [1, 3])
pruefe('titleById kennt alle vier Titel', schluessel(d.titleById), [1, 2, 3, 4])
pruefe('Releases: Ecchi und nur Untertitel fallen weg, unbekannter Titel bleibt', d.releases.map((r) => r.slug), ['r-a', 'r-c', 'r-d'])
pruefe('releaseBySlug trägt alle deutschen Releases (auch die des Ecchi-Titels)', schluessel(d.releaseBySlug), ['r-a', 'r-b', 'r-c', 'r-d', 'r-e'])
pruefe('Termine: Ecchi und nur Untertitel fallen weg', d.events.map((e) => e.id), ['e1', 'e3', 'e4'])
pruefe('eventsByDate nur mit sichtbaren Terminen', [...d.eventsByDate].map(([k, v]) => [k, v.map((e) => e.id)]), [['2999-01-01', ['e1']], ['2999-01-02', ['e3', 'e4']]])
pruefe('releasesByTitle trägt auch den Ecchi-Titel', [...d.releasesByTitle].map(([k, v]) => [k, v.map((r) => r.slug)]), [[1, ['r-a']], [2, ['r-b']], [99, ['r-c']], [3, ['r-d']], [4, ['r-e']]])
pruefe('nurUntertitelByTitle', [...d.nurUntertitelByTitle].map(([k, v]) => [k, v.map((r) => r.slug)]), [[1, ['r-omu1', 'r-omu3']], [2, ['r-omu2']]])
pruefe('Genre-Liste ohne Ecchi', d.meta.genres, ['Comedy', 'Fantasy'])
pruefe('Versteckte Titel für den Suchhinweis', versteckteEcchi().map((t) => t.id), [2, 4])

/* Volle Titelliste: der Kern geht vor, Ecchi bleibt weg, neue Titel kommen dazu. */
const alle = await loadAllTitles(d)
pruefe('Volle Liste: Kern-Titel zuerst bestimmend, Ecchi weg', ids(alle), [1, 3, 6, 7])
pruefe('Kern-Titel behalten ihre Kernfelder, ergänzen die vollen', [alle[0].genres, (alle[0] as { synopsis?: string }).synopsis], [['Comedy'], 'voll-1'])
pruefe('Titel 3: Kern ohne Genre-Feld, die volle Datei ergänzt es', alle[1].genres, ['Drama'])
pruefe('titleById nach dem Nachladen', schluessel(d.titleById), [1, 2, 3, 4, 5, 6, 7])
pruefe('Ecchi-Titel 2 bleibt im Index, mit Kern-Genre', d.titleById.get(2)?.genres, ['Ecchi', 'Comedy'])
pruefe('Versteckte nach dem Nachladen (Titel 5 neu)', versteckteEcchi().map((t) => t.id).sort((a, b) => a - b), [2, 4, 5])

/* Schalter an: alles sichtbar, Genre-Liste vollständig. */
vergissVersteckte()
ecchiSetzen(true)
const an = await loadDataset()
pruefe('Schalter an: alle Titel', ids(an.titles), [1, 2, 3, 4])
pruefe('Schalter an: alle deutschen Releases', an.releases.map((r) => r.slug), ['r-a', 'r-b', 'r-c', 'r-d', 'r-e'])
pruefe('Schalter an: alle deutschen Termine', an.events.map((e) => e.id), ['e1', 'e2', 'e3', 'e4', 'e5'])
pruefe('Schalter an: Genre-Liste vollständig', an.meta.genres, ['Comedy', 'Ecchi', 'Fantasy'])
pruefe('Schalter an: nichts versteckt', versteckteEcchi().length, 0)

if (fehler) {
  console.error(`${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('Datensatz mit Ecchi: Titel, Releases, Termine, Indizes und Nachladen — alle Zusicherungen erfüllt')
