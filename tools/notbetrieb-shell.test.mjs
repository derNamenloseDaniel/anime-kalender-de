/**
 * Test der Shell-Seite des Notbetriebs: die Sperre gegen ungewolltes Deploy in `tools/notbetrieb-vm/vm-lauf.sh` (Attrappen für npm, npx, node, git,
 * flock in einem Wegwerf-HOME) und der Abgleich `tools/notbetrieb-vm/sync-main.sh` (echtes git, zwei lokale Repos). Ohne bash: „übersprungen“.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const tools = fileURLToPath(new URL('.', import.meta.url))
const bash = process.env.AK_BASH || 'bash'
if (spawnSync(bash, ['-c', 'exit 0'], { timeout: 30000 }).status !== 0) {
  console.log('notbetrieb-shell.test: übersprungen (kein bash)')
  process.exit(0)
}
const posix = (p) => p.replace(/\\/g, '/')
const schreibe = (pfad, text, ausfuehrbar = false) => {
  mkdirSync(join(pfad, '..'), { recursive: true })
  writeFileSync(pfad, text)
  if (ausfuehrbar) chmodSync(pfad, 0o755)
}

/** Wegwerf-HOME mit Attrappen; `STUB_LOG` sammelt die Aufrufe. */
function kulisse() {
  const home = mkdtempSync(join(tmpdir(), 'nb-shell-'))
  const bin = join(home, 'bin')
  const repo = join(home, 'anime-kalender-de')
  const stub = (name, body) => schreibe(join(bin, name), `#!/usr/bin/env bash\necho "${name} $*" >> "$STUB_LOG"\n${body}\n`, true)
  stub('npm', 'case "$*" in *"$STUB_NPM_ROT"*) [ -n "$STUB_NPM_ROT" ] && exit 1;; esac; exit 0')
  stub('npx', 'exit 0')
  stub('node', 'exit "${STUB_VORDEPLOY:-0}"')
  stub('git', 'case "$1" in rev-parse) echo abc1234;; esac; exit 0')
  stub('flock', 'exit "${STUB_FLOCK:-0}"')
  schreibe(join(home, '.ak-secrets'), 'NEWSLETTER_API_URL=https://nl.test\n')
  schreibe(join(repo, 'tools', 'schritt.sh'), '#!/usr/bin/env bash\nexit 0\n')
  schreibe(join(repo, 'tools', 'quellen-liste.sh'), 'QUELLEN=()\n')
  schreibe(join(repo, 'tools', 'commit-data.sh'), '#!/usr/bin/env bash\nexit 0\n')
  schreibe(join(repo, 'dist', 'assets', 'x.js'), 'const a="https://nl.test"\n')
  mkdirSync(join(repo, 'data', 'cache'), { recursive: true })
  return { home, bin, log: join(home, 'calls.log') }
}

function fahre(k, env, lauf = 'bau') {
  const r = spawnSync(bash, [posix(join(tools, 'notbetrieb-vm', 'vm-lauf.sh')), lauf], {
    env: { ...process.env, HOME: k.home, PATH: `${k.bin}${delimiter}${process.env.PATH}`, STUB_LOG: k.log, NOTBETRIEB: '', AK_NOTBETRIEB_SIM: '', HAND: '', ...env },
    encoding: 'utf8',
    timeout: 60000,
  })
  const aufrufe = existsSync(k.log) ? readFileSync(k.log, 'utf8') : ''
  return { status: r.status, aufrufe, wrangler: /^npx wrangler deploy/m.test(aufrufe), vorDeploy: /^node .*vor-deploy/m.test(aufrufe) }
}

const faelle = [
  ['Notbetrieb ohne Schalter', { NOTBETRIEB: '1' }, false, false, 3],
  ['Notbetrieb mit Schalter, vor-deploy sagt nein', { NOTBETRIEB: '1', STUB_VORDEPLOY: '3' }, true, false, 3],
  ['Notbetrieb mit Schalter, vor-deploy sagt ja', { NOTBETRIEB: '1', STUB_VORDEPLOY: '0' }, true, true, 0],
  ['Simulation mit Schalter und ja', { NOTBETRIEB: '1', AK_NOTBETRIEB_SIM: '1', STUB_VORDEPLOY: '0' }, true, false, 3],
  ['weder Notbetrieb noch HAND', {}, true, false, 3],
  ['HAND=1', { HAND: '1' }, false, true, 0],
]
for (const [name, env, scharf, soll, status] of faelle) {
  const k = kulisse()
  if (scharf) schreibe(join(k.home, '.ak-notbetrieb', 'scharf'), '')
  const r = fahre(k, env)
  assert.equal(r.wrangler, soll, `${name}: wrangler aufgerufen = ${soll}\n${r.aufrufe}`)
  assert.equal(r.status, status, `${name}: Exit ${status}`)
  if (env.AK_NOTBETRIEB_SIM) assert.equal(r.vorDeploy, false, `${name}: vor-deploy gar nicht gefragt`)
  if (env.NOTBETRIEB && !env.AK_NOTBETRIEB_SIM && scharf) assert.equal(r.vorDeploy, true, `${name}: vor-deploy gefragt`)
  rmSync(k.home, { recursive: true, force: true })
}

