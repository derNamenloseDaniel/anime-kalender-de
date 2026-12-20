/**
 * Meldungstext, Nenner und Zählung je DD-Regel (N-594): jede Fixture hat mindestens zwei Treffer und zwei Nicht-Treffer je Rolle,
 * die Erwartung steht als ganzes Objekt (Schlüssel, Text, Ort), damit jede Änderung am Text-Aufbau auffällt.
 * Lesende Regeln, die ihre Rechnung in `pipeline/lib/*` haben, prüfen dort ihre Tests; hier nur, was der Detektiv daraus macht.
 * Kein Datensatz-Zugriff, keine Uhr (heute steht fest).
 */
import assert from 'node:assert/strict'
import * as termine from './daten-detektiv/regeln-termine.ts'
import * as quellen from './daten-detektiv/regeln-quellen.ts'
import * as titel from './daten-detektiv/regeln-titel.ts'

const leer = {
  heute: '2026-12-18',
  titles: [],
  ohneSynchro: [],
  cartoons: [],
  releases: [],
  events: [],
  news: [],
  franchises: {},
  crDub: [],
  motnTonspur: [],
  justwatch: {},
  anisearchDubs: {},
  anisearchDubIds: {},
  anisearchCover: {},
  anisearchFolgen: {},
  tmdbPoster: {},
  anisearchBeschreibung: new Set(),
  synopsen: new Set(),
  handbelegteIds: new Set(),
  handKeine: new Set(),
  dubConfirmed: new Map(),
  urteile: new Map(),
  synchroVonHand: new Set(),
  linkCheck: {},
  linkGewertet: {},
  belegeSonder: [],
}
const t = (id, extra = {}) => ({ id, slug: `t${id}`, titleRomaji: `Titel ${id}`, jpYear: 2020, episodes: 12, streams: [], ...extra })
const name = (id) => `Titel ${id} (2020, 12 Fg.)`
const rel = (slug, titleId, extra = {}) => ({ slug, name: `Name ${slug}`, titleId, platform: 'primevideo', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-09-24' }, ...extra })

// ---- DD-01: Reihenfolge nach Folge, bei gleicher Folge nach Datum; Ereignisse ohne Folge zählen nicht ----
{
  const ev = (slug, episode, date) => ({ releaseSlug: slug, episode, date })
  const b = {
    ...leer,
    releases: [rel('a', 1), rel('c', 1), rel('d', 1), rel('gleichtag', 1), rel('ok', 1)],
    events: [
      ev('a', 3, '2026-10-08'), ev('a', null, '2026-12-01'), ev('a', 2, '2026-10-15'),
      ev('c', 2, '2026-10-03'), ev('c', 1, '2026-10-05'), ev('c', 1, '2026-10-01'),
      ev('d', 1, '2026-10-01'), ev('d', 1, '2026-10-05'), ev('d', 2, '2026-10-04'),
      ev('gleichtag', 1, '2026-10-05'), ev('gleichtag', 2, '2026-10-05'),
      ev('ok', 1, '2026-10-01'), ev('ok', 2, '2026-10-02'),
    ],
  }
  const r = termine.datumMonoton(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'a', text: 'Name a: Folge 2 am 2026-10-15 (gerechnet), Folge 3 am 2026-10-08', ort: '/r/a/' },
    { schluessel: 'c', text: 'Name c: Folge 1 am 2026-10-05 (gerechnet), Folge 2 am 2026-10-03', ort: '/r/c/' },
    { schluessel: 'd', text: 'Name d: Folge 1 am 2026-10-05 (gerechnet), Folge 2 am 2026-10-04', ort: '/r/d/' },
  ])
  assert.equal(r.geprueft, 5, 'Nenner = Releases mit Ereignissen')
}

