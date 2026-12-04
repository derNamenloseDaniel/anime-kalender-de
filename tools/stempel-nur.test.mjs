// Test für tools/stempel-nur.mjs mit verkleinerten Texten aus zwei echten Bestandsbau-Commits:
// 119d89f13e (29.11.2026 10:18, nur Stempel) und 42144c8316 (08:22, dazu empfehlung.json pool 1518 → 1519).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { aenderungenAusGit, aenderungNurStempel, letzte20Uhr, meldung, nurStempel } from './stempel-nur.mjs'

// Feste Uhr für die Tagesstempel-Grenze: letzter 20-Uhr-Zeitpunkt (Berlin, Winter = UTC+1) ist 28.11. 19:00 UTC.
const JETZT = new Date('2026-11-29T10:30:00.000Z')
const meta = (zeit, titel = 2927) => `{\n  "generatedAt": "${zeit}",\n  "titleCount": ${titel}\n}\n`
const eingabe = (a, b) => JSON.stringify({ stand: { 'crunchyroll-neu': a, 'tv-programm': b, motn: '2026-11-28T23:58:52.673Z' }, zurueck: [] }, null, 2)
const gesund = (run, anzahl) => JSON.stringify({ vorfaelle: { lastOk: run, lastRun: run, lastCount: anzahl } }, null, 2)
const zeile = (zeit, lauf, basis, titel, delta) => JSON.stringify({ zeitpunkt: zeit, lauf: 'Bestand', laufId: lauf, basis, titel, mitUrteil: 2354, delta })
const NULL = { titel: 0, verweise: 0, mitUrteil: 0 }
const vorfaelle = (stand, namen, wann = stand) => `Stand: ${stand} · ${namen.length} Vorfälle\n\n${namen.map((n) => `| ${wann} | crunchyroll | ${n} |`).join('\n')}\n`

test('echter Fall 119d89f13e: alle fünf Dateien nur Stempel', () => {
  const r = nurStempel([
    { pfad: 'public/data/meta.json', alt: meta('2026-11-29T09:10:19.333Z'), neu: meta('2026-11-29T10:09:15.090Z') },
    { pfad: 'public/data/eingabe-stand.json', alt: eingabe('2026-11-29T09:01:34.349Z', '2026-11-29T09:01:57.473Z'), neu: eingabe('2026-11-29T10:01:16.336Z', '2026-11-29T10:01:31.050Z') },
    { pfad: 'data/source-health.json', alt: gesund('2026-11-29T09:09:46.666Z', 4), neu: gesund('2026-11-29T10:08:43.526Z', 4) },
    { pfad: 'data/bestand-historie.jsonl', alt: `${zeile('a', '1', 'x', 2927, { ...NULL, mitUrteil: 1 })}\n`, neu: `${zeile('a', '1', 'x', 2927, { ...NULL, mitUrteil: 1 })}\n${zeile('b', '2', 'y', 2927, NULL)}\n` },
    { pfad: 'daniel-zum-abarbeiten/listen/17-vorfaelle.md', alt: vorfaelle('2026-11-29 09:09', ['G1', 'G2'], '2026-11-29 09:01'), neu: vorfaelle('2026-11-29 10:08', ['G2', 'G1'], '2026-11-29 09:01') },
  ], JETZT)
  assert.deepEqual(r, { ja: true, echt: [], faellig: [], anzahl: 5 })
})

test('echter Fall 42144c8316: eine echte Änderung (empfehlung.json) macht den Commit nötig', () => {
  const r = nurStempel([
    { pfad: 'public/data/meta.json', alt: meta('2026-11-29T07:11:29.451Z'), neu: meta('2026-11-29T08:13:33.068Z') },
    { pfad: 'public/data/empfehlung.json', alt: '{"pool":1518}', neu: '{"pool":1519}' },
  ], JETZT)
  assert.equal(r.ja, false)
  assert.deepEqual(r.echt, ['public/data/empfehlung.json'])
})

test('meta.json: andere Zahl neben dem Stempel ist echt', () => {
  assert.equal(aenderungNurStempel({ pfad: 'public/data/meta.json', alt: meta('2026-11-29T09:10:19.333Z'), neu: meta('2026-11-29T10:09:15.090Z', 2928) }), false)
})

