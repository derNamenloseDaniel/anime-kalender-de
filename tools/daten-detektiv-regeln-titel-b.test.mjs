/** Test für tools/daten-detektiv/regeln-titel.ts, Regeln DD-07 (`dubletten`), DD-08 (`ohneWegTrotzJustwatch`) und DD-15 (`reihenVerweise`): Fixture-Bestand, kein Datensatz-Zugriff. */
import assert from 'node:assert/strict'
import { dubletten, ohneWegTrotzJustwatch, reihenVerweise } from './daten-detektiv/regeln-titel.ts'

const titel = (id, extra = {}) => ({ id, slug: `t${id}`, titleDe: `Titel ${id}`, jpYear: 2020, episodes: 12, streams: [], ...extra })
const jw = (...audios) => ({ angebote: audios.map((audio, i) => ({ anbieter: `Anbieter${i}`, art: 'flatrate', audio, untertitel: [], url: `https://x/${i}` })) })

/* ---------- DD-07 ---------- */
/* Die Reihe (`franchiseId`) kommt aus den AniList-Kanten PREQUEL/SEQUEL (`pipeline/bau/03-1-reihen-bilden.ts`); Staffeln einer Reihe teilen oft eine aniSearch- oder MAL-Kennung (Gantz 384/395). */
const dd = (id, extra) => titel(id, { format: 'TV', jpYear: 2004, episodes: 13, ...extra })
const b7 = {
  titles: [
    dd(1, { anisearchId: 900, franchiseId: 1 }), dd(2, { anisearchId: 900, franchiseId: 1 }), // Staffelpaar derselben Reihe: kein Doppel
    dd(3, { anisearchId: 901, franchiseId: 2 }), dd(4, { anisearchId: 901, franchiseId: 2 }), // zweites Staffelpaar
    dd(5, { anisearchId: 902, franchiseId: 3 }), dd(6, { anisearchId: 902, franchiseId: 4 }), // zwei Reihen, eine Kennung: Doppel
    dd(7, { anisearchId: 903 }), dd(8, { anisearchId: 903 }), // beide ohne Reihe: Doppel
    dd(9, { anisearchId: 904, franchiseId: 5 }), dd(10, { anisearchId: 905, franchiseId: 5 }), // verschiedene Kennungen: kein Doppel
    dd(11, { anisearchId: 906, franchiseId: 6 }), dd(12, { anisearchId: 906, franchiseId: 6 }), dd(13, { anisearchId: 906, franchiseId: 7 }), // Staffelpaar plus Fremder: Doppel
    dd(14, { malId: 500, franchiseId: 8 }), dd(15, { malId: 500, franchiseId: 8 }), // MAL: Staffelpaar
    dd(16, { malId: 501, franchiseId: 9 }), dd(17, { malId: 501, franchiseId: 10 }), // MAL: Doppel
  ],
  ohneSynchro: [],
}
const r7 = dubletten(b7)
assert.equal(r7.id, 'DD-07')
assert.deepEqual(r7.treffer.map((t) => t.schluessel), ['MAL:501|TV|13|2004', 'aniSearch:902|13|2004', 'aniSearch:903|13|2004', 'aniSearch:906|13|2004'], 'nur Gruppen aus mindestens zwei Reihen')
assert.match(r7.treffer[2].text, /\[7\] \/ .*\[8\]$/)
assert.equal(r7.geprueft, 17)
assert.deepEqual(dubletten({ titles: b7.titles.slice(0, 4), ohneSynchro: [] }).treffer, [], 'zwei Staffelpaare je Reihe: grün')
const r7t = dubletten({ titles: b7.titles.slice(0, 2), ohneSynchro: [dd(1)] })
assert.deepEqual(r7t.treffer.map((t) => t.schluessel), ['beides:1'], 'derselbe Titel im Bestand und hinter dem Toggle (nur Schlüssel und Text, keine Marke)')
assert.deepEqual(Object.keys(r7t.treffer[0]).sort(), ['schluessel', 'text'])
assert.equal(r7t.geprueft, 3)

