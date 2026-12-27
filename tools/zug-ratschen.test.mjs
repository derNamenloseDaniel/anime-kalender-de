/**
 * Tests für tools/zug-ratschen.mjs: Regeln mit festen Werten, Liste der Grenzdateien gegen tools/commit-data.sh, Umgebung und Ordner des Wächters mit einem
 * Ersatzwächter in einem Wegwerf-Repo, Kapsel echt. Dass ein Paket in ihr an kein Token kommt: tools/zug-ratschen-trennung.test.mjs. Aufruf: node tools/zug-ratschen.test.mjs
 */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { BAU_BETREFF, BAU_KENNUNG, RATSCHEN, formFehler, gestiegen, grundVon, istGrenzdatei, rechneNach, werkzeugDateien } from './zug-ratschen.mjs'
import { BAU, brauchtKapsel, echtesSudo, sudoZeuge, welt } from './zug-ratschen-kulisse.mjs'

brauchtKapsel('zug-ratschen.test')

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const REPO = path.resolve(import.meta.dirname, '..')
const lies = (p) => readFileSync(path.join(REPO, p), 'utf8')
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-ratschen-test-'))
// Nie im Repo stehen: ein falsch gestarteter Befehl träfe sonst dessen Dateien (26.12.2026, `npm ci` eines Mutanten ohne cwd).
process.chdir(wurzel)
process.env.TMPDIR = wurzel

console.log('Liste und Kennung passen zum Bestandsbau')
{
  const commitData = lies('tools/commit-data.sh')
  const geschrieben = [...commitData.matchAll(/^\s*hinzu (tools\/\S+)$/gm)].map((m) => m[1])
  pruefe('jede Grenzdatei, die commit-data.sh schreibt, hat einen Wächter, und keine mehr', geschrieben.length === 9 && geschrieben.sort().join() === Object.keys(RATSCHEN).sort().join(), geschrieben)
  const skripte = Object.values(RATSCHEN).map((r) => r.skript)
  const npm = JSON.parse(lies('package.json')).scripts['check:kalender-plausibilitaet']
  pruefe('jeder Wächter ist der, den commit-data.sh zum Senken aufruft', skripte.every((s) => commitData.includes(`${s} --festschreiben`) || npm === `tsx ${s}`), skripte)
  const wert = (name) => new RegExp(`^${name}="(.*)"$`, 'm').exec(commitData)[1]
  pruefe('Kennung = BOT_NAME und BOT_MAIL', BAU_KENNUNG === `${wert('BOT_NAME')} <${wert('BOT_MAIL')}>` && BAU_KENNUNG === `${BAU.name} <${BAU.mail}>`, BAU_KENNUNG)
  pruefe('Betreff = Aufruf in bestand-bauen.yml', lies('.github/workflows/bestand-bauen.yml').includes(`bash tools/commit-data.sh "${BAU_BETREFF}"`))
  pruefe('nur genau diese Dateien', istGrenzdatei('tools/umfang-grenzen.json') && !['tools/umfang-grenzen.jsonc', 'x/tools/umfang-grenzen.json', 'tools/umfang-pruefen.mjs', 'toString'].some(istGrenzdatei))
}

console.log('Form des Commits')
{
  const gut = { verfasser: 'github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>', einreicher: 'github-actions[bot] <41898282+github-actions[bot]@users.noreply.github.com>', eltern: ['a'], betreff: 'chore(data): Bestand neu gebaut' }
  pruefe('Bestandsbau → kein Fehler', formFehler(gut) === '', formFehler(gut))
  for (const [teil, soll] of [
    [{ verfasser: 'github-actions[bot] <x@example.invalid>' }, 'Verfasser github-actions[bot] <x@example.invalid>, nicht der Bestandsbau'],
    [{ einreicher: 'GitHub <noreply@github.com>' }, 'eingereicht von GitHub <noreply@github.com>, nicht vom Bestandsbau'],
    [{ betreff: 'x' }, 'Betreff „x“, nicht „chore(data): Bestand neu gebaut“'],
    [{ eltern: ['a', 'b'] }, '2 Eltern statt einem'],
    [{ eltern: [] }, '0 Eltern statt einem'],
  ]) pruefe(soll, formFehler({ ...gut, ...teil }) === soll, formFehler({ ...gut, ...teil }))
}