test('eingabe-stand.json: neuer Schlüssel ist echt, nur neue Zeiten sind Stempel', () => {
  const alt = eingabe('2026-11-29T09:01:34.349Z', '2026-11-29T09:01:57.473Z')
  const neu = JSON.parse(eingabe('2026-11-29T10:01:34.349Z', '2026-11-29T10:01:57.473Z'))
  neu.stand.neu = '2026-11-29T10:01:57.473Z'
  assert.equal(aenderungNurStempel({ pfad: 'public/data/eingabe-stand.json', alt, neu: JSON.stringify(neu, null, 2) }), false)
})

test('source-health.json: lastCount ändert sich = echt, nur lastRun/lastOk = Stempel', () => {
  const alt = gesund('2026-11-29T09:09:46.666Z', 4)
  assert.equal(aenderungNurStempel({ pfad: 'data/source-health.json', alt, neu: gesund('2026-11-29T10:08:43.526Z', 4) }), true)
  assert.equal(aenderungNurStempel({ pfad: 'data/source-health.json', alt, neu: gesund('2026-11-29T10:08:43.526Z', 0) }), false)
})

const gesundPfad = 'data/source-health.json'
test('lastCount: 279 → 280 ist Rauschen, 280 → 0 und 0 → 5 sind echt (Wache „grün aber leer“)', () => {
  const z = (a, b) => aenderungNurStempel({ pfad: gesundPfad, alt: gesund('2026-11-29T09:00:00.000Z', a), neu: gesund('2026-11-29T10:00:00.000Z', b) })
  assert.equal(z(279, 280), true)
  assert.equal(z(280, 0), false)
  assert.equal(z(0, 5), false)
  assert.equal(z(0, 0), true)
})

test('geholtAm: crunchyroll-woche, tv-programm und crunchyroll-neu sind Stempel, adn-katalog-stand nicht (ein Programm liest ihn)', () => {
  const datei = (zeit, rest) => JSON.stringify({ geholtAm: zeit, rest })
  for (const pfad of ['data/crunchyroll-woche.json', 'data/tv-programm.json', 'data/crunchyroll-neu.json']) {
    assert.equal(aenderungNurStempel({ pfad, alt: datei('2026-11-29T09:00:00.000Z', 1), neu: datei('2026-11-29T10:00:00.000Z', 1) }), true, pfad)
    assert.equal(aenderungNurStempel({ pfad, alt: datei('2026-11-29T09:00:00.000Z', 1), neu: datei('2026-11-29T10:00:00.000Z', 2) }), false, pfad)
  }
  assert.equal(aenderungNurStempel({ pfad: 'data/adn-katalog-stand.json', alt: '{"22":"2026-11-29T09:00:00.000Z"}', neu: '{"22":"2026-11-29T10:00:00.000Z"}' }), false)
})

test('crunchyroll-neu: neue Folge, andere Felder oder ein zweiter Stempel unter anderem Schlüssel bleiben echte Änderungen', () => {
  const pfad = 'data/crunchyroll-neu.json'
  const folge = (n, extra = {}) => ({ serieId: 'G1', nummer: n, gesehenAm: '2026-12-04', ...extra })
  const datei = (zeit, folgen) => JSON.stringify({ geholtAm: zeit, folgen })
  const alt = datei('2026-12-04T10:01:26.352Z', [folge(1)])
  assert.equal(aenderungNurStempel({ pfad, alt, neu: datei('2026-12-04T11:01:38.285Z', [folge(1)]) }), true)
  assert.equal(aenderungNurStempel({ pfad, alt, neu: datei('2026-12-04T11:01:38.285Z', [folge(1), folge(2)]) }), false)
  assert.equal(aenderungNurStempel({ pfad, alt, neu: datei('2026-12-04T11:01:38.285Z', [folge(1, { verfuegbarAb: '2026-12-04T09:00:00.000Z' })]) }), false)
  // Nur `geholtAm` ist Stempel: ein ISO-Wert unter anderem Schlüssel (hier `verfuegbarAb`) zählt als Inhalt.
  const mitAb = (ab) => datei('2026-12-04T10:00:00.000Z', [folge(1, { verfuegbarAb: ab })])
  assert.equal(aenderungNurStempel({ pfad, alt: mitAb('2026-12-04T09:00:00.000Z'), neu: mitAb('2026-12-04T09:30:00.000Z') }), false)
})

