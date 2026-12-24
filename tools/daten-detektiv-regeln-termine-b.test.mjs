/**
 * Test für tools/daten-detektiv/regeln-termine.ts, Regeln DD-10 (`laeuftOhneLebenszeichen`), DD-14 (`deutschVorJapan`),
 * DD-21 (`eventIdsEindeutig`) und DD-23 (`termineWiderlegter`): Fixture-Bestand, kein Datensatz-Zugriff, heute fest.
 * Heute 2026-12-04 → Grenze von DD-10 = 2026-10-05 (60 Tage davor); Soll-Werte stehen als Literale da.
 */
import assert from 'node:assert/strict'
import { laeuftOhneLebenszeichen, deutschVorJapan, eventIdsEindeutig, termineWiderlegter } from './daten-detektiv/regeln-termine.ts'

const HEUTE = '2026-12-04'
const schluessel = (r) => r.treffer.map((t) => t.schluessel).sort()

/* ---------- DD-10 ---------- */
const lauf = (slug, schedule = {}, extra = {}) => ({
  slug,
  name: `Name ${slug}`,
  platform: 'crunchyroll',
  releaseType: 'weekly',
  titleId: 1,
  year: 2026,
  schedule: { firstEpisodeDate: '2026-08-01', lastEpisodeDate: '2027-01-01', ...schedule },
  ...extra,
})
const dd10 = (releases) => laeuftOhneLebenszeichen({ heute: HEUTE, releases, events: [], titles: [] })