{
  const k = kulisse()
  const r = fahre(k, { STUB_FLOCK: '1', HAND: '1' })
  assert.equal(r.status, 3, 'Lock belegt: Exit 3 (übersprungen)')
  assert.equal(r.aufrufe.includes('npm'), false, 'Lock belegt: nichts gebaut')
  rmSync(k.home, { recursive: true, force: true })
}
{
  const k = kulisse()
  const r = fahre(k, { HAND: '1', STUB_NPM_ROT: 'data:build' })
  assert.equal(r.status, 1, 'roter Bau: Exit 1')
  assert.equal(r.wrangler, false)
  rmSync(k.home, { recursive: true, force: true })
}
if (process.platform !== 'win32') {
  const k = kulisse()
  fahre(k, { HAND: '1' })
  assert.equal(statSync('/tmp/ak-env').mode & 0o777, 0o600, 'GITHUB_ENV nur für den Besitzer lesbar')
  rmSync(k.home, { recursive: true, force: true })
} else {
  console.log('notbetrieb-shell.test: umask-Fall unter win32 übersprungen')
}

// sync-main.sh mit echtem git
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8', timeout: 30000 }).trim()
function syncKulisse() {
  const wurzel = mkdtempSync(join(tmpdir(), 'nb-sync-'))
  const quelle = join(wurzel, 'quelle')
  const home = join(wurzel, 'home')
  mkdirSync(quelle)
  git(quelle, 'init', '-q', '-b', 'main')
  schreibe(join(quelle, 'daten.txt'), 'eins\n')
  schreibe(join(quelle, 'tools', 'notbetrieb.mjs'), '// wächter v1\n')
  schreibe(join(quelle, 'tools', 'notbetrieb-vm', 'vm-lauf.sh'), '#!/bin/sh\n# v1\n')
  git(quelle, 'add', '-A')
  git(quelle, 'commit', '-q', '-m', 'eins')
  mkdirSync(home)
  git(wurzel, 'clone', '-q', quelle, join(home, 'anime-kalender-de'))
  git(wurzel, 'init', '-q', '--bare', '-b', 'main', join(home, 'ak-origin.git'))
  const vm = join(home, 'anime-kalender-de')
  git(vm, 'remote', 'set-url', 'origin', join(home, 'ak-origin.git'))
  git(vm, 'push', '-q', 'origin', 'HEAD:main')
  const dir = join(home, '.ak-notbetrieb')
  schreibe(join(dir, 'sync.json'), `{"am": 1, "sha": "${git(vm, 'rev-parse', 'HEAD')}"}\n`)
  return { wurzel, quelle, home, vm, dir }
}
const sync = (s, quelle = pathToFileURL(s.quelle).href) => spawnSync(bash, [posix(join(tools, 'notbetrieb-vm', 'sync-main.sh'))], {
  env: { ...process.env, HOME: s.home, AK_NOTBETRIEB_DIR: s.dir, AK_SYNC_QUELLE: quelle },
  encoding: 'utf8',
  timeout: 60000,
})
const neuerStand = (s, text) => {
  schreibe(join(s.quelle, 'daten.txt'), text)
  git(s.quelle, 'commit', '-q', '-am', 'neu')
}