// ---- DD-04: jüngste Beobachtung und höchste gesehene Folge nach Zahl, nicht nach Text ----
{
  const ev = (slug, episode, date, extra = {}) => ({ releaseSlug: slug, episode, date, estimated: true, ...extra })
  const b = {
    ...leer,
    releases: [
      rel('a', 1, { schedule: { observed: { 1: '2026-10-20', 2: '2026-10-27', 10: '2026-11-10' } } }),
      rel('b', 1, { schedule: { observed: { 1: '2026-10-20', 4: '2026-11-10' } } }),
      rel('ok', 1, { schedule: { observed: { 1: '2026-10-20', 2: '2026-10-27' } } }),
      rel('leer', 1),
      rel('leerwert', 1, { schedule: { observed: { 1: '', 3: '2026-11-10' } } }),
    ],
    events: [
      ev('a', 3, '2026-11-03'),
      ev('b', 2, '2026-11-03'), ev('b', 3, '2026-11-05'), ev('b', 1, '2026-10-20'), ev('b', 5, '2026-11-11'),
      ev('ok', 3, '2026-11-17'),
      ev('leerwert', 1, '2026-10-20'), ev('leerwert', 2, '2026-11-03'),
    ],
  }
  const r = termine.vergangenOhneBeobachtung(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'a', text: 'Name a: 1 vergangene Termine ohne Beobachtung (Folge 3), obwohl Folge 10 am 2026-11-10 gesehen wurde', ort: '/r/a/' },
    { schluessel: 'b', text: 'Name b: 2 vergangene Termine ohne Beobachtung (Folge 2, 3), obwohl Folge 4 am 2026-11-10 gesehen wurde', ort: '/r/b/' },
    { schluessel: 'leerwert', text: 'Name leerwert: 1 vergangene Termine ohne Beobachtung (Folge 2), obwohl Folge 3 am 2026-11-10 gesehen wurde', ort: '/r/leerwert/' },
  ])
  assert.equal(r.geprueft, 4, 'Nenner = wöchentliche Releases mit Beobachtung')
}

// ---- DD-09: Abstände, Kürzung nach vier, Skip-Tage, leere Daten ----
{
  const mit = (slug, observed, schedule = {}, extra = {}) => rel(slug, 1, { schedule: { observed, ...schedule }, ...extra })
  const b = {
    ...leer,
    releases: [
      mit('a', { 1: '2026-10-01', 2: '2026-10-09', 3: '2026-10-16' }),
      mit('fuenf', { 1: '2026-10-01', 2: '2026-10-03', 3: '2026-10-06', 4: '2026-10-10', 5: '2026-10-15', 6: '2026-10-21' }),
      mit('vierzehn', { 1: '2026-10-01', 2: '2026-10-15' }),
      mit('skip', { 1: '2026-10-01', 2: '2026-10-15', 3: '2026-10-25' }, { skipDates: ['2026-10-08'] }),
      mit('ok', { 1: '2026-10-01', 2: '2026-10-08', 3: '2026-10-08' }),
      mit('luecke', { 1: '2026-10-01', 3: '2026-10-09' }),
      mit('leerwert', { 1: '2026-10-01', 2: '', 3: '2026-10-08' }),
      mit('tv', { 1: '2026-10-01', 2: '2026-10-09' }, {}, { platform: 'tv' }),
      mit('tage', { 1: '2026-10-01', 2: '2026-10-09' }, { wochentage: [4] }),
      mit('eine', { 1: '2026-10-01' }),
      mit('disc', { 1: '2026-10-01', 2: '2026-10-09' }, {}, { releaseType: 'disc' }),
    ],
  }
  const r = termine.wochentaktAbweichung(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'a', text: 'Name a: 1→2: 8 Tage', ort: '/r/a/' },
    { schluessel: 'fuenf', text: 'Name fuenf: 1→2: 2 Tage, 2→3: 3 Tage, 3→4: 4 Tage, 4→5: 5 Tage (+1)', ort: '/r/fuenf/' },
    { schluessel: 'vierzehn', text: 'Name vierzehn: 1→2: 14 Tage', ort: '/r/vierzehn/' },
    { schluessel: 'skip', text: 'Name skip: 2→3: 10 Tage', ort: '/r/skip/' },
  ])
  assert.equal(r.geprueft, 7, 'Nenner = wöchentliche Releases mit zwei Beobachtungen, ohne TV und ohne Sendetage')
}

