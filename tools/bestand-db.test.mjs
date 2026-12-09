/**
 * Test für `tools/bestand-db.mjs` (baut aus den ausgelieferten JSON-Dateien eine SQLite-Datei und beantwortet drei Fragen).
 * Das Werkzeug findet seine Wurzel über den eigenen Ort: Der Test kopiert es in eine Wegwerf-Wurzel unter tmpdir, legt dort feste
 * Eingabedateien an (kein echter Bestand) und liest die erzeugte Datei mit `node:sqlite` zurück.
 * Aufruf: `node tools/bestand-db.test.mjs`
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

process.removeAllListeners('warning') // node:sqlite meldet „experimentell“; die Meldung gehört nicht ins Log der Kette
const { DatabaseSync } = await import('node:sqlite')

const quelle = join(dirname(fileURLToPath(import.meta.url)), 'bestand-db.mjs')
const wurzel = mkdtempSync(join(tmpdir(), 'bestand-db-'))
const skript = join(wurzel, 'tools', 'bestand-db.mjs')
const schreibe = (teile, inhalt) => {
  const pfad = join(wurzel, ...teile)
  mkdirSync(dirname(pfad), { recursive: true })
  writeFileSync(pfad, JSON.stringify(inhalt))
}
const laufe = (...args) => execFileSync(process.execPath, ['--no-warnings', skript, ...args], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
const abfrage = (sql) => {
  const db = new DatabaseSync(join(wurzel, 'data', 'bestand.sqlite'), { readOnly: true })
  try {
    return db.prepare(sql).all().map((z) => ({ ...z }))
  } finally {
    db.close()
  }
}

try {
  mkdirSync(join(wurzel, 'tools'))
  copyFileSync(quelle, skript)

  // 0. Ohne jede Eingabedatei: leere Tabellen, der Ordner der Datei wird angelegt.
  assert.equal(existsSync(join(wurzel, 'data')), false, 'Ausgangslage: kein Ordner für die Datei')
  const leer = laufe()
  assert.equal(
    leer,
    'bestand.sqlite gebaut: titel 0 · streams 0 · releases 0 · deutsche Slots 0 · Historien 0\nLöcher (Release ohne Titel): 0\ndoppelte Release-Kennungen: 0\nFragen: --frage slots | --frage ohne-stream | --frage dub\n',
    'ohne Eingabe: alle Zähler 0, keine Löcher',
  )
  assert.equal(existsSync(join(wurzel, 'data', 'bestand.sqlite')), true, 'der Ordner und die Datei sind angelegt')

  // Eingaben: Titel in Objektform, Titel ohne Synchro in Listenform.
  const cr = (id, url, dub) => ({ platform: 'crunchyroll', url: `https://www.crunchyroll.com/series/${id}/x${url}`, dub })
  schreibe(['public', 'data', 'titles.json'], {
    titles: [
      { id: 1, titleDe: 'Alpha', titleEn: 'Alpha EN', jpStart: '2026-01-01', streams: [cr('S1', '', true), { platform: 'netflix', dub: false }] },
      { id: 2, titleEn: 'Beta', titleRomaji: 'Betaro' },
      { id: 3, titleRomaji: 'Gamma', streams: [{ platform: 'prime', url: 'https://prime.test/S2-dub', dub: true }, { platform: 'prime', url: 'https://prime.test/h', dub: 'ja' }] },
      { id: 4, ohneSynchro: true },
    ],
  })
  schreibe(['public', 'data', 'ohne-synchro.json'], [
    { id: 10, titleDe: 'Ohne Eins', titleEn: 'Without One', jpStart: '2026-04-01', streams: [cr('S3', '', 'ja')] },
    { id: 11, titleEn: 'Ohne Zwei' },
    { id: 12 },
  ])
  const loecher = Array.from({ length: 6 }, (_, i) => ({ slug: `loch-${i}`, titleId: 900 + i, platform: 'x', releaseType: 'series' }))
  schreibe(['public', 'data', 'releases.json'], {
    releases: [
      { slug: 'alpha-cr', titleId: 1, platform: 'crunchyroll', releaseType: 'series', schedule: { firstEpisodeDate: '2026-02-01', estimated: true } },
      { slug: 'ohne-x', titleId: 10, platform: 'netflix', releaseType: 'film' },
      { slug: 'alpha-cr', titleId: 1, platform: 'crunchyroll', releaseType: 'series' },
      ...loecher,
    ],
  })
  schreibe(['data', 'crunchyroll.json'], {
    german: {
      k1: { seriesId: 'S1', rawTitle: 'Alpha (Deutsch) Film (Deutsch)', earliest: { date: '2026-03-01', episode: 2 }, time: '18:00' },
      k2: { seriesId: 'S2', rawTitle: 'Neu (deutsch)', earliest: { date: '2026-03-05', episode: 1 } },
      k3: { seriesId: 'S2', rawTitle: 'Neu (deutsch) ', earliest: { date: '2026-03-12', episode: 2 } },
      k4: { seriesId: 'S3', rawTitle: 'Ohne Eins (Deutsch)', earliest: { date: '2026-03-02', episode: 7 }, time: '09:30' },
      k5: {},
      k6: { seriesId: 'S4', rawTitle: 'Allein (Deutsch)', earliest: { date: '2026-03-20', episode: 1 } },
      k7: { seriesId: 'S0', rawTitle: 'Null (Deutsch)', earliest: { date: '2026-03-25', episode: 1 } },
      k8: { seriesId: 'S4', rawTitle: 'Allein (Deutsch)', earliest: { date: '2026-03-28', episode: 2 } },
    },
  })
  schreibe(['data', 'synchro-historie.json'], { seit: { 1: '2026-02-01', 3: '2026-02-03', 10: '2026-02-04', 777: '2026-02-05' } })

  // 1. Bauen und zählen: 4 + 3 Titel, 5 Wege, 2 Releases (1 doppelt, 6 Löcher), 8 Slots, 3 Historien (777 gibt es nicht).
  const gebaut = laufe()
  assert.equal(
    gebaut,
    'bestand.sqlite gebaut: titel 7 · streams 5 · releases 2 · deutsche Slots 8 · Historien 3\n' +
      'Löcher (Release ohne Titel): 6 → loch-0 → Titel 900, loch-1 → Titel 901, loch-2 → Titel 902, loch-3 → Titel 903, loch-4 → Titel 904\n' +
      'doppelte Release-Kennungen: 1\n' +
      'Fragen: --frage slots | --frage ohne-stream | --frage dub\n',
    'Zähler, Löcher (höchstens fünf genannt) und Dublette',
  )

  // 2. Inhalt der Tabellen.
  assert.deepEqual(abfrage('select id, name, jp_start, ohne_synchro from titel order by id'), [
    { id: 1, name: 'Alpha', jp_start: '2026-01-01', ohne_synchro: 0 },
    { id: 2, name: 'Beta', jp_start: null, ohne_synchro: 0 },
    { id: 3, name: 'Gamma', jp_start: null, ohne_synchro: 0 },
    { id: 4, name: '4', jp_start: null, ohne_synchro: 1 },
    { id: 10, name: 'Ohne Eins', jp_start: '2026-04-01', ohne_synchro: 1 },
    { id: 11, name: 'Ohne Zwei', jp_start: null, ohne_synchro: 1 },
    { id: 12, name: '12', jp_start: null, ohne_synchro: 1 },
  ], 'Name: deutsch vor englisch vor romaji vor Kennung; Titel ohne Synchro tragen das Kennzeichen')
  assert.deepEqual(abfrage('select titel_id, platform, url, dub from stream order by titel_id, platform, url'), [
    { titel_id: 1, platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/S1/x', dub: 1 },
    { titel_id: 1, platform: 'netflix', url: null, dub: 0 },
    { titel_id: 3, platform: 'prime', url: 'https://prime.test/S2-dub', dub: 1 },
    { titel_id: 3, platform: 'prime', url: 'https://prime.test/h', dub: 0 },
    { titel_id: 10, platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/S3/x', dub: 0 },
  ], 'dub ist nur bei genau `true` 1; fehlende Adresse wird null; Wege der Titel ohne Synchro sind dabei')
  assert.deepEqual(abfrage('select slug, titel_id, platform, art, start, estimated from release order by slug'), [
    { slug: 'alpha-cr', titel_id: 1, platform: 'crunchyroll', art: 'series', start: '2026-02-01', estimated: 1 },
    { slug: 'ohne-x', titel_id: 10, platform: 'netflix', art: 'film', start: null, estimated: 0 },
  ], 'die erste Fassung einer doppelten Kennung bleibt; ohne Terminblock start null und estimated 0')
  assert.deepEqual(abfrage('select key, serie_id, titel, datum, zeit, episode, german from slot order by key'), [
    { key: 'k1', serie_id: 'S1', titel: 'Alpha (Deutsch) Film', datum: '2026-03-01', zeit: '18:00', episode: 2, german: 1 },
    { key: 'k2', serie_id: 'S2', titel: 'Neu', datum: '2026-03-05', zeit: null, episode: 1, german: 1 },
    { key: 'k3', serie_id: 'S2', titel: 'Neu', datum: '2026-03-12', zeit: null, episode: 2, german: 1 },
    { key: 'k4', serie_id: 'S3', titel: 'Ohne Eins', datum: '2026-03-02', zeit: '09:30', episode: 7, german: 1 },
    { key: 'k5', serie_id: null, titel: '', datum: null, zeit: null, episode: null, german: 1 },
    { key: 'k6', serie_id: 'S4', titel: 'Allein', datum: '2026-03-20', zeit: null, episode: 1, german: 1 },
    { key: 'k7', serie_id: 'S0', titel: 'Null', datum: '2026-03-25', zeit: null, episode: 1, german: 1 },
    { key: 'k8', serie_id: 'S4', titel: 'Allein', datum: '2026-03-28', zeit: null, episode: 2, german: 1 },
  ], 'nur das Anhängsel „(Deutsch)“ am Ende fällt (Groß-/Kleinschreibung und Leerraum egal), fehlende Angaben werden null, fehlender Titel leer')
  assert.deepEqual(abfrage('select titel_id, seit from historie order by titel_id'), [
    { titel_id: 1, seit: '2026-02-01' },
    { titel_id: 3, seit: '2026-02-03' },
    { titel_id: 10, seit: '2026-02-04' },
  ], 'Historie nur für Titel im Bestand, auch für solche ohne Synchro')

  // 3. Fragen.
  assert.equal(
    laufe('--frage', 'slots'),
    'deutsche Crunchyroll-Slots, deren Serie im Bestand keinen deutschen Weg hat: 5\n' +
      '  null    (null, 1 Folgen)\n' +
      '  2026-03-02  Ohne Eins  (S3, 1 Folgen)\n' +
      '  2026-03-05  Neu  (S2, 2 Folgen)\n' +
      '  2026-03-20  Allein  (S4, 2 Folgen)\n' +
      '  2026-03-25  Null  (S0, 1 Folgen)\n' +
      '\n… darunter ganz ohne Weg (kein Stream, der die Serie nennt): 3\n' +
      '  null    (null, 1 Folgen)\n' +
      '  2026-03-20  Allein  (S4, 2 Folgen)\n' +
      '  2026-03-25  Null  (S0, 1 Folgen)\n',
    'S1 hat einen deutschen Crunchyroll-Weg; S3 nur einen ohne Synchro, S2 nur einen deutschen bei Prime (zählt nicht), S4 und der Slot ohne Kennung gar keinen; Sortierung nach frühestem Datum (S3 vor S2), Zahl der Folgen je Serie',
  )
  assert.equal(
    laufe('--frage', 'ohne-stream'),
    'Titel ohne jeden Weg (erste 20 von …): 5\n  1  Alpha\n  2  Beta\n  4  4\n  11  Ohne Zwei\n  12  12\n',
    'Titel, bei denen irgendein Weg ohne Adresse oder gar keiner da ist (Alpha wegen des Netflix-Wegs ohne Adresse)',
  )
  assert.equal(laufe('--frage', 'dub'), 'deutsche Streams: 2\n', 'zwei Wege mit dub = 1')
  assert.equal(laufe('--frage', 'unbekannt'), '', 'unbekannte Frage: keine Ausgabe')

  // 4. Wiederholung baut neu auf, statt zu verdoppeln.
  assert.equal(laufe(), gebaut, 'zweiter Lauf: gleiche Zähler (Tabellen werden vorher gelöscht)')

  // 5. Grenzen der Ausgabe: 14 Serien ohne jeden Weg zeigen je Liste zwölf Zeilen, 22 Titel ohne Weg zeigen zwanzig.
  schreibe(['public', 'data', 'titles.json'], { titles: Array.from({ length: 22 }, (_, i) => ({ id: 100 + i, titleDe: `T${100 + i}` })) })
  schreibe(['public', 'data', 'ohne-synchro.json'], [])
  schreibe(['data', 'crunchyroll.json'], { german: Object.fromEntries(Array.from({ length: 14 }, (_, i) => [`s${i}`, { seriesId: `Z${i}`, rawTitle: `Z${i}`, earliest: { date: `2026-05-${String(i + 10)}` } }])) })
  laufe()
  const slots = laufe('--frage', 'slots').split('\n')
  assert.equal(slots[0], 'deutsche Crunchyroll-Slots, deren Serie im Bestand keinen deutschen Weg hat: 14')
  assert.deepEqual(slots.slice(1, 13), Array.from({ length: 12 }, (_, i) => `  2026-05-${i + 10}  Z${i}  (Z${i}, 1 Folgen)`), 'erste Liste: genau die zwölf frühesten')
  assert.equal(slots[13], '', 'danach die Leerzeile vor der zweiten Liste')
  assert.equal(slots[14], '… darunter ganz ohne Weg (kein Stream, der die Serie nennt): 14')
  assert.equal(slots.slice(15, -1).length, 12, 'zweite Liste: ebenfalls zwölf Zeilen')
  const ohneWeg = laufe('--frage', 'ohne-stream').split('\n')
  assert.equal(ohneWeg[0], 'Titel ohne jeden Weg (erste 20 von …): 20', 'höchstens zwanzig')
  assert.equal(ohneWeg.length, 22, 'Kopfzeile, zwanzig Titel, Zeilenende')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('bestand-db.test: ok (Zähler, Tabelleninhalt, Löcher, drei Fragen, Wiederholung)')
