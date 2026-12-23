/** Test für tools/daten-detektiv/regeln-quellen.ts: DD-19 (`terminOhneWeg`), DD-12 (`dubGegenZweitquelle`), DD-17 (`newsVerweise`). Fixture-Bestand, kein Datensatz-Zugriff. */
import assert from 'node:assert/strict'
import { terminOhneWeg, dubGegenZweitquelle, newsVerweise } from './daten-detektiv/regeln-quellen.ts'

const titel = (id, extra = {}) => ({ id, streams: [], ...extra })
const synchro = { deErstausgabe: { synchro: true } }
const release = (slug, titleId, extra = {}) => ({
  slug,
  name: `Name ${slug}`,
  titleId,
  platform: 'primevideo',
  releaseType: 'batch',
  schedule: { firstEpisodeDate: '2026-09-24' },
  ...extra,
})

const bestand = {
  heute: '2026-12-03',
  titles: [
    // Trinity Seven (Film) und Yandere Dark Elf: Aniverse, Deutsch belegt
    titel(103631, synchro),
    titel(180829, synchro),
    titel(2),
    titel(3, synchro),
    titel(4, { deErstausgabe: { synchro: false } }),
    titel(5, synchro),
    // Cross Ange: Aniverse-Kanal, deutsche Fassung nur über aniSearch (d), kein deErstausgabe
    titel(6),
    titel(7),
    titel(8, { anisearchId: 800 }),
    titel(9),
    titel(10),
  ],
  anisearchDubs: { 6: 'd', 7: 'p', 9: 'd', 10: 'd' },
  anisearchDubIds: { 800: 'c' },
  releases: [
    release('auto-103631-primevideo', 103631, { kanal: 'Aniverse', releaseType: 'movie' }),
    release('auto-180829-primevideo', 180829, { kanal: 'Aniverse' }),
    release('aniverse-ohne-beleg', 2, { kanal: 'Aniverse' }),
    release('aniverse-nur-omu-erstausgabe', 4, { kanal: 'Aniverse' }),
    release('prime-ohne-kanal', 3),
    release('crunchyroll-kanal', 5, { kanal: 'Crunchyroll' }),
    release('aniverse-anisearch-d', 6, { kanal: 'Aniverse' }),
    release('aniverse-anisearch-p', 7, { kanal: 'Aniverse' }),
    release('aniverse-anisearch-c-ueber-kennung', 8, { kanal: 'Aniverse' }),
    release('prime-ohne-kanal-anisearch-d', 9),
    release('crunchyroll-kanal-anisearch-d', 10, { kanal: 'Crunchyroll' }),
  ],
}
const r = terminOhneWeg(bestand)
assert.equal(r.id, 'DD-19')
assert.deepEqual(
  r.treffer.map((t) => t.schluessel),
  ['aniverse-ohne-beleg', 'aniverse-nur-omu-erstausgabe', 'prime-ohne-kanal', 'crunchyroll-kanal', 'aniverse-anisearch-p', 'prime-ohne-kanal-anisearch-d', 'crunchyroll-kanal-anisearch-d'],
  'Aniverse-Kanal mit belegter deutscher Fassung (deErstausgabe oder aniSearch d/c, auch über die aniSearch-Kennung) ist ausgenommen (Trinity Seven, Yandere Dark Elf, Cross Ange); jede Teilbedingung allein hält den Treffer, aniSearch p ist kein Beleg',
)
assert.equal(r.geprueft, 7, 'Nenner zählt nur, was nicht ausgenommen ist')