// ---- DD-10: der Zähltag kommt aus dem Bestand, nicht aus der Uhr (Stand 2026-06-10: Lauf bis 2026-07-01 läuft noch) ----
{
  const lauf = (slug, observed) => rel(slug, 1, { platform: 'crunchyroll', schedule: { firstEpisodeDate: '2026-03-20', lastEpisodeDate: '2026-07-01', episodeCount: 12, observed } })
  const b = { ...leer, heute: '2026-06-10', releases: [lauf('x', { 1: '2026-04-01' }), lauf('y', { 1: '2026-03-25' }), lauf('z', { 1: '2026-06-01' })] }
  const r = termine.laeuftOhneLebenszeichen(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'x', text: 'Name x (crunchyroll): Status „läuft", letzte Beobachtung 2026-04-01, Start 2026-03-20, 12 Folgen', ort: '/r/x/' },
    { schluessel: 'y', text: 'Name y (crunchyroll): Status „läuft", letzte Beobachtung 2026-03-25, Start 2026-03-20, 12 Folgen', ort: '/r/y/' },
  ])
  assert.equal(r.geprueft, 3)
}

// ---- DD-13: Text mit Sender oder Plattform, Herkunft auf 80 Zeichen gekürzt, Nenner alle Releases ----
{
  const herkunft = `${'x'.repeat(80)}ZUVIEL`
  const b = {
    ...leer,
    titles: [t(1, { format: 'MOVIE', episodes: 1 }), t(2, { format: 'TV' })],
    releases: [
      rel('a', 2, { name: 'The Last', releaseType: 'movie', sender: 'ProSieben MAXX', schedule: { episodeCount: 2 } }),
      rel('b', 1, { platform: 'crunchyroll', herkunft, schedule: { episodeCount: 3 } }),
      rel('eins', 1, { releaseType: 'movie', schedule: { episodeCount: 1 } }),
      rel('disc', 1, { releaseType: 'disc', schedule: { episodeCount: 5 } }),
      rel('serie', 2, { schedule: { episodeCount: 5 } }),
      rel('ohne', 1, {}),
    ],
  }
  const r = termine.filmMitFolgen(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'a', text: 'The Last (ProSieben MAXX, a): 2 Folgen, aber Release-Typ Film', ort: '/r/a/' },
    { schluessel: 'b', text: `Name b (crunchyroll, b): 3 Folgen, aber Titel ist MOVIE mit 1 Folge(n) — ${'x'.repeat(80)}`, ort: '/r/b/' },
  ])
  assert.equal(r.geprueft, 6)
}

// ---- DD-14: nur Titel mit Japan-Jahr, ohne westlich, mit echter Kennung ----
{
  const b = {
    ...leer,
    titles: [t(1), t(2), t(3, { jpYear: undefined }), t(4, { westlich: true }), t(-5), t(6, { jpYear: 2027 }), t(0)],
    releases: [rel('a', 6, { year: 2026 }), rel('b', 1, { year: 2026 }), rel('c', 2, { year: 2020 }), rel('d', 3, { year: 1999 }), rel('e', 4, { year: 1999 }), rel('f', -5, { year: 1999 }), rel('g', 99, { year: 1999 }), rel('h', 1, { year: 2019 }), rel('i', 0, { year: 1999 })],
  }
  const r = termine.deutschVorJapan(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'a', text: 'Name a: deutsch 2026-09-24, Japan erst 2027 (Titel 6 (2027, 12 Fg.))', ort: '/r/a/' },
    { schluessel: 'h', text: 'Name h: deutsch 2026-09-24, Japan erst 2020 (Titel 1 (2020, 12 Fg.))', ort: '/r/h/' },
    { schluessel: 'i', text: 'Name i: deutsch 2026-09-24, Japan erst 2020 (Titel 0 (2020, 12 Fg.))', ort: '/r/i/' },
  ])
  assert.equal(r.geprueft, 5, 'Nenner = Termine mit Titel, Japan-Jahr, nicht westlich, Kennung ≥ 0')
}

