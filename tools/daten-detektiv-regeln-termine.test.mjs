/** Test für tools/daten-detektiv/regeln-termine.ts, Regeln DD-01 (`datumMonoton`), DD-04 (`vergangenOhneBeobachtung`), DD-09 (`wochentaktAbweichung`), DD-20 (`ankuendigungOhneFrischeQuelle`): Fixture-Bestand, kein Datensatz-Zugriff. */
import assert from 'node:assert/strict'
import { datumMonoton, vergangenOhneBeobachtung, wochentaktAbweichung, ankuendigungOhneFrischeQuelle } from './daten-detektiv/regeln-termine.ts'

const ev = (slug, episode, date) => ({ releaseSlug: slug, episode, date })
const release = (slug, extra = {}) => ({ slug, name: `Name ${slug}`, releaseType: 'weekly', schedule: {}, ...extra })

const bestand = {
  heute: '2026-11-26',
  releases: [release('ok'), release('falsch'), release('disc', { releaseType: 'disc' }), release('tv', { tvLetzteSichtung: '2026-11-01' })],
  events: [
    ev('ok', 1, '2026-10-01'), ev('ok', 2, '2026-10-08'),
    ev('falsch', 1, '2026-10-01'), ev('falsch', 2, '2026-10-15'), ev('falsch', 3, '2026-10-08'),
    ev('disc', 1, '2026-10-10'), ev('disc', 2, '2026-10-01'),
    ev('tv', 5, '2026-10-10'), ev('tv', 78, '2026-10-01'),
  ],
}
const r = datumMonoton(bestand)
assert.equal(r.id, 'DD-01')
assert.deepEqual(r.treffer.map((t) => t.schluessel), ['falsch'], 'nur die Serie mit Folge 3 vor Folge 2; Disc und TV-Sichtung ausgenommen')
assert.match(r.treffer[0].text, /Name falsch: Folge 2 am 2026-10-15 \(gerechnet\), Folge 3 am 2026-10-08/)
assert.equal(r.treffer[0].ort, '/r/falsch/')
assert.equal(r.geprueft, 4, 'Nenner = Zahl der Releases mit Ereignissen')

const beobachtet = datumMonoton({ ...bestand, releases: [release('falsch', { schedule: { observed: { 2: '2026-10-15' } } })], events: bestand.events.filter((e) => e.releaseSlug === 'falsch') })
assert.match(beobachtet.treffer[0].text, /\(beobachtet\)/, 'beobachtete Folge wird so benannt')

const gleich = datumMonoton({ ...bestand, releases: [release('x')], events: [ev('x', 1, '2026-10-05'), ev('x', 1, '2026-10-01'), ev('x', 2, '2026-10-06')] })
assert.deepEqual(gleich.treffer, [], 'dieselbe Folge an zwei Tagen ist kein Widerspruch')
const schluessel = (r) => r.treffer.map((t) => t.schluessel)

