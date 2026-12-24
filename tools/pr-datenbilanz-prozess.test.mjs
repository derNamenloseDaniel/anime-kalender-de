/**
 * Prozesstest der Datenbilanz (tools/pr-datenbilanz.mjs, `main`): echtes git im Wegwerf-Repo, `gh` als Attrappe im PATH, Ereignisdatei,
 * Summary-Datei, Berichtsdatei, Gegenprobe mit gebauter Basis (`--basis-bau`, `npm run data:build` als Wegwerf-Skript), Nachspielen mit
 * `--pr-ref` und `--hand-bis`. Auf Windows entfällt die gh-Attrappe (Shebang); die Kette läuft auf Linux.
 * Aufruf: node tools/pr-datenbilanz-prozess.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { KOMMENTAR_MARKE } from './pr-datenbilanz-bericht.mjs'

const skript = join(dirname(fileURLToPath(import.meta.url)), 'pr-datenbilanz.mjs')
const titel = (id, extra = {}) => ({
  id,
  slug: `titel-${id}`,
  titleRomaji: `Romaji ${id}`,
  streams: [],
  watchLinks: [{ name: 'Amazon', url: `https://a/${id}`, kind: 'buy' }],
  dubConfidence: 'high',
  ...extra,
})

const wurzel = mkdtempSync(join(tmpdir(), 'datenbilanz-prozess-'))
const bin = join(wurzel, '..', `${wurzel.split(/[\\/]/).pop()}-bin`)
const git = (...a) => {
  const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 60000 })
  assert.equal(r.status, 0, `git ${a.join(' ')}: ${r.stderr}`)
  return r.stdout.trim()
}
const schreibe = (pfad, inhalt) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
const daten = (titles) => {
  schreibe('public/data/titles.json', titles)
  schreibe('public/data/events.json', [])
  schreibe('public/data/releases.json', [])
}
/** Läuft mit gh-Attrappe; Rückgabe: Ausgang, Protokoll der gh-Aufrufe (eine JSON-Zeile je Aufruf). */
function lauf(args, { vorhandene = [], umgebung = {} } = {}) {
  const protokoll = join(wurzel, 'gh-protokoll.jsonl')
  rmSync(protokoll, { force: true })
  schreibe('vorhandene.json', [vorhandene])
  const summary = join(wurzel, 'summary.md')
  rmSync(summary, { force: true })
  const env = { ...process.env, PATH: `${bin}${process.platform === 'win32' ? ';' : ':'}${process.env.PATH}`, GH_PROTOKOLL: protokoll, GH_KOMMENTARE: join(wurzel, 'vorhandene.json'), GITHUB_STEP_SUMMARY: summary, GITHUB_REPOSITORY: 'o/r', ...umgebung }
  const r = spawnSync(process.execPath, [skript, ...args], { cwd: wurzel, encoding: 'utf8', env, timeout: 120000 })
  const aufrufe = existsSync(protokoll) ? readFileSync(protokoll, 'utf8').trim().split('\n').filter(Boolean).map((z) => JSON.parse(z)) : []
  return { status: r.status, aus: r.stdout + r.stderr, aufrufe, summary: existsSync(summary) ? readFileSync(summary, 'utf8') : null }
}