// ---- DD-02: Text mit Plattform, Titelname, angenommen und Herkunft (90 Zeichen) ----
{
  const b = {
    ...leer,
    titles: [t(1, { episodes: 11 }), t(2), t(3)],
    releases: [
      rel('a', 1, { name: '86', platform: 'adn', herkunft: `${'y'.repeat(90)}ZUVIEL`, schedule: { episodeCount: 23 } }),
      rel('b', 2, { schedule: { episodeCount: 13, episodeCountAssumed: true } }),
      rel('ok', 3, { schedule: { episodeCount: 12 } }),
      rel('teil', 3, { schedule: { episodeCount: 20, firstEpisodeNumber: 5 } }),
      rel('disc', 3, { releaseType: 'disc', schedule: { episodeCount: 30 } }),
      rel('ohne', 3, {}),
    ],
  }
  const r = titel.releaseFolgenUeberTitel(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'a', text: `86 (adn, a): 23 Folgen, Titel Titel 1 (2020, 11 Fg.) — ${'y'.repeat(90)}`, ort: '/r/a/' },
    { schluessel: 'b', text: `Name b (primevideo, b): 13 Folgen, Titel ${name(2)} (Folgenzahl angenommen)`, ort: '/r/b/' },
  ])
  assert.equal(r.geprueft, 4)
}

// ---- DD-03: Quelle der Adresse, ungeprüft, Rauschen ----
{
  const weg = (url, extra = {}) => ({ platform: 'crunchyroll', url, ...extra })
  const roh = (status, geprueftAm = '2026-11-01') => ({ status, geprueftAm })
  const b = {
    ...leer,
    titles: [
      t(1, { streams: [weg('https://a.test/1')] }),
      t(2, { streams: [weg('https://b.test/2', { platform: 'netflix' })] }),
      t(3, { streams: [weg('https://c.test/3')] }),
      t(4, { streams: [weg('https://d.test/4', { seite: 'https://d.test/seite' })] }),
      t(5, { streams: [weg('https://e.test/5')] }),
      t(6, { streams: [weg('https://f.test/6', { seite: 'https://f.test/leer' })] }),
      t(7, { streams: [weg('https://g.test/7', { seite: 'https://g.test/seite' })] }),
      t(8, { streams: [weg('https://h.test/8', { platform: 'netflix' })] }),
    ],
    linkCheck: {
      'https://a.test/1': roh(404),
      'https://b.test/2': roh(404, '2026-11-02'),
      'https://c.test/3': roh(200),
      'https://d.test/seite': roh(404, '2026-11-03'),
      'https://g.test/7': roh(200),
      'https://g.test/seite': roh(404, '2026-11-04'),
      'https://h.test/8': roh(404),
    },
    linkGewertet: { 'https://a.test/1': { status: 404 }, 'https://d.test/seite': { status: 404 }, 'https://g.test/seite': { status: 404 }, 'https://h.test/8': { status: 200 } },
  }
  const r = quellen.toteWege(b)
  assert.deepEqual(r.treffer, [
    { schluessel: `1|https://a.test/1`, text: `${name(1)}: crunchyroll-Weg 404 seit 2026-11-01`, ort: 'https://a.test/1' },
    { schluessel: `4|https://d.test/4`, text: `${name(4)}: crunchyroll-Weg 404 seit 2026-11-03`, ort: 'https://d.test/4' },
  ])
  assert.equal(r.geprueft, 6, 'Nenner = Wege mit Prüfung: 1, 2, 3, 4, 7, 8')
  assert.equal(r.name, 'Weg laut Link-Prüfung tot (404) — 2 Wege nie geprüft — 2 Netflix-404 als Rauschen nicht gezählt')
}