/* ---- DD-04: verstrichener fortgeschriebener Termin, Folge nie gesehen, obwohl eine spätere Folge gesehen wurde — aber nur Folgen NACH der ersten gesehenen (N-579: davor begann die Sichtreihe erst, kein „nie erschienen“). heute = 2026-11-26. ---- */
const geschaetzt = (slug, episode, date, extra = {}) => ({ releaseSlug: slug, episode, date, estimated: true, ...extra })
const mitBeob = (slug, observed, extra = {}) => release(slug, { schedule: { observed }, ...extra })
const dd04 = {
  heute: '2026-11-26',
  releases: [
    mitBeob('a-luecke', { 1: '2026-10-27', 4: '2026-11-10' }),
    mitBeob('b-luecke', { 2: '2026-10-27', 5: '2026-11-12' }),
    mitBeob('c-gleichtag', { 1: '2026-10-27', 3: '2026-11-10' }),
    mitBeob('d-vortag', { 1: '2026-10-27', 3: '2026-11-10' }),
    mitBeob('e-heute', { 1: '2026-10-27', 3: '2026-12-01' }),
    mitBeob('f-gestern', { 1: '2026-10-27', 3: '2026-12-01' }),
    mitBeob('g-verpasst', { 1: '2026-10-27', 3: '2026-11-10' }),
    mitBeob('h-gesehen', { 1: '2026-10-27', 2: '2026-11-03', 3: '2026-11-10' }),
    mitBeob('i-gerechnet-nicht', { 1: '2026-10-27', 3: '2026-11-10' }),
    mitBeob('j-film', { 1: '2026-10-27', 3: '2026-11-10' }, { releaseType: 'movie' }),
    release('k-ohne-beobachtung'),
    mitBeob('l-leer', {}),
    mitBeob('m-zwei-beob', { 2: '2026-10-27', 10: '2026-11-10' }),
    mitBeob('n-vor-erster-sichtung', { 3: '2026-10-18' }),
    mitBeob('o-vor-erster-sichtung-lang', { 6: '2026-11-10', 7: '2026-11-17' }),
  ],
  events: [
    geschaetzt('a-luecke', 2, '2026-11-03'), geschaetzt('a-luecke', 3, '2026-11-05'),
    geschaetzt('b-luecke', 4, '2026-11-05'),
    geschaetzt('c-gleichtag', 2, '2026-11-10'),
    geschaetzt('d-vortag', 2, '2026-11-09'),
    geschaetzt('e-heute', 2, '2026-11-26'),
    geschaetzt('f-gestern', 2, '2026-11-25'),
    geschaetzt('g-verpasst', 2, '2026-11-03', { verpasst: true }),
    geschaetzt('h-gesehen', 2, '2026-11-03'),
    geschaetzt('i-gerechnet-nicht', 2, '2026-11-03', { estimated: false }),
    geschaetzt('j-film', 2, '2026-11-03'),
    geschaetzt('k-ohne-beobachtung', 1, '2026-10-27'),
    geschaetzt('l-leer', 1, '2026-10-27'),
    geschaetzt('m-zwei-beob', 5, '2026-11-03'),
    geschaetzt('n-vor-erster-sichtung', 1, '2026-10-04'), geschaetzt('n-vor-erster-sichtung', 2, '2026-10-11'),
    ...[1, 2, 3, 4, 5].map((n) => geschaetzt('o-vor-erster-sichtung-lang', n, `2026-10-${String(n * 2).padStart(2, '0')}`)),
    { releaseSlug: 'a-luecke', episode: null, date: '2026-10-20', estimated: true },
  ],
}
const r04 = vergangenOhneBeobachtung(dd04)
assert.equal(r04.id, 'DD-04')
assert.deepEqual(schluessel(r04), ['a-luecke', 'b-luecke', 'd-vortag', 'f-gestern', 'm-zwei-beob'], 'nur Lücken mitten in der Sichtreihe, strikt vor Beobachtung und vor heute; Gleichtag, heute, verpasst, gesehen, nicht geschätzt, Film, ohne Beobachtung und alles vor der ersten Sichtung ausgenommen')
assert.match(r04.treffer[0].text, /Name a-luecke: 2 vergangene Termine ohne Beobachtung \(Folge 2, 3\), obwohl Folge 4 am 2026-11-10 gesehen wurde/, 'Termin ohne Folgennummer zählt nicht mit')
assert.match(r04.treffer[1].text, /1 vergangene Termine ohne Beobachtung \(Folge 4\), obwohl Folge 5 am 2026-11-12/)
assert.equal(r04.treffer[0].ort, '/r/a-luecke/')
assert.match(r04.treffer[4].text, /\(Folge 5\), obwohl Folge 10 am 2026-11-10/, 'erste und höchste Folgennummer numerisch (2 < 10), jüngstes Datum nach Text')
assert.deepEqual(schluessel(vergangenOhneBeobachtung({ ...dd04, releases: dd04.releases.filter((r) => r.slug.includes('vor-erster')) })), [], 'Blue Box S2 (Folge 1–2 vor erster Sichtung Folge 3) und Thunder 3 (Folge 1–5 vor Folge 6): kein Treffer')
assert.equal(r04.geprueft, 12, 'Nenner = wöchentliche Releases mit mindestens einer Beobachtung (a bis i, m, n, o)')

