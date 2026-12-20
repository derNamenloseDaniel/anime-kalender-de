/**
 * Test für die lokale Datenbilanz ohne `data/cache` (tools/pr-datenbilanz-lokal.mjs, `--basis-ordner/--kopf-ordner` in tools/pr-datenbilanz.mjs).
 * Erwartete Werte stehen als Literal im Test. Prozess mit echtem git im Wegwerf-Repo; die Ablagen werden von Hand gelegt (kein bau-vergleich-Lauf).
 * Aufruf: node tools/pr-datenbilanz-lokal.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ladeAusAblage, lokaleZeilen, pruefeAblage } from './pr-datenbilanz-lokal.mjs'
import { messeBilanz } from './pr-datenbilanz-messen.mjs'

const titel = (id, extra = {}) => ({
  id,
  slug: `titel-${id}`,
  titleRomaji: `Romaji ${id}`,
  streams: [{ platform: 'netflix', url: `https://n/${id}`, dub: true, dubRanges: [] }],
  watchLinks: [{ name: 'Amazon', url: `https://a/${id}`, kind: 'buy' }],
  dubConfidence: 'high',
  hasVoices: true,
  deErstausgabe: { von: '2003-01-08', bis: '2003-04-02', synchro: true },
  ...extra,
})

const wurzel = mkdtempSync(join(tmpdir(), 'datenbilanz-lokal-test-'))
const schreibe = (pfad, inhalt) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
const ablage = (name, dateien, protokoll = 'exit 0\n') => {
  schreibe(`${name}/_protokoll.txt`, protokoll)
  for (const [datei, inhalt] of Object.entries(dateien)) schreibe(`${name}/public/data/${datei}`, inhalt)
}

try {
  // ── Reine Funktionen ───────────────────────────────────────────────────────
  // Basis-Commit (committeter Stand): zwei Titel, keine events.json.
  const committet = { 'public/data/titles.json': JSON.stringify([titel(1), titel(2)]), 'public/data/releases.json': '[]' }
  const liesBasis = (pfad) => committet[pfad] ?? null
  ablage('leer', {})
  const leer = ladeAusAblage(join(wurzel, 'leer'), liesBasis)
  assert.deepEqual(leer.herkunft, { 'titles.json': 'basis', 'events.json': 'fehlt', 'releases.json': 'basis' }, 'Ablage ohne Dateien: Stand der Basis, events.json fehlt überall')
  assert.equal(leer.stand.size, 2, 'zwei Titel aus dem Basis-Commit')

  ablage('kopf', { 'titles.json': [titel(1, { watchLinks: [] }), titel(2), titel(3)], 'events.json': [{ titleId: 2, id: 'r2@2026-12-30', date: '2026-12-30' }] })
  const kopf = ladeAusAblage(join(wurzel, 'kopf'), liesBasis)
  assert.deepEqual(kopf.herkunft, { 'titles.json': 'ablage', 'events.json': 'ablage', 'releases.json': 'basis' })
  const bilanz = messeBilanz(leer.stand, kopf.stand)
  assert.deepEqual(
    bilanz.map((r) => [r.id, Object.keys(r.arten).join('+')]),
    [[1, 'weg'], [2, 'termin'], [3, 'titel']],
    'Titel 1 verliert den Händler-Weg, 2 bekommt einen Termin, 3 ist neu',
  )

  assert.throws(() => pruefeAblage(join(wurzel, 'gibt-es-nicht')), /kein Bauprotokoll/)
  ablage('rot', {}, 'exit 1\nfehler\n')
  assert.throws(() => pruefeAblage(join(wurzel, 'rot')), /gescheitert/)
  pruefeAblage(join(wurzel, 'kopf'))

  // Jede ausgelassene Quelle steht als Zeile.
  const zeilen = lokaleZeilen({ herkunftBasis: leer.herkunft, herkunftKopf: kopf.herkunft, mitKatalog: false })
  assert.equal(zeilen.length, 6, 'Kopfzeile, drei feste Auslassungen, Katalog, events.json der Basis')
  assert.ok(zeilen[0].startsWith('**Lokal gemessen (kein `data/cache`)'))
  assert.ok(zeilen.some((z) => z.startsWith('- Nicht gemessen: PR-Kommentare')))
  assert.ok(zeilen.some((z) => z.startsWith('- Nicht gemessen: Fracht der Fahrt')))
  assert.ok(zeilen.some((z) => z.startsWith('- Nicht gemessen: Katalogpfad')))
  assert.ok(zeilen.includes('- Nicht gemessen: events.json (Basis) — weder in der Bau-Ablage noch im Basis-Commit; als leer gewertet.'))
  assert.ok(!zeilen.some((z) => z.includes('(Kopf)')), 'im Kopf steht events.json in der Ablage')
  assert.equal(lokaleZeilen({ herkunftBasis: kopf.herkunft, herkunftKopf: kopf.herkunft, mitKatalog: true }).length, 4, 'mit Katalog und ohne fehlende Datei nur die vier festen Zeilen')
  assert.ok(
    lokaleZeilen({ herkunftBasis: kopf.herkunft, herkunftKopf: leer.herkunft, mitKatalog: true }).includes('- Nicht gemessen: events.json (Kopf) — weder in der Bau-Ablage noch im Basis-Commit; als leer gewertet.'),
    'fehlt eine Datei nur im Kopf, steht sie mit (Kopf) da',
  )

  // ── Prozess: dasselbe Ergebnis wie die Kette, ohne Cache ───────────────────
  const skript = join(dirname(fileURLToPath(import.meta.url)), 'pr-datenbilanz.mjs')
  const git = (...a) => {
    const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
    assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
  }
  const lauf = (text, args, basisRef = 'HEAD') => {
    schreibe('pr-text.md', text)
    const r = spawnSync(process.execPath, [skript, '--basis-ref', basisRef, '--text', join(wurzel, 'pr-text.md'), ...args], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
    return { status: r.status, aus: r.stdout + r.stderr }
  }
  schreibe('public/data/titles.json', [titel(1), titel(2)])
  schreibe('public/data/releases.json', [])
  git('init', '-q')
  git('add', 'public')
  git('commit', '-q', '-m', 'basis')
  const lokal = ['--basis-ordner', join(wurzel, 'leer'), '--kopf-ordner', join(wurzel, 'kopf')]

  const rot = lauf('Keine Angaben', lokal)
  assert.equal(rot.status, 1, rot.aus)
  assert.ok(rot.aus.includes('## Datenbilanz gegen die Basis (lokal: Bau der Basis auf Ersatz-Cache)'), rot.aus)
  assert.ok(rot.aus.includes('**Summe:** 3 geänderte Titel (termin 1, weg 1, sprache 0, titel 1); erklärt 0, **unerklärt 3**.'), rot.aus)
  assert.ok(rot.aus.includes('- Nicht gemessen: Katalogpfad') && rot.aus.includes('- Nicht gemessen: events.json (Basis)'), rot.aus)
  assert.ok(rot.aus.includes('::error::Datenbilanz: 3 Titel'), rot.aus)
  assert.ok(rot.aus.includes('Fahrt-Probe: nicht gelaufen (kein PR-Ereignis).'), 'lokal: Probe nie still')

  const gruen = lauf('Kennungen: 1, 2, 3', lokal)
  assert.equal(gruen.status, 0, gruen.aus)
  assert.ok(gruen.aus.includes('erklärt 3, **unerklärt 0**'), gruen.aus)

  // Dieselbe Änderung über den Weg der Kette (`--pr-dir`, committeter Basis-Stand): gleiche Tabelle. Die Kette liest alle drei Dateien aus git.
  schreibe('public/data/events.json', [])
  git('add', 'public')
  git('commit', '-q', '-m', 'basis mit events')
  schreibe('kette/titles.json', [titel(1, { watchLinks: [] }), titel(2), titel(3)])
  schreibe('kette/events.json', [{ titleId: 2, id: 'r2@2026-12-30', date: '2026-12-30' }])
  schreibe('kette/releases.json', [])
  const kette = lauf('Keine Angaben', ['--pr-dir', join(wurzel, 'kette')])
  const tabelle = (aus) => aus.split('\n').filter((z) => /^\| \d+ /.test(z))
  assert.equal(kette.status, 1, kette.aus)
  assert.deepEqual(tabelle(rot.aus), tabelle(kette.aus), 'lokal und Kette: gleiche Bilanzzeilen')
  assert.deepEqual(tabelle(rot.aus).map((z) => z.split(' | ')[0]), ['| 1', '| 2', '| 3'])

  // Unvollständiges Paar und halbe Ablage brechen ab, kein stilles Grün.
  const einzeln = lauf('x', ['--basis-ordner', join(wurzel, 'leer')])
  assert.ok(einzeln.status !== 0 && einzeln.aus.includes('gehören zusammen'), `nur eine Ablage: ${einzeln.aus}`)
  const kopfRot = lauf('x', ['--basis-ordner', join(wurzel, 'leer'), '--kopf-ordner', join(wurzel, 'rot')])
  assert.ok(kopfRot.status !== 0 && kopfRot.aus.includes('gescheitert'), `Bau des Kopfs rot: ${kopfRot.aus}`)
  const basisRot = lauf('x', ['--basis-ordner', join(wurzel, 'rot'), '--kopf-ordner', join(wurzel, 'kopf')])
  assert.ok(basisRot.status !== 0 && basisRot.aus.includes('gescheitert'), `Bau der Basis rot: ${basisRot.aus}`)
  const ohneText = spawnSync(process.execPath, [skript, '--basis-ref', 'HEAD', '--basis-ordner', join(wurzel, 'leer'), '--kopf-ordner', join(wurzel, 'kopf')], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
  assert.ok(ohneText.status !== 0 && ohneText.stderr.includes('braucht --text'), `ohne --text: ${ohneText.stderr}`)
  const nurSchalter = spawnSync(process.execPath, [skript, '--basis-ref', 'HEAD', '--lokal'], { cwd: wurzel, encoding: 'utf8', timeout: 20000 })
  assert.ok(nurSchalter.status !== 0 && nurSchalter.stderr.includes('braucht --text'), `--lokal ohne --text bricht vor dem Bau ab: ${nurSchalter.stderr}`)

  // Handzeilen: gegen die Merge-Basis, nicht gegen die Spitze von zug. zug hat die Zeile „titleId: 1“ seit dem Abzweigen gestrichen; der PR hat sie nie angefasst.
  schreibe('data/hand.yaml', 'a: 1\ntitleId: 1\n')
  git('add', 'data')
  git('commit', '-q', '-m', 'abzweig')
  git('switch', '-q', '-c', 'zug')
  schreibe('data/hand.yaml', 'a: 1\n')
  git('add', 'data')
  git('commit', '-q', '-m', 'zug streicht die Zeile')
  git('switch', '-q', '-c', 'pr', 'HEAD~1')
  const nachZug = lauf('Keine Angaben', lokal, 'zug')
  assert.equal(nachZug.status, 1, nachZug.aus)
  assert.ok(nachZug.aus.includes('erklärt 0, **unerklärt 3**'), `Zeile von zug erklärt nichts: ${nachZug.aus}`)

  // --kopf-ref: der Kopf muss nicht der ausgecheckte Stand sein (Nachspielen eines PR); seine Handzeile „titleId: 3“ erklärt Titel 3, auch wenn zug ausgecheckt ist.
  schreibe('data/hand.yaml', 'a: 1\ntitleId: 1\ntitleId: 3\n')
  git('add', 'data')
  git('commit', '-q', '-m', 'pr erklärt Titel 3')
  git('switch', '-q', 'zug')
  const mitKopf = lauf('Keine Angaben', ['--kopf-ref', 'pr', ...lokal], 'zug')
  assert.ok(mitKopf.aus.includes('erklärt 1, **unerklärt 2**'), `Handzeile des Kopfs zählt: ${mitKopf.aus}`)
  const ohneKopf = lauf('Keine Angaben', lokal, 'zug')
  assert.ok(ohneKopf.aus.includes('erklärt 0, **unerklärt 3**'), `ohne --kopf-ref gilt der ausgecheckte Stand: ${ohneKopf.aus}`)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('pr-datenbilanz-lokal.test.mjs: ok')