{ // a) sauberer Abgleich, kein Verlust, Kopien nachgezogen
  const s = syncKulisse()
  neuerStand(s, 'zwei\n')
  const r = sync(s)
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.equal(git(s.vm, 'rev-parse', 'HEAD'), git(s.quelle, 'rev-parse', 'HEAD'))
  assert.equal(git(s.vm, 'ls-remote', 'origin', 'main').split('\t')[0], git(s.quelle, 'rev-parse', 'HEAD'), 'lokales Bare-Repo nachgezogen')
  assert.equal(JSON.parse(readFileSync(join(s.dir, 'sync.json'), 'utf8')).sha, git(s.quelle, 'rev-parse', 'HEAD'))
  assert.equal(readFileSync(join(s.home, 'notbetrieb', 'notbetrieb.mjs'), 'utf8'), '// wächter v1\n', 'Wächter nachgezogen')
  assert.equal(readFileSync(join(s.home, 'vm-lauf.sh'), 'utf8').includes('# v1'), true, 'Laufskript nachgezogen')
  assert.equal(git(s.vm, 'branch', '--list', 'notbetrieb/*'), '', 'nichts zu sichern')
  rmSync(s.wurzel, { recursive: true, force: true })
}
{ // b) Notlauf-Commit wird gesichert statt verworfen, Exit 10
  const s = syncKulisse()
  schreibe(join(s.vm, 'notlauf.txt'), 'daten des notlaufs\n')
  git(s.vm, 'add', '-A')
  git(s.vm, 'commit', '-q', '-m', 'Notlauf-Daten')
  neuerStand(s, 'zwei\n')
  const r = sync(s)
  assert.equal(r.status, 10, r.stdout + r.stderr)
  const zweig = git(s.vm, 'branch', '--list', 'notbetrieb/*').replace('*', '').trim()
  assert.match(zweig, /^notbetrieb\//)
  assert.equal(git(s.vm, 'show', `${zweig}:notlauf.txt`), 'daten des notlaufs', 'Notlauf-Commit auf dem Zweig erhalten')
  assert.equal(git(s.vm, 'rev-parse', 'HEAD'), git(s.quelle, 'rev-parse', 'HEAD'))
  assert.equal(git(s.vm, 'rev-parse', '--abbrev-ref', 'HEAD'), 'main')
  rmSync(s.wurzel, { recursive: true, force: true })
}
{ // c) offene Änderung wird gesichert
  const s = syncKulisse()
  schreibe(join(s.vm, 'daten.txt'), 'unfertig\n')
  neuerStand(s, 'zwei\n')
  const r = sync(s)
  assert.equal(r.status, 10, r.stdout + r.stderr)
  const zweig = git(s.vm, 'branch', '--list', 'notbetrieb/*').replace('*', '').trim()
  assert.equal(git(s.vm, 'show', `${zweig}:daten.txt`), 'unfertig')
  rmSync(s.wurzel, { recursive: true, force: true })
}
{ // d) Abruf scheitert: Exit 1, kein neuer Stempel, VM-Stand unberührt
  const s = syncKulisse()
  const vorher = readFileSync(join(s.dir, 'sync.json'), 'utf8')
  const kopf = git(s.vm, 'rev-parse', 'HEAD')
  const r = sync(s, pathToFileURL(join(s.wurzel, 'gibt-es-nicht')).href)
  assert.equal(r.status, 1, r.stdout + r.stderr)
  assert.equal(readFileSync(join(s.dir, 'sync.json'), 'utf8'), vorher, 'Stempel unverändert (der Riegel liest ihn)')
  assert.equal(git(s.vm, 'rev-parse', 'HEAD'), kopf)
  rmSync(s.wurzel, { recursive: true, force: true })
}
{ // f) Datenlauf hält das Lock: Exit 3, nichts angefasst (nur mit flock, also auf der VM und in der CI)
  if (spawnSync('flock', ['--version'], { timeout: 30000 }).status === 0) {
    const s = syncKulisse()
    neuerStand(s, 'zwei\n')
    const halter = spawn(bash, ['-c', 'exec 9>"$HOME/.ak-lauf.lock"; flock 9; echo gehalten; sleep 20'], { env: { ...process.env, HOME: s.home }, stdio: ['ignore', 'pipe', 'ignore'], timeout: 30000 })
    await new Promise((fertig) => halter.stdout.once('data', fertig))
    const kopf = git(s.vm, 'rev-parse', 'HEAD')
    const r = sync(s)
    halter.kill()
    assert.equal(r.status, 3, r.stdout + r.stderr)
    assert.equal(git(s.vm, 'rev-parse', 'HEAD'), kopf, 'während des Datenlaufs nichts verändert')
    rmSync(s.wurzel, { recursive: true, force: true })
  } else {
    console.log('notbetrieb-shell.test: Lock-Fall übersprungen (kein flock)')
  }
}
{ // e) Push ins Bare-Repo scheitert: Exit ungleich 0 und kein Stempel (pipefail/errexit)
  const s = syncKulisse()
  neuerStand(s, 'zwei\n')
  rmSync(join(s.home, 'ak-origin.git'), { recursive: true, force: true })
  const vorher = readFileSync(join(s.dir, 'sync.json'), 'utf8')
  const r = sync(s)
  assert.notEqual(r.status, 0)
  assert.equal(readFileSync(join(s.dir, 'sync.json'), 'utf8'), vorher)
  rmSync(s.wurzel, { recursive: true, force: true })
}
console.log('notbetrieb-shell.test: ok')