test('12-verpasste-termine.md: nur die Zeile „Stand:“ ist ein Stempel', () => {
  const pfad = 'daniel-zum-abarbeiten/listen/12-verpasste-termine.md'
  const text = (stand, zeile = '| a |') => `# Verpasste Termine\n\nStand: ${stand} · 0 offen, 16 nachgeholt\n\n${zeile}\n`
  assert.equal(aenderungNurStempel({ pfad, alt: text('2026-12-03 14:02'), neu: text('2026-12-03 15:02') }), true)
  assert.equal(aenderungNurStempel({ pfad, alt: text('2026-12-03 14:02'), neu: text('2026-12-03 15:02', '| b |') }), false)
})

test('unbekannter Pfad ist echt, auch neben Stempeln', () => {
  const r = nurStempel([
    { pfad: 'public/data/meta.json', alt: meta('2026-11-29T09:10:19.333Z'), neu: meta('2026-11-29T10:09:15.090Z') },
    { pfad: 'data/irgendwas.json', alt: '{"a":1}', neu: '{"a":2}' },
  ], JETZT)
  assert.deepEqual([r.ja, r.echt], [false, ['data/irgendwas.json']])
})

test('letzte20Uhr: vor und nach 20 Uhr Berlin, Winter- und Sommerzeit', () => {
  assert.equal(letzte20Uhr(new Date('2026-11-29T10:30:00Z')).toISOString(), '2026-11-28T19:00:00.000Z')
  assert.equal(letzte20Uhr(new Date('2026-11-29T18:59:59Z')).toISOString(), '2026-11-28T19:00:00.000Z')
  assert.equal(letzte20Uhr(new Date('2026-11-29T19:00:00Z')).toISOString(), '2026-11-29T19:00:00.000Z')
  assert.equal(letzte20Uhr(new Date('2026-07-10T17:59:00Z')).toISOString(), '2026-07-09T18:00:00.000Z')
})

test('Tagesstempel: lastOk im Repo älter als der letzte 20-Uhr-Zeitpunkt = Commit, sonst nicht; nur berührte Quellen zählen', () => {
  const fall = (altOk, jetzt = JETZT) => nurStempel([{ pfad: gesundPfad, alt: gesund(altOk, 280), neu: gesund('2026-11-29T10:00:00.000Z', 280) }], jetzt)
  // Grenze = 2026-11-28T19:00Z: eine Minute davor fällig, eine Minute danach nicht.
  assert.deepEqual([fall('2026-11-28T18:59:00.000Z').ja, fall('2026-11-28T18:59:00.000Z').faellig], [false, ['vorfaelle']])
  assert.equal(fall('2026-11-28T19:00:00.000Z').ja, true) // genau auf der Grenze: nicht älter, also nicht fällig
  assert.equal(fall('2026-11-28T19:01:00.000Z').ja, true)
  // Nach 20 Uhr rückt die Grenze auf heute: der Lauf von 19:59 UTC (20:59 Berlin) schreibt den Stempel von 10:00 UTC fest.
  assert.equal(fall('2026-11-29T10:00:00.000Z', new Date('2026-11-29T19:59:00Z')).ja, true)
  assert.equal(fall('2026-11-29T09:00:00.000Z', new Date('2026-11-29T19:59:00Z')).ja, false)
  // Eine unberührte Quelle mit altem lastOk löst nichts aus; nur die berührte (frisches lastOk im Repo) zählt.
  const q = (ok) => ({ lastOk: ok, lastRun: ok, lastCount: 3 })
  const alt = JSON.stringify({ stumm: q('2026-11-01T00:00:00.000Z'), lebt: q('2026-11-29T09:00:00.000Z') })
  const neuText = JSON.stringify({ stumm: q('2026-11-01T00:00:00.000Z'), lebt: q('2026-11-29T10:00:00.000Z') })
  assert.deepEqual(nurStempel([{ pfad: gesundPfad, alt, neu: neuText }], JETZT).faellig, [])
  // Fehlendes oder unlesbares lastOk im Repo gilt als alt: im Zweifel fällig, nie still verworfen.
  // (Nur lastRun ändert sich; lastOk fehlt oder ist in alt und neu gleich unlesbar, damit der Fall überhaupt „nur Stempel“ ist.)
  const ohneOk = (ok) =>
    nurStempel([{ pfad: gesundPfad, alt: JSON.stringify({ q: { ...ok, lastRun: '2026-11-29T09:00:00.000Z', lastCount: 3 } }), neu: JSON.stringify({ q: { ...ok, lastRun: '2026-11-29T10:00:00.000Z', lastCount: 3 } }) }], JETZT)
  assert.deepEqual(ohneOk({}).faellig, ['q'])
  assert.deepEqual(ohneOk({ lastOk: 'kaputt' }).faellig, ['q'])
  assert.match(meldung({ ja: false, echt: [], faellig: ['x', 'y'], anzahl: 1 }), /^Nur Zeitstempel, aber Tagesstempel fällig .*: x, y$/)
})