const grenzen = dd10([
  lauf('b59', { observed: { 1: '2026-10-06' } }),
  lauf('b60', { observed: { 1: '2026-10-05' } }),
  lauf('b61', { observed: { 1: '2026-10-04' } }),
  lauf('b90', { observed: { 1: '2026-09-04' } }),
])
assert.equal(grenzen.id, 'DD-10')
assert.deepEqual(schluessel(grenzen), ['b61', 'b90'], '59 und 60 Tage alt: kein Treffer; 61 und 90 Tage: Treffer')
assert.equal(grenzen.geprueft, 4, 'Nenner = alle wöchentlichen Releases mit Status läuft')
assert.match(grenzen.treffer.find((t) => t.schluessel === 'b61').text, /^Name b61 \(crunchyroll\): Status „läuft", letzte Beobachtung 2026-10-04, Start 2026-08-01, \? Folgen$/)
assert.equal(grenzen.treffer[0].ort, '/r/b61/')

const reihenfolge = dd10([
  lauf('schluesselUngeordnet', { observed: { 1: '2026-10-20', 2: '2026-09-01' } }),
  lauf('zweiAlt', { observed: { 1: '2026-09-01', 2: '2026-09-10' } }),
  lauf('leererWert', { observed: { 1: '2026-10-20', 2: '' } }),
])
assert.deepEqual(schluessel(reihenfolge), ['zweiAlt'], 'zählt die jüngste Beobachtung, nicht die zuletzt eingetragene; leerer Wert zählt nicht')
assert.match(reihenfolge.treffer[0].text, /letzte Beobachtung 2026-09-10/)

const ersatz = dd10([
  lauf('tvNeu', { firstEpisodeDate: '2026-01-01' }, { tvLetzteSichtung: '2026-12-01' }),
  lauf('tvAlt', { firstEpisodeDate: '2026-01-01' }, { tvLetzteSichtung: '2026-10-04' }),
  lauf('tvGrenze', { firstEpisodeDate: '2026-01-01' }, { tvLetzteSichtung: '2026-10-05' }),
  lauf('belegtNeu', { belegtBis: { am: '2026-11-30' } }),
  lauf('belegtAlt', { belegtBis: { am: '2026-10-04' } }),
  lauf('obsVorTv', { observed: { 1: '2026-09-01' } }, { tvLetzteSichtung: '2026-12-01' }),
  lauf('leerMitTv', { observed: { 1: '' } }, { tvLetzteSichtung: '2026-12-01' }),
  lauf('tvUndBelegt', { belegtBis: { am: '2026-10-04' } }, { tvLetzteSichtung: '2026-12-01' }),
])
assert.deepEqual(schluessel(ersatz), ['belegtAlt', 'obsVorTv', 'tvAlt'], 'ohne Beobachtung zählt die TV-Sichtung, dann belegtBis; Beobachtung hat Vorrang')
assert.match(ersatz.treffer.find((t) => t.schluessel === 'tvAlt').text, /letzte Beobachtung 2026-10-04/)
assert.match(ersatz.treffer.find((t) => t.schluessel === 'belegtAlt').text, /letzte Beobachtung 2026-10-04/)

const nie = dd10([
  lauf('startGrenze', { firstEpisodeDate: '2026-10-05', episodeCount: 12 }),
  lauf('startFrisch', { firstEpisodeDate: '2026-11-20' }),
  lauf('startAlt', { firstEpisodeDate: '2026-10-04', episodeCount: 12, estimated: true }),
  lauf('startAlt2', { firstEpisodeDate: '2026-07-01' }),
  lauf('startNeuObsAlt', { firstEpisodeDate: '2026-11-20', observed: { 1: '2026-09-01' } }),
])
assert.deepEqual(schluessel(nie), ['startAlt', 'startAlt2', 'startNeuObsAlt'], 'ohne jede Beobachtung zählt der Start: 60 Tage ok, 61 Tage Treffer; mit alter Beobachtung rettet ein junger Start nicht')
assert.match(nie.treffer.find((t) => t.schluessel === 'startAlt').text, /letzte Beobachtung nie, Start 2026-10-04, 12 Folgen, geschätzt$/)
assert.match(nie.treffer.find((t) => t.schluessel === 'startAlt2').text, /letzte Beobachtung nie, Start 2026-07-01, \? Folgen$/)

const ausgenommen = dd10([
  lauf('film', { observed: { 1: '2026-01-01' } }, { releaseType: 'movie' }),
  lauf('disc', { observed: { 1: '2026-01-01' } }, { releaseType: 'disc' }),
  lauf('abgeschlossen', { observed: { 1: '2026-01-01' }, lastEpisodeDate: '2026-11-01' }),
  lauf('tba', { observed: { 1: '2026-01-01' }, firstEpisodeDate: '2027-02-01', lastEpisodeDate: '2027-05-01' }),
  lauf('widerlegt', { observed: { 1: '2026-01-01' } }, { widerlegt: { am: '2026-11-01' } }),
  lauf('echt', { observed: { 1: '2026-01-01' } }),
  lauf('echt2', { observed: { 1: '2026-02-01' } }),
])
assert.deepEqual(schluessel(ausgenommen), ['echt', 'echt2'], 'Film, Disc, abgeschlossen, angekündigt, widerlegt: nie Treffer')
assert.equal(ausgenommen.geprueft, 2, 'nur laufende wöchentliche Releases werden gezählt')

/* ---------- DD-14 ---------- */
const titel = (id, extra = {}) => ({ id, titleDe: `Titel ${id}`, jpYear: 2020, episodes: 12, ...extra })
const rel = (slug, titleId, year) => ({ slug, name: `Name ${slug}`, titleId, year, releaseType: 'weekly', schedule: { firstEpisodeDate: `${year}-05-05` } })
const dd14 = (titles, releases) => deutschVorJapan({ heute: HEUTE, titles, releases, events: [] })

const jahre = dd14(
  [titel(1), titel(2, { jpYear: 2015 })],
  [rel('gleich', 1, 2020), rel('davor', 1, 2019), rel('danach', 1, 2021), rel('weitDavor', 2, 2010), rel('weitDanach', 2, 2022)],
)
assert.equal(jahre.id, 'DD-14')
assert.deepEqual(schluessel(jahre), ['davor', 'weitDavor'], 'ein Jahr davor trifft, gleiches Jahr und danach nicht')
assert.equal(jahre.geprueft, 5)
assert.equal(jahre.treffer.find((t) => t.schluessel === 'davor').text, 'Name davor: deutsch 2019-05-05, Japan erst 2020 (Titel 1 (2020, 12 Fg.))')
assert.equal(jahre.treffer[0].ort, '/r/davor/')

const ausnahmen = dd14(
  [titel(1, { westlich: true }), titel(2, { jpYear: undefined }), titel(3), titel(-4), titel(5, { westlich: true }), titel(6, { jpYear: 0 })],
  [rel('westlich', 1, 2010), rel('ohneJahr', 2, 2010), rel('fremdTitel', 99, 2010), rel('negativ', -4, 2010), rel('westlich2', 5, 2010), rel('jahrNull', 6, 2010), rel('echt', 3, 2010), rel('echt2', 3, 2019)],
)
assert.deepEqual(schluessel(ausnahmen), ['echt', 'echt2'], 'westliche Titel, fehlendes Japanjahr, unbekannter Titel und negative Kennung werden nicht geprüft')
assert.equal(ausnahmen.geprueft, 2, 'Nenner zählt nur geprüfte Releases')

const dezember = { ...rel('dezember', 1, 2019), schedule: { firstEpisodeDate: '2019-12-23' } }
assert.deepEqual(schluessel(dd14([titel(1)], [dezember])), [], 'Dezember vor dem Saisonjahr (Wintersaison) ist kein Fund')

/* ---------- DD-21 ---------- */
const ev = (id, slug = 'x') => ({ id, releaseSlug: slug, episode: 1, date: '2026-12-05' })
const dd21 = (events) => eventIdsEindeutig({ heute: HEUTE, releases: [], titles: [], events })

const doppelt = dd21([ev('a'), ev('b'), ev('a'), ev('c'), ev('d'), ev('d'), ev('d'), ev('e')])
assert.equal(doppelt.id, 'DD-21')
assert.deepEqual(doppelt.treffer.map((t) => [t.schluessel, t.text]), [['a', 'a 2×'], ['d', 'd 3×']], 'doppelte und dreifache Kennung; Einzelne nicht')
assert.equal(doppelt.geprueft, 8, 'Nenner = Zahl der Ereignisse')
assert.deepEqual(dd21([ev('a'), ev('b'), ev('c')]).treffer, [], 'lauter verschiedene Kennungen: kein Treffer')
assert.deepEqual(dd21([ev('a', 'x'), ev('a', 'y')]).treffer.map((t) => t.schluessel), ['a'], 'gleiche Kennung bei verschiedenen Releases zählt')
assert.deepEqual(dd21([ev('a'), ev('A')]).treffer, [], 'Groß- und Kleinschreibung unterscheidet')

/* ---------- DD-23 ---------- */
const wrel = (slug, widerlegt) => ({ slug, name: `Name ${slug}`, titleId: 1, year: 2026, releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-12-10' }, ...(widerlegt ? { widerlegt: { am: widerlegt } } : {}) })
const wev = (slug, nr) => ({ id: `${slug}-${nr}`, releaseSlug: slug, episode: nr, date: '2026-12-10' })
const dd23 = (releases, events) => termineWiderlegter({ heute: HEUTE, releases, titles: [], events })

const widerlegt = dd23(
  [wrel('wMit', '2026-11-01'), wrel('wMit2', '2026-11-15'), wrel('wOhne', '2026-11-02'), wrel('gueltig'), wrel('gueltig2')],
  [wev('wMit', 1), wev('wMit', 2), wev('wMit2', 1), wev('gueltig', 1), wev('gueltig2', 1), wev('fremd', 1)],
)
assert.equal(widerlegt.id, 'DD-23')
assert.deepEqual(schluessel(widerlegt), ['wMit', 'wMit2'], 'widerlegt mit Terminen trifft; widerlegt ohne Termine und gültig mit Terminen nicht')
assert.equal(widerlegt.treffer.find((t) => t.schluessel === 'wMit').text, 'Name wMit: widerlegt am 2026-11-01, trotzdem 2 Termine')
assert.equal(widerlegt.treffer.find((t) => t.schluessel === 'wMit2').text, 'Name wMit2: widerlegt am 2026-11-15, trotzdem 1 Termine')
assert.equal(widerlegt.treffer[0].ort, '/r/wMit/')
assert.equal(widerlegt.geprueft, 5, 'Nenner = alle Releases')
assert.deepEqual(dd23([wrel('a'), wrel('b')], [wev('a', 1), wev('b', 1)]).treffer, [], 'ohne widerlegte Releases kein Treffer')

console.log('daten-detektiv-regeln-termine-b.test: ok')