/* ---- DD-09: Abstand aufeinanderfolgender beobachteter Folgen weder 0 noch 7 Tage ---- */
const takt = (slug, observed, schedule = {}, extra = {}) => release(slug, { schedule: { observed, ...schedule }, ...extra })
const dd09 = {
  heute: '2026-11-26',
  releases: [
    takt('a-sechs', { 1: '2026-10-01', 2: '2026-10-07' }),
    takt('b-acht', { 1: '2026-10-01', 2: '2026-10-09' }),
    takt('c-sieben', { 1: '2026-10-01', 2: '2026-10-08', 3: '2026-10-15' }),
    takt('d-null', { 1: '2026-10-01', 2: '2026-10-01' }),
    takt('e-vierzehn', { 1: '2026-10-01', 2: '2026-10-15' }),
    takt('f-vierzehn-skip', { 1: '2026-10-01', 2: '2026-10-15' }, { skipDates: ['2026-10-08'] }),
    takt('g-skip-leer', { 1: '2026-10-01', 2: '2026-10-15' }, { skipDates: [] }),
    takt('h-skip-sechs', { 1: '2026-10-01', 2: '2026-10-07' }, { skipDates: ['2026-10-08'] }),
    takt('i-luecke-nummer', { 1: '2026-10-01', 3: '2026-10-07' }),
    takt('j-tv', { 1: '2026-10-01', 2: '2026-10-07' }, {}, { platform: 'tv' }),
    takt('k-wochentage', { 1: '2026-10-01', 2: '2026-10-07' }, { wochentage: [3] }),
    takt('l-eine', { 1: '2026-10-01' }),
    takt('m-film', { 1: '2026-10-01', 2: '2026-10-07' }, {}, { releaseType: 'movie' }),
    takt('n-rueckwaerts', { 1: '2026-10-08', 2: '2026-10-01' }),
    takt('o-leere-folge', { 1: '2026-10-01', 2: '', 3: '2026-10-08' }),
    takt('p-viele', { 1: '2026-10-01', 2: '2026-10-07', 3: '2026-10-13', 4: '2026-10-19', 5: '2026-10-25', 6: '2026-10-31' }),
    takt('q-viele-fuenf', { 1: '2026-10-01', 2: '2026-10-07', 3: '2026-10-13', 4: '2026-10-19', 5: '2026-10-25' }),
  ],
  events: [],
}
const r09 = wochentaktAbweichung(dd09)
assert.equal(r09.id, 'DD-09')
assert.deepEqual(schluessel(r09), ['a-sechs', 'b-acht', 'e-vierzehn', 'g-skip-leer', 'h-skip-sechs', 'n-rueckwaerts', 'p-viele', 'q-viele-fuenf'], '6 und 8 Tage treffen, 0 und 7 nicht; 14 nur mit Sprungtagen frei; Nummernlücke, leere Folge, TV, Sendetage, Film, eine Beobachtung ausgenommen')
assert.equal(r09.treffer[0].text, 'Name a-sechs: 1→2: 6 Tage')
assert.equal(r09.treffer[1].text, 'Name b-acht: 1→2: 8 Tage')
assert.equal(r09.treffer[5].text, 'Name n-rueckwaerts: 1→2: -7 Tage')
assert.equal(r09.treffer[6].text, 'Name p-viele: 1→2: 6 Tage, 2→3: 6 Tage, 3→4: 6 Tage, 4→5: 6 Tage (+1)', 'mehr als vier Abweichungen: vier genannt, Rest gezählt')
assert.equal(r09.treffer[7].text, 'Name q-viele-fuenf: 1→2: 6 Tage, 2→3: 6 Tage, 3→4: 6 Tage, 4→5: 6 Tage', 'genau vier ohne Zusatz')
assert.equal(r09.treffer[0].ort, '/r/a-sechs/')
assert.equal(r09.geprueft, 13, 'Nenner = wöchentliche Releases ohne TV und Sendetage mit mindestens zwei beobachteten Folgen')