test('bestand-historie.jsonl: neue Zahl, Delta ungleich null, geänderte alte Zeile oder keine neue Zeile = echt', () => {
  const alt = `${zeile('a', '1', 'x', 2927, NULL)}\n`
  const fall = (neu) => aenderungNurStempel({ pfad: 'data/bestand-historie.jsonl', alt, neu })
  assert.equal(fall(`${alt}${zeile('b', '2', 'y', 2927, NULL)}\n`), true)
  assert.equal(fall(`${alt}${zeile('b', '2', 'y', 2928, NULL)}\n`), false)
  assert.equal(fall(`${alt}${zeile('b', '2', 'y', 2927, { ...NULL, titel: -1 })}\n`), false)
  assert.equal(fall(`${zeile('a', '1', 'x', 2926, NULL)}\n${zeile('b', '2', 'y', 2927, NULL)}\n`), false)
  assert.equal(fall(alt), false)
})

test('17-vorfaelle.md: gleiche Vorfallzeile mit neuer Wann-Zeit ist eine neue Meldung (echt), sonst würde der Worker sie nach dem Lauf löschen', () => {
  const pfad = 'daniel-zum-abarbeiten/listen/17-vorfaelle.md'
  assert.equal(aenderungNurStempel({ pfad, alt: vorfaelle('2026-11-29 09:09', ['G1'], '2026-11-29 09:01'), neu: vorfaelle('2026-11-29 10:08', ['G1'], '2026-11-29 10:01') }), false)
  assert.equal(aenderungNurStempel({ pfad, alt: vorfaelle('2026-11-29 09:09', ['G1'], '2026-11-29 09:01'), neu: vorfaelle('2026-11-29 10:08', ['G1'], '2026-11-29 09:01') }), true)
})

test('meta.json: ein Wert mit Anhang hinter dem ISO-Stempel ist keiner', () => {
  const pfad = 'public/data/meta.json'
  assert.equal(aenderungNurStempel({ pfad, alt: meta('2026-11-29T09:10:19.333Z'), neu: meta('2026-11-29T10:09:15.090Z x') }), false)
  assert.equal(aenderungNurStempel({ pfad, alt: meta('2026-11-29T09:10:19.333Z'), neu: meta('x 2026-11-29T10:09:15.090Z') }), false)
})

test('17-vorfaelle.md: ein neuer Vorfall ist echt', () => {
  const pfad = 'daniel-zum-abarbeiten/listen/17-vorfaelle.md'
  assert.equal(aenderungNurStempel({ pfad, alt: vorfaelle('2026-11-29 09:01', ['G1']), neu: vorfaelle('2026-11-29 10:01', ['G1', 'G2']) }), false)
})