// ---- DD-06: Quellen in fester Reihenfolge, JustWatch ohne BUY und Specials, CR-Katalog über die Serienkennung ----
{
  const jw = (anbieter, audio, art = 'FLATRATE') => ({ anbieter, audio, art })
  const cr = (id, extra = {}) => ({ platform: 'crunchyroll', url: `https://www.crunchyroll.com/series/${id}`, ...extra })
  const b = {
    ...leer,
    ohneSynchro: [
      t(1),
      t(2, { slug: 'zwei', ankuendigung: true, streams: [cr('SER2')] }),
      t(3, { slug: undefined, streams: [cr('SER3')] }),
      t(4, { format: 'SPECIAL' }),
      t(5, { streams: [cr('SER5')] }),
      t(6),
      t(7, { streams: [cr('SER3', { platform: 'netflix' })] }),
      t(8),
      t(9, { anisearchId: 900 }),
      t(10, { anisearchId: 1000, jpStart: '2027-02-01' }),
      t(11, { anisearchId: 1100, jpStartTag: '2027-03-01' }),
      t(12, { jpStart: '2026-12-18' }),
    ],
    anisearchDubs: { 1: 'd', 2: 'd', 8: 'p', 12: 'd' },
    anisearchDubIds: { 900: 'd', 1000: 'd', 1100: 'd' },
    justwatch: {
      2: { angebote: [jw('Netflix', ['de', 'ja']), jw('Prime', ['de']), jw('Netflix', ['de']), jw('Apple', ['de'], 'BUY'), jw('Disney+', ['ja'])] },
      4: { angebote: [jw('Netflix', ['de'])] },
      6: { angebote: [jw('Netflix', ['ja'])] },
      7: { angebote: [{ anbieter: 'Netflix' }] },
    },
    crDub: [
      { seriesId: 'SER2', staffeln: [{ deutscheFassung: true }] }, { seriesId: 'SER3', staffeln: [{ deutscheFassung: false }, { deutscheFassung: true }] },
      { seriesId: 'SER5', staffeln: [{ deutscheFassung: false }] },
    ],
  }
  const r = quellen.toggleTrotzSynchroQuelle(b)
  assert.deepEqual(r.treffer, [
    { schluessel: '1', text: `${name(1)}: aniSearch-Dub-Liste`, ort: '/t/t1/' },
    { schluessel: '2', text: `${name(2)}: aniSearch-Dub-Liste; JustWatch de-Ton (Netflix, Prime); CR-Katalog deutsch (Ankündigung vorhanden)`, ort: '/t/zwei/' },
    { schluessel: '3', text: `${name(3)}: CR-Katalog deutsch`, ort: '/t/3/' },
    { schluessel: '9', text: `${name(9)}: aniSearch-Kennung „d"`, ort: '/t/t9/' },
    { schluessel: '12', text: `${name(12)}: aniSearch-Dub-Liste`, ort: '/t/t12/' },
  ])
  assert.equal(r.geprueft, 12, 'Nenner = Titel hinter dem Toggle')
}

// ---- DD-11: Erstausgabe aus von oder Zeitraum, Verlag in Klammern ----
{
  const erst = (extra) => ({ synchro: true, ...extra })
  const b = {
    ...leer,
    titles: [t(1, { deErstausgabe: erst({ von: '2005-03', publisher: 'Kazé' }) }), t(2, { deErstausgabe: erst({ zeitraum: '2010–2012' }) }), t(3, { deErstausgabe: erst({ von: '2025' }) }), t(4, { deErstausgabe: { synchro: false, von: '2001' } })],
    releases: [
      rel('a', 1, { name: 'Naruto', platform: 'disneyplus', schedule: { firstEpisodeDate: '2026-03-01' } }),
      rel('b', 2, { platform: 'netflix', schedule: { firstEpisodeDate: '2026-04-02' } }),
      rel('knapp', 3, { schedule: { firstEpisodeDate: '2026-04-02' } }),
      rel('kino', 1, { platform: 'kino' }),
      rel('ohnesynchro', 4, {}),
      rel('katalog', 1, { dateMeaning: 'available-from' }),
    ],
  }
  const r = quellen.premiereGegenErstausgabe(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'a', text: 'Naruto (disneyplus): Termin 2026-03-01 als Premiere, aniSearch nennt deutsche Erstausgabe 2005-03 (Kazé)', ort: '/r/a/' },
    { schluessel: 'b', text: 'Name b (netflix): Termin 2026-04-02 als Premiere, aniSearch nennt deutsche Erstausgabe 2010', ort: '/r/b/' },
  ])
  assert.equal(r.geprueft, 3)
}