/* ---- DD-20: künftiger Termin, jüngste Quelle älter als 90 Tage (Grenze heute − 90 = 2026-08-28) ---- */
const kommend = (slug, quellen, extra = {}) => release(slug, { platform: 'netflix', schedule: { firstEpisodeDate: '2026-12-10' }, sources: quellen ?? [], quellen, ...extra })
const dd20 = {
  heute: '2026-11-26',
  releases: [
    kommend('a-91', [{ gesehenAm: '2026-08-27' }]),
    kommend('b-alt-zwei', [{ gesehenAm: '2026-07-01' }, { veroeffentlichtAm: '2026-08-01' }]),
    kommend('c-90', [{ gesehenAm: '2026-08-28' }]),
    kommend('d-89', [{ gesehenAm: '2026-08-29' }]),
    kommend('e-eine-frisch', [{ gesehenAm: '2026-05-01' }, { gesehenAm: '2026-11-20' }]),
    kommend('f-aktualisiert-alt', [{ aktualisiertAm: '2026-08-27', gesehenAm: '2026-11-01' }]),
    kommend('g-aktualisiert-frisch', [{ aktualisiertAm: '2026-11-01', gesehenAm: '2026-01-01' }]),
    kommend('h-aktuell-frisch', [{ stand: 'aktuell', aktualisiertAm: '2026-08-01', gesehenAm: '2026-11-01' }]),
    kommend('i-aktuell-alt', [{ stand: 'aktuell', aktualisiertAm: '2026-08-01', gesehenAm: '2026-08-27' }]),
    kommend('j-stand-anders', [{ stand: 'angekuendigt', aktualisiertAm: '2026-08-01', gesehenAm: '2026-11-01' }]),
    kommend('k-ohne-quellen', undefined),
    kommend('l-heute', [{ gesehenAm: '2026-01-01' }], { schedule: { firstEpisodeDate: '2026-11-26' } }),
    kommend('m-morgen', [{ gesehenAm: '2026-01-01' }], { schedule: { firstEpisodeDate: '2026-11-27' } }),
    kommend('n-widerlegt', [{ gesehenAm: '2026-01-01' }], { widerlegt: { am: '2026-11-01' } }),
    kommend('o-vergangen', [{ gesehenAm: '2026-01-01' }], { schedule: { firstEpisodeDate: '2026-10-01' } }),
    kommend('p-aktuell-grenze', [{ stand: 'aktuell', aktualisiertAm: '2026-08-01', gesehenAm: '2026-08-28' }]),
    kommend('q-aktuell-gemischt', [{ stand: 'aktuell', aktualisiertAm: '2026-08-01', gesehenAm: '2026-11-01' }, { gesehenAm: '2026-07-01' }]),
  ],
  events: [],
}
const r20 = ankuendigungOhneFrischeQuelle(dd20)
assert.equal(r20.id, 'DD-20')
assert.deepEqual(schluessel(r20), ['a-91', 'b-alt-zwei', 'f-aktualisiert-alt', 'i-aktuell-alt', 'j-stand-anders', 'k-ohne-quellen', 'm-morgen'], '91 Tage treffen, 90 und 89 nicht; aktualisiertAm schlägt gesehenAm; „aktuell“ rettet nur mit frischem gesehenAm; heute, widerlegt, vergangen ausgenommen')
assert.equal(r20.treffer[0].text, 'Name a-91 (netflix): Termin 2026-12-10, jüngste Quelle 2026-08-27 (1 Quelle(n))')
assert.match(r20.treffer[1].text, /jüngste Quelle 2026-08-01 \(2 Quelle\(n\)\)/, 'jüngste von zwei Quellen zählt')
assert.match(r20.treffer[5].text, /jüngste Quelle ohne Datum \(0 Quelle\(n\)\)/)
assert.equal(r20.treffer[0].ort, '/r/a-91/')
assert.equal(r20.geprueft, 14, 'Nenner = künftige, nicht widerlegte Releases')
console.log('daten-detektiv-regeln-termine.test: ok')
