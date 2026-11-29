/**
 * Test der Shell-Seite des Notbetriebs: die Sperre gegen ungewolltes Deploy in `tools/notbetrieb-vm/vm-lauf.sh` (Attrappen für npm, npx, node, git,
 * flock in einem Wegwerf-HOME) und der Abgleich `tools/notbetrieb-vm/sync-main.sh` (echtes git, zwei lokale Repos). Ohne bash: „übersprungen“.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawn, spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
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

const gitIn = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t.invalid', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...args], { cwd, encoding: 'utf8', timeout: 30000 }).trim()

/**
 * Wegwerf-HOME mit Attrappen; `STUB_LOG` sammelt die Aufrufe. `echtGit`: kein git-Stub, das Repo ist ein echtes git-Repo mit `gh/main` und ein
 * Bare-Repo `ak-origin.git` ist sein origin (die Simulation klont von dort); `commitData` ersetzt die Attrappe von commit-data.sh.
 */
function kulisse({ echtGit = false, commitData = '' } = {}) {
  const home = mkdtempSync(join(tmpdir(), 'nb-shell-'))
  const bin = join(home, 'bin')
  const repo = join(home, 'anime-kalender-de')
  const stub = (name, body) => schreibe(join(bin, name), `#!/usr/bin/env bash\necho "${name} $*" >> "$STUB_LOG"\n${body}\n`, true)
  stub('npm', 'echo "npm-pwd $PWD" >> "$STUB_LOG"\ncase "$*" in *data:fetch*) touch "data/cache/"von-fetch.json;; esac\ncase "$*" in *"$STUB_NPM_ROT"*) [ -n "$STUB_NPM_ROT" ] && exit 1;; esac; exit 0')
  stub('npx', 'exit 0')
  // cache-ergaenzen.mjs läuft echt (Inhalt prüfbar), außer STUB_ERGAENZEN erzwingt einen Exit-Code
  stub('node', 'case "$*" in *cache-ergaenzen*) [ -n "$STUB_ERGAENZEN" ] && exit "$STUB_ERGAENZEN"; exec "$AK_ECHTES_NODE" "$AK_ERGAENZEN" "${@:2}";; esac; exit "${STUB_VORDEPLOY:-0}"')
  if (!echtGit) stub('git', 'case "$1" in rev-parse) echo abc1234;; esac; exit 0')
  stub('flock', 'exit "${STUB_FLOCK:-0}"')
  schreibe(join(home, '.ak-secrets'), 'NEWSLETTER_API_URL=https://nl.test\n')
  // Wie tools/schritt.sh: endet immer mit 0, der echte Ausgang steht als letzte Protokollzeile (Name, Exit, Dauer).
  schreibe(join(repo, 'tools', 'schritt.sh'), '#!/usr/bin/env bash\necho "schritt $*" >> "$STUB_LOG"\nrc=0\ncase "$*" in *"$STUB_SCHRITT_ROT"*) [ -n "$STUB_SCHRITT_ROT" ] && rc=1;; esac\nprintf \'%s\\t%s\\t1\\n\' "$3" "$rc" >> "$RUNNER_TEMP/schritte.tsv"\nexit 0\n', true)
  schreibe(join(repo, 'tools', 'quellen-liste.sh'), 'QUELLEN=()\n')
  schreibe(join(repo, 'tools', 'commit-data.sh'), commitData || '#!/usr/bin/env bash\nexit 0\n', true)
  schreibe(join(repo, 'dist', 'assets', 'x.js'), 'const a="https://nl.test"\n')
  schreibe(join(repo, 'daten.txt'), 'basis\n')
  schreibe(join(repo, '.gitignore'), 'data/cache/\nnode_modules\n')
  mkdirSync(join(repo, 'data', 'cache'), { recursive: true })
  schreibe(join(repo, 'data', 'cache', 'alt.json'), '{}')
  schreibe(join(repo, 'node_modules', '.keep'), '')
  if (echtGit) {
    gitIn(repo, 'init', '-q', '-b', 'main')
    gitIn(repo, 'add', '-A')
    gitIn(repo, 'commit', '-q', '-m', 'basis')
    schreibe(join(repo, 'zweiter.txt'), 'zweiter Commit, damit es eine Historie gibt\n')
    gitIn(repo, 'add', 'zweiter.txt')
    gitIn(repo, 'commit', '-q', '-m', 'zweiter')
    gitIn(home, 'init', '-q', '--bare', '-b', 'main', join(home, 'gh-quelle.git'))
    gitIn(join(home, 'gh-quelle.git'), 'config', 'uploadpack.allowFilter', 'true')
    gitIn(repo, 'push', '-q', join(home, 'gh-quelle.git'), 'main')
    gitIn(repo, 'remote', 'add', 'gh', pathToFileURL(join(home, 'gh-quelle.git')).href) // wie GitHub: eine URL (ein Pfad taugt nicht als Promisor-Remote)
    gitIn(repo, 'fetch', '-q', 'gh', 'main')
    gitIn(home, 'init', '-q', '--bare', '-b', 'main', join(home, 'ak-origin.git'))
    gitIn(repo, 'remote', 'add', 'origin', join(home, 'ak-origin.git'))
    gitIn(repo, 'push', '-q', 'origin', 'main')
  }
  return { home, bin, repo, log: join(home, 'calls.log') }
}