// ---- DD-12: beide Gründe in einem Text, Folgenbereich und Stand; Nenner je Titel und Plattform ----
{
  const b = {
    ...leer,
    titles: [
      t(1, { streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/SER1', dub: true }] }),
      t(2, { streams: [{ platform: 'primevideo', url: 'https://p.test/2', dub: true }] }),
    ],
    motnTonspur: [{ titleId: 1, platform: 'crunchyroll', deutsch: false, von: 1, bis: 12, stand: '2026-11-30' }, { titleId: 2, platform: 'primevideo', deutsch: false, von: 1, bis: 12, stand: '2026-11-29' }],
    crDub: [{ seriesId: 'SER1', deutschImAngebot: false, staffeln: [{ name: 'Staffel 1', deutsch: 0, folgen: 12 }, { name: 'Staffel 2', deutsch: 3, folgen: 10 }] }],
  }
  const r = quellen.dubGegenZweitquelle(b)
  assert.deepEqual(r.treffer, [
    { schluessel: '1|crunchyroll', text: `${name(1)}: crunchyroll-Weg „deutsch", MotN-Tonspur sagt kein Deutsch (Folgen 1–12, Stand 2026-11-30) und CR-Katalog meldet keine deutsche Fassung (Staffel 1: 0/12; Staffel 2: 3/10)`, ort: 'https://www.crunchyroll.com/series/SER1' },
    { schluessel: '2|primevideo', text: `${name(2)}: primevideo-Weg „deutsch", MotN-Tonspur sagt kein Deutsch (Folgen 1–12, Stand 2026-11-29)`, ort: 'https://p.test/2' },
  ])
  assert.equal(r.geprueft, 2)
}

// ---- DD-16: Suche mit Adresse als Ort, ohne Kaufweg mit Release-Seite; EAN und Produktseite zählen nicht ----
{
  const disc = (slug, extra = {}) => rel(slug, 1, { releaseType: 'disc', ...extra })
  const b = {
    ...leer,
    releases: [
      disc('suche', { buyUrl: 'https://www.amazon.de/s?k=Name+Box' }), disc('ohne'), disc('ean', { buyUrl: 'https://www.amazon.de/s?k=4006448365000' }),
      disc('produkt', { buyUrl: 'https://www.amazon.de/dp/B0ABC12345' }), rel('serie', 1), disc('suche2', { buyUrl: 'https://www.amazon.de/s?k=Zweite' }),
    ],
  }
  const r = quellen.discKaufweg(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'suche', text: 'Name suche: Kaufweg ist eine Amazon-Suche', ort: 'https://www.amazon.de/s?k=Name+Box' },
    { schluessel: 'ohne', text: 'Name ohne: kein Kaufweg', ort: '/r/ohne/' },
    { schluessel: 'suche2', text: 'Name suche2: Kaufweg ist eine Amazon-Suche', ort: 'https://www.amazon.de/s?k=Zweite' },
  ])
  assert.equal(r.geprueft, 5, 'Nenner = Disc-Termine')
}