// ---- DD-12 dubGegenZweitquelle ----
const dub = (platform, extra = {}) => ({ platform, url: `https://example.test/${platform}`, dub: true, ...extra })
const crDub = (id, extra = {}) => ({ platform: 'crunchyroll', url: `https://www.crunchyroll.com/series/${id}`, dub: true, ...extra })
const motn = (titleId, extra = {}) => ({ titleId, platform: 'primevideo', deutsch: false, von: 1, bis: 12, stand: '2026-11-30', ...extra })
const staffel = (name, extra = {}) => ({ name, staffelId: `S-${name}`, folgen: 12, deutsch: 0, deutscheFassung: false, ...extra })
const serie = (seriesId, extra = {}) => ({ url: `https://www.crunchyroll.com/series/${seriesId}`, seriesId, deutschImAngebot: false, staffeln: [staffel('Staffel 1')], ...extra })
const t12 = (id, streams, extra = {}) => ({ id, slug: `t${id}`, titleRomaji: `Titel ${id}`, streams, episodes: 12, ...extra })

const b12 = {
  titles: [
    // Treffer über MotN: Grenze bis == episodes, bis > episodes
    t12(11, [dub('primevideo')]),
    t12(12, [dub('primevideo')]),
    // Treffer über CR-Katalog, zwei Serien
    t12(13, [crDub('SER13')]),
    t12(14, [crDub('SER14')], { episodes: undefined }),
    // Kein Treffer: MotN-Bereich deckt nicht die ganze Staffel
    t12(21, [dub('primevideo')]), // bis = episodes - 1
    t12(22, [dub('primevideo')]), // von = 2
    t12(23, [dub('primevideo', { dubRanges: [{ von: 1, bis: 3 }] })]), // Teilbereich ist ausgewiesen
    t12(24, [dub('primevideo')]), // MotN sagt Deutsch
    t12(25, [dub('primevideo')], { episodes: undefined }), // Folgenzahl unbekannt
    // Kein Treffer: CR-Seite
    t12(26, [crDub('SER26', { sharedWith: 1 })]), // geteilte Adresse
    t12(27, [crDub('SER27')]), // keine Staffeln gemessen
    t12(28, [crDub('SER28')]), // deutschImAngebot true
    // Nicht geprüft: Weg ohne dub, ohne Zweitquelle, Zweitquelle einer anderen Plattform
    t12(31, [{ platform: 'primevideo', url: 'https://example.test/p' }]),
    t12(32, [dub('primevideo')]),
    t12(33, [dub('netflix')]),
    // Prüfhierarchie: Handbeleg und Urteil stehen darüber; false/anderes Urteil nicht
    t12(41, [dub('primevideo')]),
    t12(42, [dub('primevideo')]),
    t12(43, [dub('primevideo')]),
    t12(44, [dub('primevideo')]),
    // zwei Wege derselben Plattform zählen einmal
    t12(51, [dub('primevideo'), dub('primevideo', { url: 'https://example.test/zweiter' })]),
  ],
  motnTonspur: [
    motn(11), motn(12, { bis: 13 }), motn(21, { bis: 11 }), motn(22, { von: 2 }), motn(23), motn(24, { deutsch: true }), motn(25),
    motn(31), motn(33, { platform: 'primevideo' }), motn(41), motn(42), motn(43), motn(44), motn(51),
  ],
  crDub: [
    serie('SER13', { staffeln: [staffel('Staffel 1', { deutsch: 0, folgen: 12 }), staffel('Staffel 2', { deutsch: 0, folgen: 24 })] }),
    serie('SER14'), serie('SER26'), serie('SER27', { staffeln: [] }), serie('SER28', { deutschImAngebot: true }),
  ],
  dubConfirmed: new Map([['41|primevideo', true], ['42|primevideo', false]]),
  urteile: new Map([['43|primevideo', new Set(['deutsch'])], ['44|primevideo', new Set(['nicht-deutsch'])]]),
}
const r12 = dubGegenZweitquelle(b12)
assert.equal(r12.id, 'DD-12')
assert.deepEqual(
  r12.treffer.map((t) => t.schluessel),
  ['11|primevideo', '12|primevideo', '13|crunchyroll', '14|crunchyroll', '42|primevideo', '44|primevideo', '51|primevideo'],
  'ganze Staffel: von ≤ 1 und bis ≥ Folgenzahl, ohne dubRanges; CR: deutschImAngebot false, Staffeln da, nicht geteilt; false-Handbeleg und fremdes Urteil entscheiden nicht',
)
assert.equal(r12.geprueft, 17, 'Nenner: Wege mit dub true und Zweitquelle, je Titel+Plattform einmal')
assert.match(r12.name, /\(2 weitere durch Handbeleg\/Urteil entschieden\)/, 'Handbeleg true und Urteil deutsch zählen als höher belegt')
assert.match(r12.treffer[0].text, /MotN-Tonspur sagt kein Deutsch \(Folgen 1–12, Stand 2026-11-30\)/)
assert.match(r12.treffer[2].text, /CR-Katalog meldet keine deutsche Fassung \(Staffel 1: 0\/12; Staffel 2: 0\/24\)/)
assert.equal(r12.treffer[0].ort, 'https://example.test/primevideo')