console.log('Gesunken oder gestiegen')
for (const [name, alt, neu, soll] of [
  ['gleich', { erlaubt: 5 }, { erlaubt: 5 }, []],
  ['eins weniger', { erlaubt: 5 }, { erlaubt: 4 }, []],
  ['eins mehr', { erlaubt: 5 }, { erlaubt: 6 }, ['erlaubt 5 → 6']],
  ['verschachtelt, mittlerer Wert steigt', { u: { a: { x: 3 }, b: { x: 3 }, c: { x: 3 } } }, { u: { a: { x: 2 }, b: { x: 4 }, c: { x: 1 } } }, ['u/b/x 3 → 4']],
  ['neuer Schlüssel mit 0', { v: {} }, { v: { neu: 0 } }, []],
  ['neuer Schlüssel mit 1', { v: {} }, { v: { neu: 1 } }, ['v/neu 0 → 1']],
  ['neuer Ast', {}, { v: { neu: 2 } }, ['v/neu 0 → 2']],
  ['Schlüssel entfällt (stumme Pfade: Datei erledigt)', { code: { 'a.mjs': 2, 'b.mjs': 1 } }, { code: { 'b.mjs': 1 } }, []],
  ['Liste kürzer, anderer Eintrag', { bekannt: ['a', 'b'] }, { bekannt: ['c'] }, []],
  ['Liste länger', { bekannt: ['a'] }, { bekannt: ['a', 'b'] }, ['bekannt 1 → 2']],
  ['neue leere Liste', {}, { bekannt: [] }, []],
  ['Zahl wird Liste', { bekannt: 9 }, { bekannt: ['a'] }, ['bekannt 0 → 1']],
  ['Liste wird Zahl', { bekannt: ['a', 'b', 'c'] }, { bekannt: 2 }, ['bekannt 0 → 2']],
  ['Hinweistext frei', { _hinweis: 'alt', erlaubt: 1 }, { _hinweis: 'neu', erlaubt: 1 }, []],
  ['Zahl wird Text', { erlaubt: 5 }, { erlaubt: '999' }, ['erlaubt ist "999"']],
  ['Zahl wird null', { erlaubt: 5 }, { erlaubt: null }, ['erlaubt ist null']],
]) pruefe(name, JSON.stringify(gestiegen(alt, neu)) === JSON.stringify(soll), gestiegen(alt, neu))

console.log('Grund eines Fehlers')
for (const [name, e, soll] of [
  ['stderr vor message', { stderr: 'npm error code E404\nmehr', message: 'Command failed' }, 'npm error code E404'],
  ['Absturz von Node: die Fehlerzeile, nicht die Fundstelle', { stderr: "node:fs:1590\n  const result = new Error(\n        ^\n\nError: ENOENT: no such file or directory, scandir 'x'\n    at readdirSync\n" }, "Error: ENOENT: no such file or directory, scandir 'x'"],
  ['benannter Fehler', { stderr: 'file:///x.mjs:1\nTypeError: x is not a function' }, 'TypeError: x is not a function'],
  ['ohne Fehlerwort die erste Zeile', { stderr: ' erste \nzweite' }, 'erste'],
  ['nur message', new Error('tar fehlt'), 'tar fehlt'],
  ['git', { stderr: 'warning: x\nfatal: path not in\n' }, 'fatal: path not in'],
  ['mitLimit', new Error('FEHLER: npm ci nach 120 s abgebrochen'), 'FEHLER: npm ci nach 120 s abgebrochen'],
]) pruefe(name, grundVon(e) === soll, grundVon(e))