// ---- DD-19: Anbieter und Termin im Text, „entfernt am“ nur mit Datum; Nenner ohne ausgenommene Termine ----
{
  const b = {
    ...leer,
    titles: [
      t(1), t(2, { entfernteStreams: [{ platform: 'netflix', url: 'https://n.test/2', entferntAm: '2026-10-01' }] }),
      t(3, { streams: [{ platform: 'primevideo', url: 'https://p.test/3' }] }), t(4),
    ],
    releases: [
      rel('a', 1, { name: 'Eins', schedule: { firstEpisodeDate: '2026-09-24' } }),
      rel('b', 2, { name: 'Zwei', platform: 'netflix', schedule: { firstEpisodeDate: '2026-10-10' } }),
      rel('hatweg', 3, {}),
      rel('url', 4, { platformUrl: 'https://p.test/4' }),
      rel('kuenftig', 4, { schedule: { firstEpisodeDate: '2027-01-01' } }),
      rel('kino', 4, { platform: 'kino' }),
      rel('widerlegt', 4, { widerlegt: { am: '2026-11-01' } }),
    ],
  }
  const r = quellen.terminOhneWeg(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'a', text: 'Eins: Termin 2026-09-24 bei primevideo, Titel hat dort keinen Weg', ort: '/r/a/' },
    { schluessel: 'b', text: 'Zwei: Termin 2026-10-10 bei netflix, Titel hat dort keinen Weg (entfernt am 2026-10-01)', ort: '/r/b/' },
  ])
  assert.equal(r.geprueft, 4, 'Nenner = vergangene, nicht widerlegte Stream-Termine mit Titel')
}

// ---- DD-05: Quelle im Text, aniSearch vor TMDB; Name mit Zahl der Titel ohne Cover ----
{
  const b = {
    ...leer,
    titles: [t(1), t(2), t(3), t(4), t(5, { coverImage: 'c.jpg' })],
    anisearchCover: { 1: { cover: 'x.jpg' }, 3: { cover: 'z.jpg' }, 4: {} },
    tmdbPoster: { 2: { p: 'y.jpg' }, 3: { p: 'p.jpg' }, 5: { p: 'q.jpg' } },
  }
  const r = titel.coverFehltTrotzQuelle(b)
  assert.deepEqual(r.treffer, [
    { schluessel: '1', text: `${name(1)}: kein Cover, anisearch-cover.json kennt eines`, ort: '/t/t1/' },
    { schluessel: '2', text: `${name(2)}: kein Cover, tmdb-poster.json kennt eines`, ort: '/t/t2/' },
    { schluessel: '3', text: `${name(3)}: kein Cover, anisearch-cover.json kennt eines`, ort: '/t/t3/' },
  ])
  assert.equal(r.geprueft, 4)
  assert.equal(r.name, 'Cover fehlt, Zweitquelle kennt eines (4 von 5 ohne Cover)')
}

// ---- DD-15: Text mit Reihe und Zahl der Titel ----
{
  const glied = (id, nameStr) => ({ id, name: nameStr })
  const b = {
    ...leer,
    titles: [t(1, { franchiseId: 10 }), t(2, { franchiseId: 10 }), t(3, { franchiseId: 11 }), t(4, { franchiseId: 12 }), t(5, { franchiseId: 12 }), t(6, { franchiseId: 12 }), t(7)],
    franchises: { 12: [glied(4, 'Vier'), glied(5, 'Fünf'), glied(6, 'Sechs'), glied(99, 'Weg')] },
  }
  const r = titel.reihenVerweise(b)
  assert.deepEqual(r.treffer, [
    { schluessel: 'titel:1', text: `${name(1)}: franchiseId 10 (2 Titel) fehlt in franchises.json` },
    { schluessel: 'titel:2', text: `${name(2)}: franchiseId 10 (2 Titel) fehlt in franchises.json` },
    { schluessel: 'reihe:12:99', text: 'Reihe 12: Glied „Weg" [99] ist kein bekannter Titel' },
  ])
  assert.equal(r.geprueft, 7)
}