// ---- DD-17 newsVerweise ----
const meldung = (extra = {}) => ({ art: 'termin', datum: '2026-11-01', ...extra })
const b17 = {
  releases: [release('r-da-1', 1), release('r-da-2', 2)],
  titles: [titel(1), titel(2)],
  cartoons: [titel(900)],
  ohneSynchro: [titel(800), titel(801)],
  news: [
    { titel: 'Beides da', titelId: 1, meldungen: [meldung({ release: 'r-da-1' }), meldung({ release: 'r-da-2' })] },
    { titel: 'Release fehlt', titelId: 1, meldungen: [meldung({ release: 'r-weg-1' }), meldung({ release: 'r-da-1' }), meldung({ release: 'r-weg-2', datum: undefined })] },
    { titel: 'Titel fehlt', titelId: 77, meldungen: [meldung({ release: 'r-da-1' }), meldung({})] },
    { titel: 'Beides fehlt', titelId: 78, meldungen: [meldung({ release: 'r-weg-3' })] },
    { titel: 'Cartoon', titelId: 900, meldungen: [meldung({})] },
    { titel: 'Nur angekündigt, ohne Synchro', titelId: 801, meldungen: [meldung({})] },
    { titel: 'Ohne Titelkennung', meldungen: [meldung({}), meldung({ release: 'r-da-2' })] },
    { titel: 'Abgelöst', titelId: 2, meldungen: [meldung({ release: 'r-alt', ersetzt: { von: 'x' } }), meldung({ release: 'r-alt2', zurueckgezogen: true })] },
    { titel: 'Abgelöst, Titel weg', titelId: 79, meldungen: [meldung({ release: 'r-alt3', ersetzt: true })] },
  ],
}
const r17 = newsVerweise(b17)
assert.equal(r17.id, 'DD-17')
assert.deepEqual(
  r17.treffer.map((t) => t.schluessel),
  ['Release fehlt|r-weg-1', 'Release fehlt|r-weg-2', 'Titel fehlt|77', 'Titel fehlt|77', 'Beides fehlt|r-weg-3', 'Abgelöst, Titel weg|79'],
  'Release-Zweig vor Titel-Zweig; Cartoon-Kennung, Titel ohne Synchro und fehlende Titelkennung sind kein Treffer; abgelöste Meldung zählt nur über den Titel',
)
assert.equal(r17.geprueft, 15, 'Nenner: jede Meldung')
assert.equal(r17.treffer[0].text, '„Release fehlt" (termin, 2026-11-01): Release r-weg-1 gibt es nicht mehr')
assert.equal(r17.treffer[1].text, '„Release fehlt" (termin, ?): Release r-weg-2 gibt es nicht mehr', 'ohne Datum steht „?"')
assert.equal(r17.treffer[2].text, '„Titel fehlt" (termin): Titel 77 gibt es nicht')
assert.equal(r17.treffer[4].text.includes('Release r-weg-3'), true, 'fehlt beides, gilt der Release-Text')

console.log('daten-detektiv-regeln-quellen.test: ok')
