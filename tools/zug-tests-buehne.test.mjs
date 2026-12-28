/** Test zu `zug-tests-buehne.mjs` mit echtem git und echtem `npm ci` (ohne Pakete, ohne Netz) in Wegwerf-Ordnern: Lesen, Commit-Kopf, Pakete, Fehlertexte. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { neueBuehne } from './zug-tests-buehne.mjs'

const wurzel = mkdtempSync(join(tmpdir(), 'zug-tests-buehne-'))
// Wie auf dem Runner: git kennt keinen Benutzer und darf keinen erraten
const KEIN_BENUTZER = join(wurzel, 'gitconfig')
writeFileSync(KEIN_BENUTZER, '[user]\n\tuseConfigOnly = true\n')
process.env.GIT_CONFIG_GLOBAL = KEIN_BENUTZER
process.env.GIT_CONFIG_NOSYSTEM = '1'

const quelle = join(wurzel, 'quelle')
mkdirSync(quelle)
const wer = { GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@b', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@b', GIT_AUTHOR_DATE: '1796000000 +0100', GIT_COMMITTER_DATE: '1796000000 +0100' }
const git = (args) => execFileSync('git', ['-C', quelle, ...args], { encoding: 'utf8', timeout: 60_000, env: { ...process.env, ...wer }, stdio: ['ignore', 'pipe', 'pipe'] })
function commit(von, dateien, nachricht = 'x') {
  if (von !== null) git(['checkout', '-q', '--detach', von])
  for (const [pfad, text] of Object.entries(dateien)) {
    mkdirSync(join(quelle, pfad, '..'), { recursive: true })
    writeFileSync(join(quelle, pfad), text)
  }
  git(['add', '-A'])
  git(['commit', '-q', '-m', nachricht])
  return git(['rev-parse', 'HEAD']).trim()
}
const lock = (name) => JSON.stringify({ name, version: '1.0.0', lockfileVersion: 3, requires: true, packages: { '': { name, version: '1.0.0', hasInstallScript: true } } })
const paket = (name) => JSON.stringify({ name, version: '1.0.0', scripts: { preinstall: 'node -e "require(\'fs\').writeFileSync(\'gelaufen\', \'\')"' } })

git(['init', '-q'])
const A = { 'package.json': paket('a'), 'package-lock.json': lock('a'), 'shared/ä.ts': 'const größe = „ü“ // €\n', 'shared/leer.ts': '', 'shared/z.ts': 'z\n', 'data/x.json': '{}', '.gitattributes': 'x merge=union\n' }
const eins = commit(null, A)
const zwei = commit(eins, { 'package.json': paket('b'), 'package-lock.json': lock('b'), 'shared/z.ts': 'z2\n' })
const drei = commit(eins, { 'package.json': paket('c'), 'package-lock.json': lock('c') }, 'Betreff\n\nparent im Text\ncommitter x 5 +0000')

const pakete = join(wurzel, 'pakete')
mkdirSync(join(pakete, 'node_modules'), { recursive: true })
writeFileSync(join(pakete, 'package-lock.json'), A['package-lock.json'])
writeFileSync(join(pakete, 'node_modules', 'echt'), '1')
const ordner = join(wurzel, 'buehne')
mkdirSync(ordner)
const imKlon = (args) => (args[1] === '--git-path' ? join(quelle, git(args).trim()) : git(args))
const buehne = neueBuehne({ git: imKlon, ordner, wurzel: pakete })

try {
  const nebenan = commit(eins, { 'data/neu.json': '1' })
  const { sha } = buehne.zusammen(eins, zwei, nebenan)
  const { alle, texte } = buehne.lese(sha)
  assert.deepEqual([...texte].sort(), [['.gitattributes', A['.gitattributes']], ['package.json', paket('b')], ['shared/leer.ts', ''], ['shared/z.ts', 'z2\n'], ['shared/ä.ts', A['shared/ä.ts']]].sort(), 'gelesen werden Quellen und Listen, byte-genau, auch leer und mit Umlauten')
  assert.equal(alle.has('data/neu.json') && alle.has('data/x.json') && alle.size === 8, true, 'alle Pfade beider Seiten')

  const gefragt = ['shared/leer.ts', 'gibt/es/nicht.ts', 'shared/ä.ts', 'shared', 'shared/z.ts']
  assert.deepEqual([...buehne.inhalte(eins, gefragt)], [['shared/leer.ts', ''], ['gibt/es/nicht.ts', null], ['shared/ä.ts', A['shared/ä.ts']], ['shared', null], ['shared/z.ts', 'z\n']], 'Inhalte am Stand; Fehlendes und ein Ordner dazwischen verschieben nichts')
  assert.deepEqual([...buehne.inhalte(eins, [])], [], 'keine Dateien gefragt')

  assert.deepEqual(buehne.commit(drei), { eltern: [eins], zeitMs: 1_796_000_000_000 }, 'Eltern und Zeit nur aus dem Kopf des Commits, nicht aus dem Text')
  assert.deepEqual(buehne.commit(sha).eltern, [zwei, nebenan], 'erster Elter ist zug')

  const x = commit(eins, { 'shared/z.ts': 'x\n', 'shared/leer.ts': 'x\n' })
  const y = commit(eins, { 'shared/z.ts': 'y\n', 'shared/leer.ts': 'y\n' })
  assert.deepEqual(buehne.zusammen(eins, x, y), { konflikt: ['shared/leer.ts', 'shared/z.ts'] })

  const eigenmaechtig = commit(eins, { '.gitattributes': '* merge=union\n', 'shared/z.ts': 'w\n' })
  assert.deepEqual(buehne.zusammen(eins, x, eigenmaechtig), { konflikt: ['shared/z.ts'] }, 'Merge-Regeln kommen von zug: ein PR kann seinen Konflikt nicht selbst wegregeln')

  git(['checkout', '-q', '--detach', eins])
  git(['mv', 'shared/ä.ts', 'shared/ö.ts'])
  assert.deepEqual(buehne.verschieden(eins, commit(null, { 'data/x.json': '[]' })), ['data/x.json', 'shared/ä.ts', 'shared/ö.ts'], 'Unterschied zweier Stände: beide Namen einer Umbenennung, Umlaute unmaskiert')
  assert.deepEqual(buehne.verschieden(eins, eins), [])
  assert.deepEqual([buehne.pfadeUnter(eins, 'shared/'), buehne.pfadeUnter(eins, 'gibt/es/nicht/')], [['shared/leer.ts', 'shared/z.ts', 'shared/ä.ts'], []], 'Pfade nur unter dem Ordner, Umlaute unmaskiert')

  assert.throws(() => buehne.lese('0'.repeat(40)), /^Error: git ls-tree Exit 128: fatal: [^\n]+$/, 'git-Fehler nennt Befehl, Exit und nur die erste Zeile')
  const pfad = process.env.PATH
  process.env.PATH = wurzel
  assert.throws(() => buehne.lese(sha), /^Error: git ls-tree: .*ENOENT/, 'git fehlt')
  process.env.PATH = pfad

  const luecke = commit(eins, { 'shared/luecke.ts': 'nur hier\n' })
  const blob = git(['rev-parse', `${luecke}:shared/luecke.ts`]).trim()
  rmSync(join(quelle, '.git', 'objects', blob.slice(0, 2), blob.slice(2)), { force: true })
  assert.throws(() => buehne.lese(luecke), /^Error: Inhalt von shared\/luecke\.ts fehlt$/, 'auch beim Lesen, mit Namen')
  assert.throws(() => buehne.stelle(luecke), /^Error: (Stand unvollständig ausgecheckt|git checkout Exit)/, 'ein fehlender Inhalt fällt auf')

  // Nur die Dateien: ohne Pakete, auf Wunsch ohne einzelne Ordner; der nächste volle Stand hat wieder alles
  const nackt = join(wurzel, 'nackt')
  mkdirSync(nackt)
  const ohnePakete = neueBuehne({ git: imKlon, ordner: nackt })
  const liegen = () => ['data/x.json', 'data/alt.json', 'shared/z.ts', 'node_modules'].filter((p) => existsSync(join(nackt, p)))
  ohnePakete.checkeAus(eins)
  assert.deepEqual(liegen(), ['data/x.json', 'shared/z.ts'], 'ganzer Stand, keine Pakete')
  writeFileSync(join(nackt, 'data', 'alt.json'), '')
  ohnePakete.checkeAus(eins)
  assert.deepEqual(liegen(), ['data/x.json', 'shared/z.ts'], 'Reste sind weg')
  ohnePakete.checkeAus(zwei, { ohne: ['data', 'public/data'] })
  assert.deepEqual([liegen(), readFileSync(join(nackt, 'shared', 'z.ts'), 'utf8')], [['shared/z.ts'], 'z2\n'], 'ohne den Ordner data')
  ohnePakete.merkeZweig('main', eins)
  assert.equal(execFileSync('git', ['-C', nackt, 'rev-parse', 'origin/main'], { encoding: 'utf8', timeout: 60_000 }).trim(), eins, 'main heißt dort origin/main')

  // Pakete: gleiche Fassung verlinkt, andere installiert; der Wechsel löst den Verweis, ohne seinen Inhalt zu löschen
  buehne.stelle(eins)
  assert.equal(existsSync(join(ordner, 'node_modules', 'echt')), true, 'gleiche Fassung: verlinkt')
  buehne.stelle(zwei)
  assert.equal(existsSync(join(ordner, 'node_modules', 'echt')), false, 'andere Fassung: nicht mehr der Verweis')
  assert.equal(readFileSync(join(pakete, 'node_modules', 'echt'), 'utf8'), '1', 'das Ziel des Verweises bleibt')
  assert.equal(existsSync(join(ordner, 'gelaufen')), false, 'npm ci ohne Installationsskripte')
  mkdirSync(join(ordner, 'node_modules', 'alt'), { recursive: true })
  buehne.stelle(zwei)
  assert.equal(existsSync(join(ordner, 'node_modules', 'alt')), true, 'gleiche Fassung: nicht neu installiert')
  buehne.stelle(eins)
  assert.equal(existsSync(join(ordner, 'node_modules', 'echt')), true, 'zurück: der installierte Ordner weicht dem Verweis')
  if (process.platform !== 'win32') {
    // Ersatz-npm: schreibt auf, was es sieht. Eine .npmrc aus dem PR könnte sonst ein Token an eine fremde Adresse schicken.
    const bin = join(wurzel, 'bin')
    mkdirSync(bin)
    writeFileSync(join(bin, 'npm'), '#!/bin/sh\npwd > npm-sah\nenv >> npm-sah\nmkdir -p node_modules\n')
    chmodSync(join(bin, 'npm'), 0o755)
    process.env.PATH = `${bin}:${pfad}`
    process.env.GH_TOKEN = 'geheim'
    buehne.zusammen(eins, drei, drei)
    buehne.stelle(drei)
    delete process.env.GH_TOKEN
    process.env.PATH = pfad
    const sah = readFileSync(join(ordner, 'npm-sah'), 'utf8')
    // Ersatz-git: der Checkout meldet Erfolg, der Status nennt trotzdem eine Abweichung
    const echt = execFileSync('sh', ['-c', 'command -v git'], { encoding: 'utf8', timeout: 10_000 }).trim()
    writeFileSync(join(bin, 'git'), `#!/bin/sh\ncase "$*" in *"status --porcelain") echo " D shared/z.ts" ;; *) exec '${echt}' "$@" ;; esac\n`, { mode: 0o755 })
    process.env.PATH = `${bin}:${pfad}`
    assert.throws(() => ohnePakete.checkeAus(eins), /^Error: Stand unvollständig ausgecheckt$/, 'unvollständiger Stand trotz Exit 0')
    process.env.PATH = pfad
    assert.equal(sah.includes('PATH=') && !sah.includes('geheim'), true, 'npm sieht kein Token')
  }
  const kaputt = commit(eins, { 'package-lock.json': '{kaputt' })
  assert.throws(() => {
    buehne.zusammen(eins, kaputt, kaputt)
    buehne.stelle(kaputt)
  }, /^Error: npm ci Exit \d+: npm [^\n]+$/, 'npm-Fehler nennt Exit und die erste Zeile')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('zug-tests-buehne.test: grün')
