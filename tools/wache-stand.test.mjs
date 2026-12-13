// Wochenwache nennt ihren Stand (main und zug-Spitze) und zählt Detektiv-Funde gegen die Bekannt-Liste von zug (N-320).
// Teil 1: reine Logik (tools/wache-stand.mjs). Teil 2: der echte Aufrufer (wache-woechentlich.mjs) mit Ersatz-git und Ersatz-Detektiv.
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { legeGhAttrappe } from './gh-attrappe.mjs'
import { bekanntVonZug, ermittleStand, gegenZug, sammelZeile, standText } from './wache-stand.mjs'
import { schalterFest } from './zug-schalter-fest.mjs'

schalterFest(false)

// --- Teil 1: Stand ---
const gitMit = (antworten) => (args) => {
  const a = antworten[args.join(' ')]
  if (a instanceof Error) throw a
  if (a === undefined) throw new Error(`unerwartet: ${args.join(' ')}`)
  return a
}
const alle = { 'rev-parse --short=9 HEAD': 'aaaaaaaaa\n', 'fetch -q origin +zug:refs/remotes/origin/zug': '', 'rev-parse --short=9 origin/zug': 'bbbbbbbbb\n', 'rev-parse --is-shallow-repository': 'false\n', 'rev-list --count HEAD..origin/zug': '7\n' }
assert.deepEqual(ermittleStand(gitMit(alle)), { haupt: 'aaaaaaaaa', zug: 'bbbbbbbbb', voraus: 7 })
assert.deepEqual(ermittleStand(gitMit({ ...alle, 'fetch -q origin +zug:refs/remotes/origin/zug': new Error('Netz') })), { haupt: 'aaaaaaaaa', zug: 'bbbbbbbbb', voraus: 7 }, 'Fetch-Fehler: alter origin/zug zählt weiter')
assert.deepEqual(ermittleStand(gitMit({ ...alle, 'rev-parse --short=9 origin/zug': new Error('kein zug') })), { haupt: 'aaaaaaaaa', zug: null, voraus: null })
assert.deepEqual(ermittleStand(gitMit({ ...alle, 'rev-list --count HEAD..origin/zug': 'x' })), { haupt: 'aaaaaaaaa', zug: 'bbbbbbbbb', voraus: null })
assert.deepEqual(ermittleStand(gitMit({ ...alle, 'rev-list --count HEAD..origin/zug': new Error('rev-list scheitert') })), { haupt: 'aaaaaaaaa', zug: 'bbbbbbbbb', voraus: null }, 'rev-list scheitert: keine Zahl, nicht gleich')
assert.deepEqual(ermittleStand(gitMit({ ...alle, 'rev-list --count HEAD..origin/zug': '' })), { haupt: 'aaaaaaaaa', zug: 'bbbbbbbbb', voraus: null }, 'leere Ausgabe: keine Zahl')
assert.deepEqual(ermittleStand(gitMit({ ...alle, 'rev-parse --is-shallow-repository': 'true\n' })), { haupt: 'aaaaaaaaa', zug: 'bbbbbbbbb', voraus: null }, 'flacher Klon: keine Zahl')
assert.deepEqual(ermittleStand(gitMit({ ...alle, 'rev-parse --is-shallow-repository': new Error('altes git') })), { haupt: 'aaaaaaaaa', zug: 'bbbbbbbbb', voraus: null }, 'Flachheit unbekannt: keine Zahl')
const gemeldet = []
assert.deepEqual(ermittleStand(gitMit({}), (z) => gemeldet.push(z)), { haupt: null, zug: null, voraus: null })
assert.equal(gemeldet.length, 3, 'jeder gescheiterte git-Aufruf (HEAD, fetch, zug) wird gemeldet, nichts bleibt stumm')
assert.match(gemeldet[0], /git rev-parse nicht lesbar \(unerwartet: rev-parse --short=9 HEAD\)/)
const gemeldetZug = []
assert.equal(bekanntVonZug(() => 'kein json', (z) => gemeldetZug.push(z)), null)
assert.equal(gemeldetZug.length, 1)