test('aenderungenAusGit: liest nur geänderte Pfade mit Regel (HEAD gegen Index), neue und fremde Dateien bleiben ohne Text', () => {
  const gelesen = []
  const git = () =>
    'M\0public/data/meta.json\0A\0public/data/meta-neu.json\0M\0public/data/titles.json\0D\0data/source-health.json\0M\0data/bestand-historie.jsonl\0M\0daniel-zum-abarbeiten/listen/17-vorfaelle.md\0'
  const lesen = (ref) => {
    gelesen.push(ref)
    return ref.startsWith('HEAD:') ? meta('2026-11-29T09:10:19.333Z') : meta('2026-11-29T10:09:15.090Z')
  }
  const liste = aenderungenAusGit(git, lesen)
  assert.deepEqual(gelesen, [
    'HEAD:public/data/meta.json',
    ':public/data/meta.json',
    'HEAD:data/bestand-historie.jsonl',
    ':data/bestand-historie.jsonl',
    'HEAD:daniel-zum-abarbeiten/listen/17-vorfaelle.md',
    ':daniel-zum-abarbeiten/listen/17-vorfaelle.md',
  ])
  assert.deepEqual(liste.map((a) => [a.pfad, a.alt !== null]), [
    ['public/data/meta.json', true],
    ['public/data/meta-neu.json', false],
    ['public/data/titles.json', false],
    ['data/source-health.json', false],
    ['data/bestand-historie.jsonl', true],
    ['daniel-zum-abarbeiten/listen/17-vorfaelle.md', true],
  ])
  assert.deepEqual(nurStempel(liste, JETZT).echt, ['public/data/meta-neu.json', 'public/data/titles.json', 'data/source-health.json', 'data/bestand-historie.jsonl', 'daniel-zum-abarbeiten/listen/17-vorfaelle.md'])
})

test('JSON-Regeln: Stempel in Listen zählen, ein Nicht-Stempel unter lastRun und ein anderer Zeitwert (leerSeit) sind echt', () => {
  const eingabeListe = (z) => JSON.stringify({ stand: {}, zurueck: [z] })
  assert.equal(aenderungNurStempel({ pfad: 'public/data/eingabe-stand.json', alt: eingabeListe('2026-11-29T09:01:34.349Z'), neu: eingabeListe('2026-11-29T10:01:34.349Z') }), true)
  const quelle = (lauf, leer) => JSON.stringify({ q: [{ lastRun: lauf, leerSeit: leer }] })
  const pfad = 'data/source-health.json'
  assert.equal(aenderungNurStempel({ pfad, alt: quelle('2026-11-29T09:00:00.000Z', 'a'), neu: quelle('2026-11-29T10:00:00.000Z', 'a') }), true)
  assert.equal(aenderungNurStempel({ pfad, alt: quelle('2026-11-29T09:00:00.000Z', '2026-11-28T02:38:16.090Z'), neu: quelle('2026-11-29T09:00:00.000Z', '2026-11-29T02:38:16.090Z') }), false)
  assert.equal(aenderungNurStempel({ pfad, alt: quelle('gesperrt (HTTP 403)', 'a'), neu: quelle('gesperrt (HTTP 429)', 'a') }), false)
})

test('source-health.json: nur lastError, gesperrt oder leerSeit ändert sich = echt (eine Störung darf nie als Stempel verworfen werden)', () => {
  const eintrag = (zusatz) => JSON.stringify({ q: { lastOk: '2026-11-29T09:00:00.000Z', lastRun: '2026-11-29T09:00:00.000Z', lastCount: 3, ...zusatz } })
  const fall = (a, b) => aenderungNurStempel({ pfad: gesundPfad, alt: eintrag(a), neu: eintrag(b) })
  assert.equal(fall({}, { lastError: 'HTTP 500' }), false)
  assert.equal(fall({ lastError: 'HTTP 500' }, { lastError: 'HTTP 503' }), false)
  // Die Maske greift nur bei ISO-Werten: erst ein Zeitwert unter lastError/leerSeit/gesperrt zeigt, ob der Schlüssel fälschlich in JSON_STEMPEL steht.
  assert.equal(fall({ lastError: '2026-11-29T09:00:00.000Z' }, { lastError: '2026-11-29T10:00:00.000Z' }), false)
  assert.equal(fall({ gesperrt: '2026-11-29T09:00:00.000Z' }, { gesperrt: '2026-11-29T10:00:00.000Z' }), false)
  assert.equal(fall({}, { gesperrt: true }), false)
  assert.equal(fall({ leerSeit: '2026-11-28T02:38:16.090Z' }, { leerSeit: '2026-11-29T02:38:16.090Z' }), false)
  assert.equal(fall({}, {}), true)
})