try {
  mkdirSync(bin, { recursive: true })
  const gh = join(bin, 'gh')
  writeFileSync(gh, `#!/usr/bin/env node
const fs = require('node:fs')
fs.appendFileSync(process.env.GH_PROTOKOLL, JSON.stringify(process.argv.slice(2)) + '\\n')
const schreibend = process.argv.includes('PATCH') || process.argv.includes('POST')
if ((process.env.GH_FAIL === 'lesen' && process.argv.includes('--slurp')) || (process.env.GH_FAIL === 'schreiben' && schreibend)) {
  process.stderr.write('boom ' + process.env.GH_FAIL + '\\n')
  process.exit(1)
}
if (process.argv.includes('--slurp')) process.stdout.write(fs.readFileSync(process.env.GH_KOMMENTARE, 'utf8'))
`)
  chmodSync(gh, 0o755)

  // Basis: committeter Stand hinkt hinter dem Bau (Titel 2 hat im Bau keinen Händler-Link mehr, committet noch); der Bau-Befehl schreibt den echten Stand.
  git('init', '-q')
  schreibe('package.json', { name: 'w', scripts: { 'data:build': 'node bau.cjs' } })
  schreibe('bau.cjs', `const fs = require('node:fs')
if (process.env.BAU_FEHLT) process.exit(3)
if (process.env.BASIS_WIDERSPRUCH && process.env.BAU_VERGLEICH !== '1') process.exit(5)
if (!fs.existsSync('node_modules/probe.txt') || !fs.existsSync('data/cache/anilist-media.json')) process.exit(4)
fs.mkdirSync('public/data', { recursive: true })
fs.writeFileSync('public/data/titles.json', fs.readFileSync('bau-ausgabe.json'))
fs.writeFileSync('public/data/events.json', '[]')
fs.writeFileSync('public/data/releases.json', '[]')
`)
  schreibe('.gitignore', 'node_modules\ndata/cache\n')
  schreibe('node_modules/probe.txt', 'x')
  schreibe('data/cache/anilist-media.json', '[]')
  schreibe('bau-ausgabe.json', [titel(900001), titel(900002, { watchLinks: [] })])
  daten([titel(900001), titel(900002)])
  schreibe('data/hand.yaml', 'a: 1\n')
  git('add', '-A')
  git('commit', '-m', 'basis')
  const basis = git('rev-parse', 'HEAD')
  // PR: Titel 1 verliert den Händler-Weg; der Bau der Basis kennt den Verlust von Titel 2 schon
  daten([titel(900001, { watchLinks: [] }), titel(900002, { watchLinks: [] })])
  schreibe('data/hand.yaml', 'a: 1\ntitleId: 900099\n')
  git('add', '-A')
  git('commit', '-m', 'pr')
  schreibe('pr-text.md', 'Kennungen: 900001')
  const ereignis = (extra = {}) => {
    schreibe('ereignis.json', { pull_request: { number: 7, body: 'Kennungen: 900001', user: { login: 'autor' }, ...extra } })
    return join(wurzel, 'ereignis.json')
  }

  // 1. Gegen den committeten Stand: Titel 2 ist unerklärt → rot; ohne Gegenprobe bleibt es rot
  const ohne = lauf(['--basis-ref', 'HEAD^1', '--text', join(wurzel, 'pr-text.md')])
  assert.equal(ohne.status, 1, ohne.aus)
  assert.ok(ohne.aus.includes('committeter Stand der Basis') && ohne.aus.includes('unerklärt 1'), ohne.aus)
  assert.equal(ohne.summary, null, 'ohne --summary keine Summary')
  assert.deepEqual(ohne.aufrufe, [], 'ohne --kommentar kein gh')

  // 2. Mit Gegenprobe: der Bau der Basis kennt den Verlust → Rest 0, grün; Bericht, Summary und neuer Kommentar (POST)
  const bericht = join(wurzel, 'bericht.md')
  const gruen = lauf(['--basis-ref', 'HEAD^1', '--ereignis', ereignis(), '--basis-bau', '--summary', '--kommentar', '--bericht', bericht])
  assert.equal(gruen.status, 0, gruen.aus)
  assert.ok(gruen.aus.includes('Gegenprobe gegen einen Bau der Basis'), gruen.aus)
  assert.ok(gruen.aus.includes('frischer Bau der Basis') && gruen.aus.includes('🟢'), gruen.aus)
  assert.equal(readFileSync(bericht, 'utf8').trim(), gruen.aus.slice(gruen.aus.indexOf(KOMMENTAR_MARKE)).trim().split('\n::')[0].trim(), 'Berichtsdatei = Ausgabe')
  assert.ok(gruen.summary.includes(KOMMENTAR_MARKE) && gruen.summary.includes('frischer Bau der Basis'), 'Summary bekommt den Bericht')
  const post = gruen.aufrufe.find((a) => a.includes('POST'))
  assert.ok(post, JSON.stringify(gruen.aufrufe))
  assert.ok(post.includes('repos/o/r/issues/7/comments') && post.some((x) => x.startsWith(`body=${KOMMENTAR_MARKE}`)), JSON.stringify(post))
  assert.ok(gruen.aufrufe.some((a) => a.includes('--paginate') && a.includes('repos/o/r/issues/7/comments')), 'Kommentare werden gelesen')
  assert.ok(!existsSync(join(wurzel, '..', 'x')), 'kein Rest außerhalb')
  assert.equal(git('worktree', 'list').split('\n').length, 1, 'Basis-Worktree wieder entfernt')
  assert.ok(existsSync(join(wurzel, 'node_modules/probe.txt')) && existsSync(join(wurzel, 'data/cache/anilist-media.json')), 'geteilte Ordner bleiben beim Aufräumen')
  assert.ok(!gruen.aus.includes('::error::'), 'grün: keine Fehlerzeile')

  // 3. Vorhandener Bilanz-Kommentar wird ersetzt (PATCH auf dessen Kennung), nie ein zweiter angelegt
  const ersetzt = lauf(['--basis-ref', 'HEAD^1', '--ereignis', ereignis(), '--basis-bau', '--kommentar'], { vorhandene: [{ id: 55, body: `${KOMMENTAR_MARKE}\nalt`, user: { login: 'bot' } }] })
  assert.equal(ersetzt.status, 0, ersetzt.aus)
  assert.ok(ersetzt.aufrufe.some((a) => a.includes('PATCH') && a.includes('repos/o/r/issues/comments/55')), JSON.stringify(ersetzt.aufrufe))
  assert.ok(!ersetzt.aufrufe.some((a) => a.includes('POST')), 'kein zweiter Kommentar')

  // 4. Nachtrag im Kommentar des Autors zählt zum PR-Text; ohne Kennung im Text bleibt es rot
  const nachtrag = lauf(['--basis-ref', 'HEAD^1', '--ereignis', ereignis({ body: 'nichts' })], { vorhandene: [{ id: 1, body: 'Kennungen: 900001, 900002', user: { login: 'autor' } }] })
  assert.equal(nachtrag.status, 0, nachtrag.aus)
  const kahl = lauf(['--basis-ref', 'HEAD^1', '--ereignis', ereignis({ body: 'nichts' })])
  assert.equal(kahl.status, 1, kahl.aus)
  assert.ok(kahl.aus.includes('unerklärt 2'), kahl.aus)

  // 4b. Ohne die Flags kein gh-Schreiben und keine Summary, auch wenn Ereignis und Summary-Pfad da sind; ohne Rest keine Gegenprobe
  assert.ok(!nachtrag.aufrufe.some((a) => a.includes('POST') || a.includes('PATCH')), 'ohne --kommentar nichts geschrieben')
  assert.equal(nachtrag.summary, null, 'ohne --summary keine Summary trotz Pfad')
  const alleGenannt = lauf(['--basis-ref', 'HEAD^1', '--ereignis', ereignis({ body: 'Kennungen: 900001, 900002' }), '--basis-bau'])
  assert.equal(alleGenannt.status, 0, alleGenannt.aus)
  assert.ok(!alleGenannt.aus.includes('Gegenprobe'), 'ohne Rest wird die Basis nicht gebaut')
  // 4c. gh scheitert: Warnung, das Urteil bleibt
  const leseFehler = lauf(['--basis-ref', 'HEAD^1', '--ereignis', ereignis({ body: 'Kennungen: 900001, 900002' })], { umgebung: { GH_FAIL: 'lesen' } })
  assert.equal(leseFehler.status, 0, leseFehler.aus)
  assert.ok(leseFehler.aus.includes('::warning::PR-Kommentare nicht lesbar') && leseFehler.aus.includes('boom lesen'), leseFehler.aus)
  const schreibFehler = lauf(['--basis-ref', 'HEAD^1', '--ereignis', ereignis({ body: 'Kennungen: 900001, 900002' }), '--kommentar'], { umgebung: { GH_FAIL: 'schreiben' } })
  assert.equal(schreibFehler.status, 0, schreibFehler.aus)
  assert.ok(schreibFehler.aus.includes('::warning::Bilanz-Kommentar nicht geschrieben') && schreibFehler.aus.includes('boom schreiben'), schreibFehler.aus)
  // 4d. Basisbau scheitert: Abbruch mit Meldung, Worktree trotzdem entfernt
  const bauFehler = lauf(['--basis-ref', 'HEAD^1', '--text', join(wurzel, 'pr-text.md'), '--basis-bau'], { umgebung: { BAU_FEHLT: '1' } })
  assert.equal(bauFehler.status, 1, bauFehler.aus)
  assert.ok(bauFehler.aus.includes('data:build auf der Basis HEAD^1 ist gescheitert'), bauFehler.aus)
  assert.equal(git('worktree', 'list').split('\n').length, 1, 'Worktree nach gescheitertem Bau entfernt')
  // 4d2. Widerspruch in der Basis (PR 7990: der PR behebt ihn gerade): Die Basis baut im Vergleichsmodus, die Bilanz steht
  const widerspruch = lauf(['--basis-ref', 'HEAD^1', '--text', join(wurzel, 'pr-text.md'), '--basis-bau'], { umgebung: { BASIS_WIDERSPRUCH: '1', BAU_VERGLEICH: '' } })
  assert.equal(widerspruch.status, 0, widerspruch.aus)
  assert.ok(widerspruch.aus.includes('frischer Bau der Basis') && widerspruch.aus.includes('unerklärt 0'), widerspruch.aus)

  // 4e. Fahrt-Probe (Zug-Halt 20.12.2026): PR-Sicht grün (2 = gemessen 2), Fahrt-Sicht Summe 3 ≠ 2 → rot mit Fehlerzeile und Bericht; Beschreibung mit Zeile → grün
  const nachtraege = [{ id: 2, body: 'Bilanz: 2 Titel verlieren Händler-Weg', user: { login: 'autor' } }, { id: 3, body: 'Bilanz: 1 Titel verlieren Händler-Weg', user: { login: 'autor' } }]
  const probeRot = lauf(['--basis-ref', 'HEAD^1', '--ereignis', ereignis({ body: 'nichts' })], { vorhandene: nachtraege })
  assert.equal(probeRot.status, 1, probeRot.aus)
  assert.ok(probeRot.aus.includes('Fahrt-Probe: 2 Titel würde die Fahrt nicht erklären (Art weg: Sammelzeilen zusammen 3, gemessen 2)') && probeRot.aus.includes('::error::Fahrt-Probe: 2 Titel'), probeRot.aus)
  assert.ok(probeRot.aus.includes('unerklärt 0'), 'die PR-Sicht allein wäre grün')
  const probeGruen = lauf(['--basis-ref', 'HEAD^1', '--ereignis', ereignis({ body: 'Bilanz: 2 Titel verlieren Händler-Weg' })], { vorhandene: nachtraege })
  assert.equal(probeGruen.status, 0, probeGruen.aus)
  assert.ok(probeGruen.aus.includes('Fahrt-Probe: bestanden') && !probeGruen.aus.includes('::error::'), probeGruen.aus)
  assert.ok(ohne.aus.includes('Fahrt-Probe: nicht gelaufen (kein PR-Ereignis)'), 'ohne Ereignis eine Zeile, nie still')
  const vonHand = lauf(['--basis-ref', 'HEAD^1', '--ereignis', ereignis({ body: 'nichts' }), '--text', join(wurzel, 'pr-text.md')], { vorhandene: nachtraege })
  assert.ok(vonHand.aus.includes('Fahrt-Probe: nicht gelaufen (PR-Text von Hand übergeben'), vonHand.aus)

  // 5. Ohne GITHUB_STEP_SUMMARY schreibt --summary nichts (und stürzt nicht ab)
  const ohneSummary = lauf(['--basis-ref', 'HEAD^1', '--text', join(wurzel, 'pr-text.md'), '--summary', '--basis-bau'], { umgebung: { GITHUB_STEP_SUMMARY: '' } })
  assert.equal(ohneSummary.status, 0, ohneSummary.aus)

  // 6. --pr-dir, --pr-ref, --hand-bis: Nachspielen aus Git
  schreibe('leer.md', '')
  const ref2 = lauf(['--basis-ref', basis, '--pr-ref', 'HEAD', '--hand-bis', 'HEAD', '--text', join(wurzel, 'leer.md')])
  assert.equal(ref2.status, 1, ref2.aus)
  assert.ok(ref2.aus.includes('unerklärt 2'), ref2.aus)
  // Handdatei nennt „titleId: 900099“ – nicht die Titel: erklärt nichts; nennt sie 900001, wäre es erklärt
  schreibe('data/hand.yaml', 'titleId: 900001\ntitleId: 900002\n')
  git('add', '-A')
  git('commit', '-m', 'hand')
  const hand = lauf(['--basis-ref', basis, '--pr-ref', 'HEAD', '--hand-bis', 'HEAD', '--text', join(wurzel, 'leer.md')])
  assert.equal(hand.status, 0, hand.aus)
  assert.ok(hand.aus.includes('Handdatei'), hand.aus)
  const handNurBasis = lauf(['--basis-ref', basis, '--pr-ref', 'HEAD', '--hand-bis', basis, '--text', join(wurzel, 'leer.md')])
  assert.equal(handNurBasis.status, 1, '--hand-bis begrenzt den Diff: bis zur Basis keine Handzeilen')
  // Handdatei in der Gegenprobe: Titel 1 nur über die Handdatei erklärt, Titel 2 löst der Bau der Basis
  schreibe('data/hand.yaml', 'titleId: 900001\n')
  git('add', '-A')
  git('commit', '-m', 'hand2')
  const handBau = lauf(['--basis-ref', basis, '--pr-ref', 'HEAD', '--hand-bis', 'HEAD', '--text', join(wurzel, 'leer.md'), '--basis-bau'])
  assert.equal(handBau.status, 0, handBau.aus)
  assert.ok(handBau.aus.includes('Gegenprobe gegen einen Bau der Basis') && handBau.aus.includes('Handdatei'), handBau.aus)
  // Richtung in der Gegenprobe: Basis und PR nicht vertauscht (Sammelzeile „verlieren“ passt nur zu `-`)
  schreibe('sammel.md', 'Bilanz: 1 Titel verlieren Händler-Weg')
  const richtungBau = lauf(['--basis-ref', basis, '--pr-ref', 'HEAD', '--hand-bis', basis, '--text', join(wurzel, 'sammel.md'), '--basis-bau'])
  assert.equal(richtungBau.status, 0, richtungBau.aus)
  assert.ok(richtungBau.aus.includes('Sammelzeile') && richtungBau.aus.includes('passt zur Messung'), richtungBau.aus)
  // Arbeitsordner statt Git: --pr-dir
  schreibe('anders/titles.json', [titel(900001), titel(900002)])
  const dirLauf = lauf(['--basis-ref', basis, '--pr-dir', 'anders', '--text', join(wurzel, 'leer.md')])
  assert.equal(dirLauf.status, 0, `--pr-dir: Ordner ohne events.json/releases.json ist gleich der Basis\n${dirLauf.aus}`)

  // 7. Fehler: Basis nicht lesbar → Abbruch ≠ 0, nie Grün
  const kaputt = lauf(['--basis-ref', 'gibt-es-nicht', '--text', join(wurzel, 'leer.md')])
  assert.notEqual(kaputt.status, 0)
  assert.ok(kaputt.aus.includes('git show') || kaputt.aus.includes('gibt-es-nicht'), kaputt.aus)
  const ohneBasis = lauf([])
  assert.notEqual(ohneBasis.status, 0)
  assert.ok(ohneBasis.aus.includes('--basis-ref fehlt'), ohneBasis.aus)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
  rmSync(bin, { recursive: true, force: true })
}

console.log('pr-datenbilanz-prozess.test.mjs: ok')