assert.match(standText({ haupt: 'aaaaaaaaa', zug: 'bbbbbbbbb', voraus: 7 }), /Zahlen aus main aaaaaaaaa, zug-Spitze bbbbbbbbb ist 7 Commits weiter/)
assert.match(standText({ haupt: 'aaaaaaaaa', zug: 'aaaaaaaaa', voraus: 0 }), /main aaaaaaaaa, zug-Spitze aaaaaaaaa \(gleich\)/)
assert.match(standText({ haupt: 'aaaaaaaaa', zug: null, voraus: null }), /zug nicht lesbar/)
assert.match(standText({ haupt: null, zug: null, voraus: null }), /nicht ermittelbar/)

assert.equal(sammelZeile(2, 1, 'Stand: X'), 'Sammelartikel: 2 neue Aussagen, davon 1 offen/unklar [Stand: X]')
assert.equal(sammelZeile(47, 43, standText({ haupt: 'aaaaaaaaa', zug: 'aaaaaaaaa', voraus: 0 })), 'Sammelartikel: 47 neue Aussagen, davon 43 offen/unklar [Stand: main aaaaaaaaa, zug-Spitze aaaaaaaaa (gleich)]')

// --- Teil 1b: gegenZug ---
const bekannt = {
  'DD-02': { 'a-erneuert': { grund: 'belegt', geprueft: '2026-12-10', ablauf: '2027-01-10' }, 'b-alt': { grund: 'belegt', geprueft: '2026-10-01', ablauf: '2026-11-01' } },
  'DD-10': { 'c-bekannt': { grund: 'belegt', geprueft: '2026-12-10', ablauf: '2027-01-10' }, 'd-leer': { grund: '', geprueft: '2026-12-10', ablauf: '2027-01-10' } },
}
const neu = [
  { id: 'DD-10', schluessel: 'c-bekannt', text: 't1' },
  { id: 'DD-10', schluessel: 'c2-bekannt-nicht', text: 't2' },
  { id: 'DD-02', schluessel: 'x-wirklich-neu', text: 't3' },
]
const liste = [
  { art: 'tot', id: 'DD-02', schluessel: 'b-alt' }, // steht auf zug noch: bleibt tot
  { art: 'tot', id: 'DD-02', schluessel: 'gestrichen-auf-zug' }, // fehlt auf zug: erledigt
  { art: 'abgelaufen', id: 'DD-02', schluessel: 'a-erneuert' }, // auf zug erneuert: erledigt
  { art: 'abgelaufen', id: 'DD-02', schluessel: 'b-alt' }, // auf zug noch abgelaufen: bleibt
  { art: 'abgelaufen', id: 'DD-10', schluessel: 'weg-auf-zug' }, // fehlt auf zug: erledigt
  { art: 'unvollstaendig', id: 'DD-10', schluessel: 'c-bekannt' }, // auf zug vollständig: erledigt
  { art: 'unvollstaendig', id: 'DD-10', schluessel: 'd-leer' }, // auf zug noch unvollständig: bleibt
]
const r = gegenZug(neu, liste, bekannt, '2026-12-13')
assert.deepEqual(r.neu.map((n) => n.schluessel), ['c2-bekannt-nicht', 'x-wirklich-neu'])
assert.deepEqual(r.liste.map((b) => `${b.art}:${b.schluessel}`), ['tot:b-alt', 'abgelaufen:b-alt', 'unvollstaendig:d-leer'])
assert.equal(r.abgezogen, 5)
// Grenze: Ablauf genau heute gilt noch als gültig (wie bekanntBefunde: abgelaufen erst bei ablauf < heute).
const grenze = gegenZug([], [{ art: 'abgelaufen', id: 'DD-02', schluessel: 'a-erneuert' }], { 'DD-02': { 'a-erneuert': { grund: 'g', geprueft: '2026-12-01', ablauf: '2026-12-13' } } }, '2026-12-13')
assert.equal(grenze.liste.length, 0)
const grenze2 = gegenZug([], [{ art: 'abgelaufen', id: 'DD-02', schluessel: 'a-erneuert' }], { 'DD-02': { 'a-erneuert': { grund: 'g', geprueft: '2026-12-01', ablauf: '2026-12-12' } } }, '2026-12-13')
assert.equal(grenze2.liste.length, 1)
// Derselbe Schlüssel unter einer anderen Regel ist nicht bekannt (Regel-Id zählt mit).
const andere = gegenZug([{ id: 'DD-02', schluessel: 'c-bekannt', text: 't' }, { id: 'DD-19', schluessel: 'a-erneuert', text: 't' }], [], bekannt, '2026-12-13')
assert.equal(andere.neu.length, 2)
// Ablauf ohne gültiges ISO-Datum gilt nicht als erneuert.
const kaputt = gegenZug([], [{ art: 'abgelaufen', id: 'DD-02', schluessel: 'a-erneuert' }, { art: 'abgelaufen', id: 'DD-02', schluessel: 'k2' }], { 'DD-02': { 'a-erneuert': { grund: 'g', geprueft: '2026-12-01', ablauf: 'später' }, k2: { grund: 'g', geprueft: '2026-12-01', ablauf: '2027-01-01' } } }, '2026-12-13')
assert.deepEqual(kaputt.liste.map((b) => b.schluessel), ['a-erneuert'])
// Kein zug-Stand: nichts wird abgezogen.
const ohne = gegenZug(neu, liste, null, '2026-12-13')
assert.equal(ohne.neu.length, 3)
assert.equal(ohne.liste.length, 7)
assert.equal(ohne.abgezogen, 0)