test('Logzeile: bei echter Änderung die ersten fünf Pfade und die Restzahl', () => {
  assert.equal(meldung({ ja: true, echt: [], anzahl: 5 }), 'Nur Zeitstempel in 5 Datei(en).')
  assert.equal(meldung({ ja: false, echt: ['a', 'b'], anzahl: 3 }), 'Echte Änderung: a, b')
  assert.equal(meldung({ ja: false, echt: ['a', 'b', 'c', 'd', 'e'], anzahl: 5 }), 'Echte Änderung: a, b, c, d, e')
  assert.equal(meldung({ ja: false, echt: ['a', 'b', 'c', 'd', 'e', 'f', 'g'], anzahl: 9 }), 'Echte Änderung: a, b, c, d, e (+2)')
})

// Prozesstest gegen echtes git im Wegwerf-Repo: Exit 0 nur bei reinem Stempel, 1 bei echter Änderung und bei Fehler (kein Repo).
test('Aufruf als Werkzeug: Exit-Code im echten Repo und ohne Repo', () => {
  const skript = fileURLToPath(new URL('./stempel-nur.mjs', import.meta.url))
  const lauf = (cwd) => spawnSync(process.execPath, [skript], { cwd, encoding: 'utf8', timeout: 60000 })
  const git = (cwd, ...args) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', timeout: 60000 }).status, 0)
  const ordner = mkdtempSync(join(tmpdir(), 'stempel-'))
  try {
    git(ordner, 'init', '-q')
    mkdirSync(join(ordner, 'public/data'), { recursive: true })
    writeFileSync(join(ordner, 'public/data/meta.json'), meta('2026-11-29T09:10:19.333Z'))
    writeFileSync(join(ordner, 'public/data/empfehlung.json'), '{"pool":1518}')
    git(ordner, 'add', '-A')
    git(ordner, 'commit', '-q', '-m', 'start')
    writeFileSync(join(ordner, 'public/data/meta.json'), meta('2026-11-29T10:09:15.090Z'))
    git(ordner, 'add', '-A')
    const nur = lauf(ordner)
    assert.equal(nur.status, 0, nur.stdout)
    assert.match(nur.stdout, /^Nur Zeitstempel in 1 Datei\(en\)\./)
    writeFileSync(join(ordner, 'public/data/empfehlung.json'), '{"pool":1519}')
    git(ordner, 'add', '-A')
    const echt = lauf(ordner)
    assert.equal(echt.status, 1)
    assert.match(echt.stdout, /^Echte Änderung: public\/data\/empfehlung\.json/)
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
  const keinRepo = mkdtempSync(join(tmpdir(), 'stempel-leer-'))
  try {
    const r = lauf(keinRepo)
    assert.equal(r.status, 1)
    assert.match(r.stdout, /Stempelprüfung nicht möglich/)
  } finally {
    rmSync(keinRepo, { recursive: true, force: true })
  }
})

test('Zweifel ist echt: abruf-stempel.json (steuert den nächsten Abruf), neue Datei, gelöschte Datei, kaputtes JSON, leerer Commit', () => {
  const t = '{"urteile":"2026-11-29T07:11:00.307Z"}'
  assert.equal(aenderungNurStempel({ pfad: 'data/abruf-stempel.json', alt: t, neu: '{"urteile":"2026-11-29T13:11:00.307Z"}' }), false)
  assert.equal(aenderungNurStempel({ pfad: 'public/data/meta.json', alt: null, neu: meta('2026-11-29T10:09:15.090Z') }), false)
  assert.equal(aenderungNurStempel({ pfad: 'public/data/meta.json', alt: meta('2026-11-29T10:09:15.090Z'), neu: null }), false)
  assert.equal(aenderungNurStempel({ pfad: 'public/data/meta.json', alt: meta('2026-11-29T10:09:15.090Z'), neu: '{kaputt' }), false)
  assert.equal(nurStempel([], JETZT).ja, false)
})