function fahre(k, env, lauf = 'bau') {
  const r = spawnSync(bash, [posix(join(tools, 'notbetrieb-vm', 'vm-lauf.sh')), lauf], {
    env: { ...process.env, HOME: k.home, PATH: `${k.bin}${delimiter}${process.env.PATH}`, STUB_LOG: k.log, NOTBETRIEB: '', AK_NOTBETRIEB_SIM: '', HAND: '', STUB_SCHRITT_ROT: '', STUB_ERGAENZEN: '', AK_ECHTES_NODE: posix(process.execPath), AK_ERGAENZEN: posix(join(tools, 'notbetrieb-vm', 'cache-ergaenzen.mjs')), ...env },
    encoding: 'utf8',
    timeout: 120000,
  })
  const aufrufe = existsSync(k.log) ? readFileSync(k.log, 'utf8') : ''
  const lauflog = existsSync(join(k.home, 'ak-logs')) ? readdirSync(join(k.home, 'ak-logs')).map((f) => readFileSync(join(k.home, 'ak-logs', f), 'utf8')).join('') : ''
  return { status: r.status, aufrufe, lauflog: lauflog + (r.stderr ?? ""), wrangler: /^npx wrangler deploy/m.test(aufrufe), vorDeploy: /^node .*vor-deploy/m.test(aufrufe) }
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
  const k = kulisse({ echtGit: Boolean(env.AK_NOTBETRIEB_SIM) })
  if (scharf) schreibe(join(k.home, '.ak-notbetrieb', 'scharf'), '')
  const r = fahre(k, env)
  assert.equal(r.wrangler, soll, `${name}: wrangler aufgerufen = ${soll}\n${r.aufrufe}`)
  assert.equal(r.status, status, `${name}: Exit ${status}
${r.aufrufe}`)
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

const heads = (repo) => gitIn(repo, 'for-each-ref', '--format=%(refname) %(objectname)')
// Wie pipeline/lib/patchnotes-datum.ts: der flache Klon holt seine Historie aus `origin` (ohne Blobs); danach pusht der Lauf wie commit-data.sh.
const commitUndPush = '#!/usr/bin/env bash\necho "commit-data-pwd $PWD" >> "$STUB_LOG"\ngit fetch -q --unshallow --filter=blob:none origin\necho "historie $(git rev-list --count HEAD) flach=$(git rev-parse --is-shallow-repository)" >> "$STUB_LOG"\necho neu >> daten.txt\ngit add daten.txt\ngit commit -q -m "Sim-Commit"\ngit push -q && echo "PUSH_OK" >> "$STUB_LOG"\nexit 0\n'

{ // Simulation: frischer Klon, VM-git (Repo, ak-origin.git, Cache) bleibt unberührt, Klon danach weg
  const k = kulisse({ echtGit: true, commitData: commitUndPush })
  schreibe(join(k.repo, 'unfertig.txt'), 'VM-Altlast, nicht in gh/main\n') // ungetrackte Datei darf nicht in den Klon wandern
  const vorher = { repo: heads(k.repo), origin: heads(join(k.home, 'ak-origin.git')), kopf: gitIn(k.repo, 'rev-parse', 'HEAD') }
  schreibe(join(k.repo, 'daten.txt'), 'VM-Altlast als Commit\n')
  gitIn(k.repo, 'commit', '-q', '-am', 'Sim-Commit der VM (alt)') // 1 Commit vor gh/main: die Simulation startet trotzdem von gh/main
  const vorherKopf = gitIn(k.repo, 'rev-parse', 'HEAD')
  const r = fahre(k, { AK_NOTBETRIEB_SIM: '1', NOTBETRIEB: '1', STUB_VORDEPLOY: '0' })
  assert.equal(r.status, 3, `Simulation endet mit 3 (Auslieferung verweigert)\n${r.aufrufe}`)
  assert.equal(gitIn(k.repo, 'rev-parse', 'HEAD'), vorherKopf, 'VM-Kopf unverändert')
  assert.deepEqual(heads(join(k.home, 'ak-origin.git')), vorher.origin, 'ak-origin.git unberührt')
  assert.equal(gitIn(k.repo, 'rev-parse', 'refs/remotes/gh/main'), vorher.kopf, 'gh/main unverändert')
  assert.match(r.aufrufe, /^commit-data-pwd .*\/ak-sim\/repo$/m, 'commit-data läuft im Klon')
  assert.match(r.aufrufe, /^historie 2 flach=false$/m, 'das Wegwerf-Origin trägt die Historie (Patch-Notes-Stempel vertieft daraus)')
  assert.match(r.aufrufe, /^PUSH_OK$/m, 'Push ging ins Wegwerf-Origin')
  assert.doesNotMatch(r.aufrufe, /^npm-pwd .*\/anime-kalender-de$/m, 'kein Bauschritt im VM-Repo')
  assert.match(r.aufrufe, /^npm-pwd .*\/ak-sim\/repo$/m, 'Bauschritte im Klon')
  assert.equal(existsSync(join(k.home, 'ak-sim')), false, 'Klon verworfen')
  assert.equal(existsSync(join(k.repo, 'data', 'cache', 'von-fetch.json')), false, 'Cache der VM nicht verändert (der Klon hat eine Kopie)')
  assert.equal(readFileSync(join(k.repo, 'daten.txt'), 'utf8'), 'VM-Altlast als Commit\n', 'Arbeitsbaum der VM unverändert')
  assert.equal(r.wrangler, false)
  rmSync(k.home, { recursive: true, force: true })
}
{ // Simulation: der Klon enthält gh/main, nicht den VM-Stand (Altlast-Commit, ungetrackte Datei) und hat die Cache-Kopie
  const k = kulisse({ echtGit: true, commitData: '#!/usr/bin/env bash\nfor d in daten.txt unfertig.txt "data/cache/"alt.json; do echo "$d: $(cat "$d" 2>/dev/null || echo FEHLT)" >> "$STUB_LOG"; done\nexit 0\n' })
  schreibe(join(k.repo, 'unfertig.txt'), 'x\n')
  schreibe(join(k.repo, 'daten.txt'), 'Altlast\n')
  gitIn(k.repo, 'commit', '-q', '-am', 'Altlast')
  fahre(k, { AK_NOTBETRIEB_SIM: '1', NOTBETRIEB: '1' })
  const log = readFileSync(k.log, 'utf8')
  assert.match(log, /^daten\.txt: basis$/m, 'Stand von gh/main, nicht der Altlast-Commit')
  assert.match(log, /^unfertig\.txt: FEHLT$/m, 'ungetrackte Datei der VM nicht im Klon')
  assert.match(log, /^data\/cache\/alt\.json: \{\}$/m, 'Cache ist als Kopie da')
  rmSync(k.home, { recursive: true, force: true })
}
{ // Simulation: GitHub (Remote gh) nicht lesbar -> Exit 1, kein Bauschritt, Klon weg; der VM-Stand allein genügt nicht
  const k = kulisse({ echtGit: true })
  gitIn(k.repo, 'remote', 'set-url', 'gh', join(k.home, 'gibt-es-nicht'))
  const r = fahre(k, { AK_NOTBETRIEB_SIM: '1', NOTBETRIEB: '1' })
  assert.equal(r.status, 1, r.aufrufe)
  assert.equal(r.aufrufe.includes('npm'), false, 'nichts gebaut')
  assert.equal(existsSync(join(k.home, 'ak-sim')), false, 'Klon weg')
  rmSync(k.home, { recursive: true, force: true })
}
{ // Ohne Simulation läuft der Bau im VM-Repo selbst (der Klon ist nur für die Simulation)
  const k = kulisse()
  const r = fahre(k, { HAND: '1' })
  assert.match(r.aufrufe, /^npm-pwd .*\/anime-kalender-de$/m)
  assert.equal(existsSync(join(k.home, 'ak-sim')), false)
  rmSync(k.home, { recursive: true, force: true })
}

// cache_auffrischen: Saat, Zeitlimit, Stempel
const saatDateien = (k, byId = '{"1":{}}', katalog = '{"geholtAm":"2026-11-28T04:00:00.000Z","k":1}') => {
  schreibe(join(k.home, 'cache-saat', 'anilist-by-id.json'), byId)
  schreibe(join(k.home, 'cache-saat', 'anilist-katalog.json'), katalog)
}
const stempelDatei = (k) => join(k.repo, 'data', 'cache', '.vm-fetch-stempel')
const uralt = new Date('2000-01-01T00:00:00Z') // älter als jede Datei, die der Test frisch schreibt
{ // Saat da, kein Stempel: by-id ergänzt (Aufruf mit Saat und Ziel), Katalog aus der Saat (neuer), fetch 45 min, Katalog frisch, Stempel
  const k = kulisse()
  schreibe(join(k.repo, 'data', 'cache', 'anilist-katalog.json'), '{"geholtAm":"2026-09-03T00:00:00.000Z","k":0}')
  saatDateien(k)
  const r = fahre(k, { HAND: '1' })
  assert.equal(r.status, 0, r.aufrufe)
  assert.match(r.aufrufe, /^node \S*\/notbetrieb\/cache-ergaenzen\.mjs \S*\/cache-saat\/anilist-by-id\.json data\/cache\/anilist-by-id\.json$/m)
  assert.equal(readFileSync(join(k.repo, 'data', 'cache', 'anilist-katalog.json'), 'utf8'), '{"geholtAm":"2026-11-28T04:00:00.000Z","k":1}', 'jüngere Saat (geholtAm) ersetzt den Katalog')
  assert.match(r.aufrufe, /^schritt --zeit 45m Rohdaten auffrischen \(AniList, TMDB\) -- npm run data:fetch$/m, 'data:fetch mit 45 min')
  assert.match(r.aufrufe, /^schritt --zeit 10m AniList-Katalog auffrischen -- npm run data:katalog -- --frisch$/m)
  assert.equal(existsSync(stempelDatei(k)), true, 'Stempel nach Erfolg')
  assert.ok(r.aufrufe.indexOf('cache-ergaenzen') < r.aufrufe.indexOf('data:fetch'), 'Saat vor dem Abruf')
  rmSync(k.home, { recursive: true, force: true })
}
{ // Katalog der VM frischer (geholtAm) als die Saat, die Saat-Datei aber eben erst abgelegt (neuere Änderungszeit): der VM-Katalog bleibt
  const k = kulisse()
  const vm = '{"geholtAm":"2026-11-29T00:00:00.000Z","k":"vm"}'
  schreibe(join(k.repo, 'data', 'cache', 'anilist-katalog.json'), vm)
  utimesSync(join(k.repo, 'data', 'cache', 'anilist-katalog.json'), uralt, uralt)
  saatDateien(k)
  fahre(k, { HAND: '1' })
  assert.equal(readFileSync(join(k.repo, 'data', 'cache', 'anilist-katalog.json'), 'utf8'), vm)
  rmSync(k.home, { recursive: true, force: true })
}
{ // keine Saat: kein Aufruf, Lauf trotzdem
  const k = kulisse()
  const r = fahre(k, { HAND: '1' })
  assert.equal(r.status, 0)
  assert.equal(r.aufrufe.includes('cache-ergaenzen'), false)
  assert.match(r.aufrufe, /data:fetch/)
  rmSync(k.home, { recursive: true, force: true })
}
{ // Stempel frisch: kein Abruf, die Saat wird trotzdem eingespielt
  const k = kulisse()
  saatDateien(k)
  schreibe(stempelDatei(k), '')
  const r = fahre(k, { HAND: '1' })
  assert.equal(r.aufrufe.includes('data:fetch'), false)
  assert.equal(r.aufrufe.includes('data:katalog'), false)
  assert.match(r.aufrufe, /cache-ergaenzen/)
  rmSync(k.home, { recursive: true, force: true })
}
{ // Stempel zu alt (> 20 h): Abruf wieder
  const k = kulisse()
  schreibe(stempelDatei(k), '')
  utimesSync(stempelDatei(k), uralt, uralt)
  assert.match(fahre(k, { HAND: '1' }).aufrufe, /data:fetch/)
  rmSync(k.home, { recursive: true, force: true })
}
{ // data:fetch scheitert: kein Katalogschritt, kein Stempel, Bau läuft weiter
  const k = kulisse()
  const r = fahre(k, { HAND: '1', STUB_SCHRITT_ROT: 'data:fetch' })
  assert.equal(r.aufrufe.includes('data:katalog'), false)
  assert.equal(existsSync(stempelDatei(k)), false)
  assert.match(r.aufrufe, /data:build/, 'der Bau läuft trotzdem')
  rmSync(k.home, { recursive: true, force: true })
}
{ // Katalogschritt scheitert: kein Stempel
  const k = kulisse()
  const r = fahre(k, { HAND: '1', STUB_SCHRITT_ROT: 'data:katalog' })
  assert.match(r.aufrufe, /data:katalog/)
  assert.equal(existsSync(stempelDatei(k)), false)
  rmSync(k.home, { recursive: true, force: true })
}
{ // Ergänzen scheitert (Exit 1): der Lauf geht weiter, data:fetch läuft
  const k = kulisse()
  saatDateien(k)
  const r = fahre(k, { HAND: '1', STUB_ERGAENZEN: '1' })
  assert.equal(r.status, 0, r.aufrufe)
  assert.match(r.aufrufe, /data:fetch/)
  rmSync(k.home, { recursive: true, force: true })
}

// sync-main.sh mit echtem git
const git = gitIn
function syncKulisse() {
  const wurzel = mkdtempSync(join(tmpdir(), 'nb-sync-'))
  const quelle = join(wurzel, 'quelle')
  const home = join(wurzel, 'home')
  mkdirSync(quelle)
  git(quelle, 'init', '-q', '-b', 'main')
  git(quelle, 'config', 'uploadpack.allowFilter', 'true') // wie GitHub: das Vervollständigen einer flachen Kopie fragt ohne Blobs an
  schreibe(join(quelle, 'daten.txt'), 'eins\n')
  schreibe(join(quelle, 'tools', 'notbetrieb.mjs'), '// wächter v1\n')
  schreibe(join(quelle, 'tools', 'notbetrieb-vm', 'vm-lauf.sh'), '#!/bin/sh\n# v1\n')
  schreibe(join(quelle, 'tools', 'notbetrieb-vm', 'cache-ergaenzen.mjs'), '// ergaenzen v1\n')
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
  assert.equal(readFileSync(join(s.home, 'notbetrieb', 'cache-ergaenzen.mjs'), 'utf8'), '// ergaenzen v1\n', 'Ergänzungsskript nachgezogen')
  assert.equal(git(s.vm, 'rev-parse', '--is-shallow-repository'), 'false', 'der Abgleich macht die Kopie nicht flach')
  assert.equal(git(join(s.home, 'ak-origin.git'), 'rev-parse', '--is-shallow-repository'), 'true', 'das Bare-Repo holt flach, ohne die Historie zu schieben')
  schreibe(join(s.vm, 'daten.txt'), 'drei\n')
  git(s.vm, 'commit', '-q', '-am', 'Lauf-Commit')
  git(s.vm, 'push', '-q', 'origin', 'main') // wie tools/commit-data.sh: ein Commit oben auf dem flachen Bare-Repo geht durch
  assert.equal(git(s.vm, 'ls-remote', 'origin', 'main').split('\t')[0], git(s.vm, 'rev-parse', 'HEAD'))
  rmSync(s.wurzel, { recursive: true, force: true })
}
{ // a2) eine vom alten flachen Abruf schon flache Kopie wird vervollständigt
  const s = syncKulisse()
  git(s.vm, 'fetch', '-q', '--depth=1', pathToFileURL(s.quelle).href, 'main')
  assert.equal(git(s.vm, 'rev-parse', '--is-shallow-repository'), 'true', 'Ausgangslage flach')
  neuerStand(s, 'zwei\n')
  const r = sync(s)
  assert.equal(r.status, 0, r.stdout + r.stderr)
  assert.equal(git(s.vm, 'rev-parse', '--is-shallow-repository'), 'false', 'Kopie vollständig')
  assert.equal(git(s.vm, 'rev-parse', 'HEAD'), git(s.quelle, 'rev-parse', 'HEAD'))
  assert.equal(git(s.vm, 'rev-list', '--count', 'HEAD'), '2', 'volle Historie')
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