assert.deepEqual(bekanntVonZug(() => JSON.stringify(bekannt)), bekannt)
assert.equal(bekanntVonZug(() => { throw new Error('x') }), null)
assert.equal(bekanntVonZug(() => 'kein json'), null)

// --- Teil 2: echter Aufrufer ---
const tools = fileURLToPath(new URL('.', import.meta.url))
const dir = mkdtempSync(join(tmpdir(), 'wache-stand-'))
const wurzel = mkdtempSync(join(tmpdir(), 'wache-stand-w-'))
try {
  mkdirSync(join(wurzel, 'tools'))
  for (const f of ['wache-woechentlich.mjs', 'wache-fristen.mjs', 'wache-stand.mjs', 'wache-woechentlich-gh-attrappe.mjs', 'kind-mit-limit.mjs']) copyFileSync(join(tools, f), join(wurzel, 'tools', f))
  const schnell = join(dir, 'schnell.mjs')
  writeFileSync(schnell, 'process.exit(1)\n')
  const gitSkript = join(dir, 'git.mjs')
  writeFileSync(
    gitSkript,
    `const a = process.argv.slice(2).join(' ')
const antw = ${JSON.stringify({ 'rev-parse --short=9 HEAD': 'aaaaaaaaa', 'fetch -q origin +zug:refs/remotes/origin/zug': '', 'rev-parse --short=9 origin/zug': 'bbbbbbbbb', 'rev-parse --is-shallow-repository': 'false', 'rev-list --count HEAD..origin/zug': '7', 'show origin/zug:data/detektiv-bekannt.json': JSON.stringify(bekannt) })}
if (!(a in antw)) process.exit(1)
console.log(antw[a])
`,
  )
  const detektiv = join(dir, 'detektiv.mjs')
  writeFileSync(detektiv, `console.log(${JSON.stringify(JSON.stringify({ neu, liste }))})\n`)
  const env = { ...process.env, ...legeGhAttrappe(dir), WACHE_LIMIT_MS: '5000', WACHE_WIEDERHOLUNG_PAUSE_MS: '0', npm_config_offline: 'true', WACHE_GH_SKRIPT: schnell, WACHE_DETEKTIV_SKRIPT: detektiv }
  const lauf = (zusatz) => {
    const p = spawnSync(process.execPath, [join(wurzel, 'tools', 'wache-woechentlich.mjs'), '--trocken'], { cwd: wurzel, encoding: 'utf8', windowsHide: true, timeout: 60_000, env: { ...env, ...zusatz } })
    assert.equal(p.status, 0, p.stderr)
    return p.stdout
  }
  const mit = lauf({ WACHE_GIT_SKRIPT: gitSkript })
  assert.match(mit, /Stand: Zahlen aus main aaaaaaaaa, zug-Spitze bbbbbbbbb ist 7 Commits weiter/)
  assert.match(mit, /Daten-Detektiv \(weiche Regeln\): 2 neue Schlüssel, Bekannt-Liste: 3 Mängel \(5 schon auf zug entschieden, abgezogen\)/)
  assert.match(mit, /Wochenwache: .*Daten-Detektiv: 2 neue Funde.* \[Stand: Zahlen aus main aaaaaaaaa/)
  // Unauffälliger Lauf (frischer Datensatz, nichts Neues, schon alles auf zug entschieden): die Schlusszeile trägt den Stand.
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  writeFileSync(join(wurzel, 'public', 'data', 'meta.json'), JSON.stringify({ generatedAt: new Date().toISOString() })) // uhr-echt: Datensatz muss frisch sein, das Hauptskript misst gegen die echte Uhr
  writeFileSync(detektiv, `console.log(${JSON.stringify(JSON.stringify({ neu: [neu[0]], liste: [] }))})\n`)
  assert.match(lauf({ WACHE_GIT_SKRIPT: gitSkript, WACHE_GH_SKRIPT: join(wurzel, 'tools', 'wache-woechentlich-gh-attrappe.mjs') }), /Wochenwache: unauffällig \[Stand: Zahlen aus main aaaaaaaaa, zug-Spitze bbbbbbbbb ist 7 Commits weiter/)
  writeFileSync(detektiv, `console.log(${JSON.stringify(JSON.stringify({ neu, liste }))})\n`)
  // Ohne lesbaren Stand (git hängt/fehlt): alles wird gezählt wie bisher, die Meldung sagt es.
  const gitKaputt = join(dir, 'git-kaputt.mjs')
  writeFileSync(gitKaputt, "console.error('fatal: kein Repo\\nzweite Zeile'); process.exit(128)\n")
  const ohneGit = lauf({ WACHE_GIT_SKRIPT: gitKaputt })
  assert.match(ohneGit, /Stand: nicht ermittelbar/)
  assert.match(ohneGit, /^Stand: git rev-parse nicht lesbar \(Command failed: [^\n]*\)$/m, 'der Grund steht im Protokoll, nur die erste Zeile')
  assert.match(ohneGit, /Daten-Detektiv \(weiche Regeln\): 3 neue Schlüssel, Bekannt-Liste: 7 Mängel\n/)
  assert.match(mit, /^Stand: Zahlen aus main aaaaaaaaa/m, 'der Stand steht auch als eigene Zeile im Protokoll')

  // zug-Liste nicht lesbar (git show scheitert), Stand sonst da: alles zählt, das Protokoll sagt es.
  const gitOhneListe = join(dir, 'git-ohne-liste.mjs')
  writeFileSync(gitOhneListe, `const a = process.argv.slice(2).join(' ')\nif (a.startsWith('show ')) { console.error('fatal: path missing\\nzweite Zeile'); process.exit(128) }\nconsole.log({ 'rev-parse --short=9 HEAD': 'aaaaaaaaa', 'rev-parse --short=9 origin/zug': 'bbbbbbbbb', 'rev-parse --is-shallow-repository': 'false', 'rev-list --count HEAD..origin/zug': '7' }[a] ?? '')\n`)
  const ohneListe = lauf({ WACHE_GIT_SKRIPT: gitOhneListe })
  assert.match(ohneListe, /^Stand: Bekannt-Liste von zug nicht lesbar \(Command failed: [^\n]*\)$/m)
  assert.match(ohneListe, /Daten-Detektiv \(weiche Regeln\): 3 neue Schlüssel, Bekannt-Liste: 7 Mängel\n/)

  // Grenze Ablauf = heute: auf zug erneuert (nicht abgelaufen), also kein Mangel mehr; mit Zeitanteil im Vergleich wäre er einer.
  const heute = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin' }).format(new Date()) // uhr-echt: das Hauptskript rechnet mit der echten Uhr, die Fixture muss zu ihr passen
  const gitHeute = join(dir, 'git-heute.mjs')
  const listeHeute = { 'DD-02': { grenze: { grund: 'g', geprueft: '2026-12-01', ablauf: heute }, gestern: { grund: 'g', geprueft: '2026-12-01', ablauf: '2000-01-01' } } }
  writeFileSync(gitHeute, `const a = process.argv.slice(2).join(' ')\nconsole.log(a.startsWith('show ') ? ${JSON.stringify(JSON.stringify(listeHeute))} : 'x')\n`)
  writeFileSync(detektiv, `console.log(${JSON.stringify(JSON.stringify({ neu: [], liste: [{ art: 'abgelaufen', id: 'DD-02', schluessel: 'grenze' }, { art: 'abgelaufen', id: 'DD-02', schluessel: 'gestern' }] }))})\n`)
  assert.match(lauf({ WACHE_GIT_SKRIPT: gitHeute }), /Bekannt-Liste: 1 Mängel \(1 schon auf zug entschieden, abgezogen\)/)
  writeFileSync(detektiv, `console.log(${JSON.stringify(JSON.stringify({ neu, liste }))})\n`)

  // Echtes git (ohne Ersatzskript): main hinter zug, die Bekannt-Liste steht nur auf zug.
  const ursprung = join(dir, 'ursprung.git')
  const g = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.org', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', windowsHide: true, timeout: 60_000, stdio: ['ignore', 'pipe', 'pipe'] })
  g(dir, 'init', '-q', '--bare', ursprung)
  g(wurzel, 'init', '-q', '-b', 'main')
  writeFileSync(join(wurzel, 'start.txt'), 'start\n')
  g(wurzel, 'add', 'start.txt')
  g(wurzel, 'commit', '-q', '-m', 'start')
  g(wurzel, 'remote', 'add', 'origin', ursprung)
  g(wurzel, 'checkout', '-q', '-b', 'vorn')
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'detektiv-bekannt.json'), JSON.stringify(bekannt))
  g(wurzel, 'add', 'data/detektiv-bekannt.json')
  g(wurzel, 'commit', '-q', '-m', 'bekannt')
  g(wurzel, 'push', '-q', 'origin', 'vorn:zug')
  g(wurzel, 'checkout', '-q', 'main')
  const echt = lauf({ WACHE_GIT_SKRIPT: '' })
  assert.match(echt, /^Stand: Zahlen aus main [0-9a-f]{9}, zug-Spitze [0-9a-f]{9} ist 1 Commits weiter/m)
  assert.match(echt, /Daten-Detektiv \(weiche Regeln\): 2 neue Schlüssel, Bekannt-Liste: 3 Mängel \(5 schon auf zug entschieden, abgezogen\)/)

  // Flacher Einzelzweig-Klon wie im Workflow (checkout@v4: nur main, Tiefe 1), zug mit Merge-Historie: die Zahl wäre überhöht (4 statt 2), also keine Zahl.
  const voll = join(dir, 'voll')
  g(dir, 'init', '-q', '-b', 'main', voll)
  g(voll, 'commit', '-q', '--allow-empty', '-m', 'c1')
  g(voll, 'checkout', '-q', '-b', 'zug')
  g(voll, 'commit', '-q', '--allow-empty', '-m', 'z1')
  g(voll, 'checkout', '-q', 'main')
  g(voll, 'commit', '-q', '--allow-empty', '-m', 'c2')
  g(voll, 'commit', '-q', '--allow-empty', '-m', 'c3')
  g(voll, 'checkout', '-q', 'zug')
  g(voll, 'merge', '-q', '--no-ff', '-m', 'm', 'main')
  g(voll, 'checkout', '-q', 'main')
  const flach = join(dir, 'flach')
  g(dir, 'clone', '-q', '--depth', '1', '--single-branch', '--branch', 'main', `file://${voll.replaceAll('\\', '/')}`, flach)
  assert.equal(g(flach, 'rev-parse', '--is-shallow-repository').trim(), 'true')
  const gitFlach = (a) => g(flach, ...a)
  assert.equal(Number(g(voll, 'rev-list', '--count', 'main..zug').trim()), 2, 'im vollen Repo ist zug 2 Commits voraus')
  assert.deepEqual(ermittleStand(gitFlach), { haupt: g(flach, 'rev-parse', '--short=9', 'HEAD').trim(), zug: g(voll, 'rev-parse', '--short=9', 'zug').trim(), voraus: null }, 'flach: zug-Spitze gelesen (explizite Refspec), aber keine Zahl')
} finally {
  rmSync(dir, { recursive: true, force: true })
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('wache-stand.test: ok')