console.log('Dateien des Messwerkzeugs')
{
  const o = path.join(wurzel, 'huelle')
  mkdirSync(path.join(o, 'tools', 'b'), { recursive: true })
  const schreibe = { 'tools/a.mjs': "import { b } from './b.mjs'\nimport './b'\nimport ts from 'typescript'\n", 'tools/b.mjs': "export * from './c.mjs'\n", 'tools/c.mjs': "import './a.mjs'\n", 'tools/d.mjs': '', 'konfig.js': "import './tools/e.mjs'\n", 'tools/e.mjs': '' }
  for (const [p, t] of Object.entries(schreibe)) writeFileSync(path.join(o, p), t)
  const ohne = werkzeugDateien(o, { skript: 'tools/a.mjs' })
  pruefe('Skript, mittelbare Importe (auch im Kreis), Sperrdatei; kein Ordner, kein Paket, nichts Unbeteiligtes', ohne.sort().join() === 'package-lock.json,tools/a.mjs,tools/b.mjs,tools/c.mjs', ohne)
  const mit = werkzeugDateien(o, { skript: 'tools/d.mjs', konfig: 'konfig.js' })
  pruefe('Konfiguration samt ihren Importen', mit.sort().join() === 'konfig.js,package-lock.json,tools/d.mjs,tools/e.mjs', mit)
  for (const [grenze, ...dazu] of [
    ['tools/stumme-pfade-grenzen.json', 'eslint.stumm.config.js', 'tools/eslint-datei-url-pfad.mjs'],
    ['tools/kalender-plausibilitaet-grenzen.json', 'tsconfig.json', 'pipeline/lib/kalender-plausibilitaet.ts'],
    ['tools/erstausgabe-abruf-grenze.json', 'tsconfig.json', 'pipeline/lib/erstausgabe-ankuendigung.ts'],
  ]) {
    const echt = werkzeugDateien(REPO, RATSCHEN[grenze])
    pruefe(`${grenze}: echtes Werkzeug samt ${dazu.join(' und ')}`, dazu.every((d) => echt.includes(d)), dazu)
  }
}