// ---- DD-18: drei Fundarten mit Text, Nenner = alle Wege der Titel im Bestand ----
{
  const weg = (url, extra = {}) => ({ platform: 'Prime', url, ...extra })
  const b = {
    ...leer,
    titles: [
      t(1, { streams: [weg('u1', { entferntAm: '2026-10-01' })] }),
      t(2, { streams: [weg('u2', { dubRanges: [{ from: 1, to: 15 }] }), weg('u2b', { dubRanges: [{ from: 1, to: 12 }] })] }),
      t(3, { streams: [weg('u3', { sharedWith: 1 })] }),
      t(4, { streams: [weg('u3')] }),
      t(5, { streams: [weg('u5', { sharedWith: 2 })] }),
      t(6, { streams: [weg('u5', { sharedWith: 2 })] }),
      t(7, { streams: [weg('u7')] }),
    ],
    ohneSynchro: [t(8, { streams: [weg('u7', { sharedWith: 2 })] })],
  }
  const r = titel.wegFelder(b)
  assert.deepEqual(r.treffer, [
    { schluessel: '1|u1|entfernt', text: `${name(1)}: Weg Prime trägt entferntAm 2026-10-01, steht aber unter streams` },
    { schluessel: '2|u2|bereich', text: `${name(2)}: Prime-Bereich bis Folge 15 bei 12 Folgen` },
    { schluessel: '3|u3|shared', text: `${name(3)}: Prime-Adresse bedient 2 Titel, sharedWith sagt 1` },
    { schluessel: '4|u3|shared', text: `${name(4)}: Prime-Adresse bedient 2 Titel, sharedWith sagt nichts` },
  ], 'Titel 7 teilt u7 nur mit einem Eintrag hinter dem Toggle (8): kein Fund, sharedWith zählt den Hauptbestand')
  assert.equal(r.geprueft, 8, 'Nenner = Wege der Titel im Hauptbestand')
}

// ---- DD-22: Text mit beiden Zahlen und Ort, Schwelle zwei Folgen, Nenner nur geprüfte Titel ----
{
  const folgen = (n) => ({ folgen: Array.from({ length: n }, (_, i) => ({ nr: i + 1 })) })
  const b = {
    ...leer,
    titles: [t(1, { anisearchId: 100 }), t(2, { anisearchId: 200 }), t(3, { anisearchId: 300 }), t(4, { anisearchId: 400, format: 'MOVIE' }), t(5), t(6, { anisearchId: 600 }), t(7, { anisearchId: 700, episodes: undefined })],
    anisearchFolgen: { 100: folgen(14), 200: folgen(13), 300: folgen(10), 400: folgen(30), 500: folgen(30), 600: { folgen: [] }, 700: folgen(5) },
  }
  const r = titel.folgenzahlGegenAnisearch(b)
  assert.deepEqual(r.treffer, [
    { schluessel: '1', text: `${name(1)}: 12 Folgen laut AniList, aniSearch-Folgenliste hat 14`, ort: '/t/t1/' },
    { schluessel: '3', text: `${name(3)}: 12 Folgen laut AniList, aniSearch-Folgenliste hat 10`, ort: '/t/t3/' },
  ])
  assert.equal(r.geprueft, 3)
}

// ---- DD-25: Name und Nenner nennen die Titel ohne Handlung; Text mit Ort ----
{
  const b = {
    ...leer,
    titles: [t(1), t(2), t(3), t(4)],
    synopsen: new Set([3]),
    anisearchBeschreibung: new Set([1, 3, 4]),
  }
  const r = titel.synopsisFehlt(b)
  assert.deepEqual(r.treffer, [
    { schluessel: '1', text: `${name(1)}: keine Handlung ausgeliefert, data/anisearch.json hat eine deutsche Beschreibung`, ort: '/t/t1/' },
    { schluessel: '4', text: `${name(4)}: keine Handlung ausgeliefert, data/anisearch.json hat eine deutsche Beschreibung`, ort: '/t/t4/' },
  ])
  assert.equal(r.geprueft, 3)
  assert.equal(r.name, 'Handlung fehlt, aniSearch hat eine (3 ohne Handlung)')
}

console.log('daten-detektiv-regel-texte.test: ok')