/* ---------- DD-08 ---------- */
const stream = { platform: 'Prime', url: 'https://p/1', dub: true }
const b8 = {
  titles: [
    titel(1), // Treffer: nichts da, JustWatch nennt de
    titel(2), // Treffer: zwei Anbieter, einer doppelt, einer mit gemischtem Ton
    titel(3, { watchLinks: [] }), // Treffer: leere Liste zählt als kein Weg
    titel(4, { streams: [stream] }), // Weg da
    titel(5, { watchLinks: [{ platform: 'Netflix', url: 'https://n/5' }] }), // Weglink da
    titel(6), // Release da
    titel(7, { angebotSeit: '2026-10-01' }), // Termin/Angebot da
    titel(8), // JustWatch nur japanisch
    titel(9), // JustWatch ohne Eintrag
    titel(10), // Eintrag ohne angebote
    titel(11), // Release gehört einem anderen Titel: bleibt Kandidat, JustWatch ohne de
  ],
  ohneSynchro: [titel(20)], // hinter dem Toggle: nie geprüft
  releases: [{ titleId: 6 }, { titleId: 99 }],
  justwatch: {
    1: jw(['de']),
    2: jw(['de', 'ja'], ['de'], ['en']),
    3: jw(['ja', 'de']),
    4: jw(['de']),
    5: jw(['de']),
    6: jw(['de']),
    7: jw(['de']),
    8: jw(['ja'], ['en']),
    10: {},
    11: jw([]),
    20: jw(['de']),
  },
}
const r8 = ohneWegTrotzJustwatch(b8)
assert.equal(r8.id, 'DD-08')
assert.deepEqual(r8.treffer.map((t) => t.schluessel), ['1', '2', '3'], 'nur Titel ohne Weg, Release und Termin mit deutschem Ton bei JustWatch')
assert.equal(r8.geprueft, 7, 'Nenner = Kandidaten (1, 2, 3, 8, 9, 10, 11), nicht alle 11 Titel')
assert.match(r8.name, /\(7 ohne Weg und Termin\)/)
assert.equal(r8.treffer[0].ort, '/t/t1/')
assert.match(r8.treffer[0].text, /Titel 1 \(2020, 12 Fg\.\): kein Weg im Bestand, JustWatch nennt deutschen Ton bei Anbieter0$/)
assert.match(r8.treffer[1].text, /bei Anbieter0, Anbieter1$/, 'nur Anbieter mit de, je Anbieter einmal')

const gleicherAnbieter = { ...b8, titles: [titel(1)], releases: [], justwatch: { 1: { angebote: [{ anbieter: 'Netflix', audio: ['de'] }, { anbieter: 'Netflix', audio: ['de'] }, { anbieter: 'Prime', audio: ['ja'] }] } } }
assert.match(ohneWegTrotzJustwatch(gleicherAnbieter).treffer[0].text, /bei Netflix$/, 'derselbe Anbieter zweimal wird einmal genannt')

const ohneAudio = { ...b8, titles: [titel(1), titel(2)], releases: [], justwatch: { 1: { angebote: [{ anbieter: 'A' }] }, 2: jw(['de']) } }
assert.deepEqual(ohneWegTrotzJustwatch(ohneAudio).treffer.map((t) => t.schluessel), ['2'], 'Angebot ohne audio-Feld ist kein Treffer und wirft nicht')

/* ---------- DD-15 ---------- */
const glied = (id) => ({ id, name: `Glied ${id}` })
const b15 = {
  titles: [
    titel(1, { franchiseId: 10 }), titel(2, { franchiseId: 10 }), // Reihe 10 fehlt in franchises.json: zwei Treffer
    titel(3, { franchiseId: 11 }), // Einzeltitel ohne Eintrag: normal
    titel(4, { franchiseId: 12 }), titel(5, { franchiseId: 12 }), // Reihe 12 vorhanden
    titel(6, { franchiseId: 0 }), titel(7, { franchiseId: 0 }), // Kennung 0 ist eine Kennung: zwei Treffer
    titel(8), titel(9, { franchiseId: null }), titel(10, { franchiseId: null }), titel(11), // ohne Reihe (null und fehlend, je zwei)
  ],
  ohneSynchro: [titel(30)],
  cartoons: [titel(40)],
  franchises: {
    12: [glied(4), glied(5), glied(30), glied(40)], // Glieder im Bestand, hinter dem Toggle, bei den Cartoons
    13: [glied(4), glied(777), glied(888)], // zwei Glieder ins Leere
  },
}
const r15 = reihenVerweise(b15)
assert.equal(r15.id, 'DD-15')
assert.deepEqual(r15.treffer.map((t) => t.schluessel), ['titel:1', 'titel:2', 'titel:6', 'titel:7', 'reihe:13:777', 'reihe:13:888'])
assert.match(r15.treffer[0].text, /Titel 1 \(2020, 12 Fg\.\): franchiseId 10 \(2 Titel\) fehlt in franchises\.json/)
assert.match(r15.treffer[4].text, /Reihe 13: Glied „Glied 777" \[777\] ist kein bekannter Titel/)
assert.equal(r15.geprueft, 11, 'Nenner = Titel im Bestand')

const sauber = reihenVerweise({ ...b15, titles: [titel(4, { franchiseId: 12 }), titel(5, { franchiseId: 12 })], franchises: { 12: [glied(4), glied(5)] } })
assert.deepEqual(sauber.treffer, [], 'vollständige Reihe ohne Lücke meldet nichts')
const mitFilm = reihenVerweise({ ...b15, titles: [], filme: [titel(50), titel(51)], franchises: { 14: [glied(50), glied(51), glied(52)] } })
assert.deepEqual(mitFilm.treffer.map((t) => t.schluessel), ['reihe:14:52'], 'westliche Filme sind bekannte Titel')
const nurLeer = reihenVerweise({ ...b15, titles: [titel(1, { franchiseId: 10 })], ohneSynchro: [], cartoons: [], franchises: {} })
assert.deepEqual(nurLeer.treffer, [], 'ein Glied allein braucht keinen Eintrag')
console.log('daten-detektiv-regeln-titel-b.test: ok')