console.log('Ordner und Umgebung des Wächters')
{
  const WAECHTER = 'tools/heute-utc.mjs'
  const GRENZE = 'tools/heute-utc-grenzen.json'
  /** Ersatzwächter: meldet, was er sieht, und scheitert, damit die Meldung im Grund steht. */
  const MELDER = [
    "import { execFileSync } from 'node:child_process'",
    "import { readFileSync, readdirSync } from 'node:fs'",
    "const i = process.argv.indexOf('--quelle') + 1",
    "const stand = process.argv[i]",
    "const git = (...a) => execFileSync('git', ['-C', stand, ...a], { encoding: 'utf8', timeout: 20000 }).trim()",
    "const sicht = { variablen: Object.keys(process.env).sort(), main: git('rev-parse', 'origin/main'), kopf: git('rev-parse', 'HEAD'), akRoot: process.env.AK_ROOT === stand, ordner: process.cwd(), cwd: readdirSync('.').sort(), stand: readFileSync(stand + '/tools/zug.mjs', 'utf8'), public: readdirSync(stand + '/public'), ordnerDesStands: readdirSync(stand).filter((o) => o !== '.git').sort(), grenze: process.argv.at(-1) === stand + '/tools/heute-utc-grenzen.json' }",
    "console.error('erste Zeile ohne Urteil\\nFEHLER ' + JSON.stringify(sicht) + '\\nhöchstens zwei ' + 'x'.repeat(900) + '\\nhöchstens drei')",
    'process.exit(1)',
  ].join('\n')
  const w = welt(path.join(wurzel, 'w1'), {
    waechter: [],
    basis: { [WAECHTER]: MELDER, [GRENZE]: '{ "erlaubt": 2 }\n', [path.posix.join('data', 'nur-stand.txt')]: 'x\n', 'docs/a.md': 'x\n', 'public/a.txt': 'x\n', [path.posix.join('public', 'data', 'a.txt')]: 'x\n', 'daniel-zum-abarbeiten/a.md': 'x\n', 'shared/a.ts': '\n' },
    zug: { 'tools/zug.mjs': 'aus dem Zug\n' },
  })
  const mainKopf = w.aufMain({ [GRENZE]: '{ "erlaubt": 1 }\n' })
  w.git(['checkout', '-q', '--detach', w.kopf])
  w.git(['merge', '-q', '--no-edit', 'origin/main'])
  const kopf = w.git(['rev-parse', 'HEAD']).trim()
  Object.assign(process.env, { GH_TOKEN: 'geheim', GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug', MEIN_SECRET: 'x' })
  const sudo = sudoZeuge(path.join(wurzel, 'sudo'))
  const grund = rechneNach(w.git, kopf, [GRENZE])
  for (const k of ['GH_TOKEN', 'GITHUB_EVENT_NAME', 'GITHUB_BASE_REF', 'MEIN_SECRET']) delete process.env[k]
  echtesSudo()
  const [, meldung, sicht, rest] = /json: (FEHLER (\{.*?\}); (.*))$/.exec(grund) ?? []
  const s = JSON.parse(sicht ?? '{}')
  const erlaubt = ['AK_ROOT', 'GIT_CONFIG_COUNT', 'GIT_CONFIG_KEY_0', 'GIT_CONFIG_VALUE_0', 'HOME', 'LANG', 'PATH', 'TMPDIR']
  pruefe('der Wächter sieht nur die Variablen der Kapsel und seine eigenen, AK_ROOT zeigt auf den Stand', s.variablen?.join() === erlaubt.join() && s.akRoot === true, grund)
  pruefe('git im Stand: Kopf ist der zusammengeführte, origin/main der von main', s.kopf === kopf && s.main === mainKopf && kopf !== mainKopf, s)
  pruefe('er liest den zusammengeführten Stand und dessen Grenzdatei', s.stand === 'aus dem Zug\n' && s.grenze === true, s)
  pruefe('er läuft im Code von main, ohne Daten und Doku', s.cwd?.join() === '.git,.gitignore,node_modules,package-lock.json,package.json,public,shared,tools', s.cwd)
  pruefe('Grund: höchstens zwei Zeilen mit dem Verstoß, gekürzt auf 600 Zeichen', /^höchstens zwei x+$/.test(rest) && meldung.length === 600, rest)
  pruefe('schon der Aufruf der Kapsel trägt kein Token', sudo.variablen().includes('PATH') && !sudo.variablen().some((n) => /TOKEN|SECRET|^GITHUB_/.test(n)), sudo.variablen())
  pruefe('er steht im Werk der Kapsel', s.ordner === '/mnt/werk', s.ordner)
  pruefe('Messordner: eigener Name im Temp-Ordner', sudo.orte().length > 0 && sudo.orte().every((o) => o.startsWith(path.join(wurzel, 'zug-ratschen-'))), sudo.orte())
  pruefe('Messordner ist weg', !readdirSync(wurzel).some((o) => /^zug-ratschen-(?!test)/.test(o)), readdirSync(wurzel))

  pruefe('ohne Daten und Doku auf der Platte, die er nicht liest', s.ordnerDesStands?.join() === '.gitignore,package-lock.json,package.json,public,shared,tools,web' && s.public?.join() === 'a.txt', s)

  const mitDaten = Object.entries(RATSCHEN).filter(([, r]) => r.skript.endsWith('.ts'))
  const LIEST = "import { readFileSync } from 'node:fs'\nfor (const p of ['/data/nur-stand.txt', '/public/data/a.txt']) if (readFileSync(process.env.AK_ROOT + p, 'utf8') !== 'x\\n') process.exit(1)\n"
  for (const [grenze, { skript }] of mitDaten) {
    const gemessen = rechneNach(w.git, w.aufMain({ [skript]: LIEST, 'tsconfig.json': '{}\n' }), [grenze])
    pruefe(`${grenze}: dieser Wächter findet die Daten im Stand`, mitDaten.length === 2 && gemessen === '', gemessen)
  }

  const mitWaechter = (text) => rechneNach(w.git, w.aufMain({ [WAECHTER]: text }), [GRENZE])
  const drei = mitWaechter("console.error('höchstens eins\\nhöchstens zwei\\nhöchstens drei')\nprocess.exit(1)\n")
  pruefe('drei Zeilen mit Verstoß → die ersten zwei', drei.endsWith('json: höchstens eins; höchstens zwei'), drei)
  const still = mitWaechter('process.exit(1)\n')
  pruefe('Wächter scheitert ohne ein Wort → der Grund nennt den Exit', /: Wächter ohne Urteil, Kapsel Exit 1: ohne Ausgabe$/.test(still), still)

  const ohneGit = rechneNach(() => {
    throw Object.assign(new Error('x'), { stderr: 'fatal: not a git repository' })
  }, kopf, [GRENZE])
  pruefe('git scheitert → Grund, kein Wurf', ohneGit === 'neue Grenze nicht nachgerechnet (fatal: not a git repository)', ohneGit)
}

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length > 0) {
  console.error(`zug-ratschen.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug-ratschen.test: alle Fälle grün')
