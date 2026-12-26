/**
 * Tests für tools/zug-ratschen.mjs: Regeln mit festen Werten, Liste der Grenzdateien gegen tools/commit-data.sh, Umgebung und Ordner des Wächters mit einem
 * Ersatzwächter in einem Wegwerf-Repo, `npm ci` echt mit leerer Sperrdatei (ohne Netz). Aufruf: node tools/zug-ratschen.test.mjs
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { BAU_BETREFF, BAU_KENNUNG, RATSCHEN, formFehler, gestiegen, grundVon, installierePakete, istGrenzdatei, rechneNach, werkzeugDateien } from './zug-ratschen.mjs'
import { BAU, npmErsatz, nurLinux, welt } from './zug-ratschen-kulisse.mjs'

nurLinux('zug-ratschen.test')

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const REPO = path.resolve(import.meta.dirname, '..')
const lies = (p) => readFileSync(path.join(REPO, p), 'utf8')
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-ratschen-test-'))
// Nie im Repo stehen: ein falsch gestartetes `npm ci` leerte sonst dessen node_modules (26.12.2026, Mutant ohne cwd).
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

console.log('Pakete: echtes npm ci ohne Netz')
{
  const o = path.join(wurzel, 'npm')
  mkdirSync(o)
  const paket = { name: 'kulisse', version: '1.0.0', scripts: { postinstall: 'echo x > gelaufen.txt' } }
  writeFileSync(path.join(o, 'package.json'), JSON.stringify(paket))
  writeFileSync(path.join(o, 'package-lock.json'), JSON.stringify({ name: 'kulisse', version: '1.0.0', lockfileVersion: 3, packages: { '': { name: 'kulisse', version: '1.0.0', hasInstallScript: true } } }))
  let gut = true
  try {
    installierePakete(o)
  } catch (e) {
    gut = grundVon(e)
  }
  pruefe('passende Sperrdatei → ohne Fehler, Installationsskript lief nicht', gut === true && !existsSync(path.join(o, 'gelaufen.txt')), gut)
  rmSync(path.join(o, 'package-lock.json'))
  let grund = ''
  try {
    installierePakete(o)
  } catch (e) {
    grund = grundVon(e)
  }
  pruefe('ohne Sperrdatei → Fehler (nie freie Versionen)', /npm (error|ERR!)/i.test(grund), grund)
}

console.log('Ordner und Umgebung des Wächters')
{
  const WAECHTER = 'tools/heute-utc.mjs'
  const GRENZE = 'tools/heute-utc-grenzen.json'
  /** Ersatzwächter: meldet, was er sieht, und scheitert, damit die Meldung im Grund steht. */
  const MELDER = [
    "import { existsSync, readFileSync, readdirSync } from 'node:fs'",
    "const i = process.argv.indexOf('--quelle') + 1",
    "const stand = process.argv[i]",
    "const geheim = Object.keys(process.env).filter((k) => /TOKEN|SECRET|^GITHUB_|^NODE_OPTIONS$/.test(k))",
    "const sicht = { geheim, akRoot: process.env.AK_ROOT === stand, ordner: process.cwd(), pfad: Boolean(process.env.PATH), cwd: readdirSync('.').sort(), stand: existsSync(stand + '/data/nur-stand.txt') && readFileSync(stand + '/tools/zug.mjs', 'utf8'), grenze: process.argv.at(-1) === stand + '/tools/heute-utc-grenzen.json' }",
    "console.error('erste Zeile ohne Urteil\\nFEHLER ' + JSON.stringify(sicht) + '\\nhöchstens zwei ' + 'x'.repeat(900) + '\\nhöchstens drei')",
    'process.exit(1)',
  ].join('\n')
  const w = welt(path.join(wurzel, 'w1'), {
    waechter: [],
    basis: { [WAECHTER]: MELDER, [GRENZE]: '{ "erlaubt": 2 }\n', [path.posix.join('data', 'nur-stand.txt')]: 'x\n', 'docs/a.md': 'x\n', 'public/a.txt': 'x\n', 'daniel-zum-abarbeiten/a.md': 'x\n', 'shared/a.ts': '\n' },
    zug: { 'tools/zug.mjs': 'aus dem Zug\n' },
  })
  w.aufMain({ [GRENZE]: '{ "erlaubt": 1 }\n' })
  w.git(['checkout', '-q', '--detach', w.kopf])
  w.git(['merge', '-q', '--no-edit', 'origin/main'])
  const kopf = w.git(['rev-parse', 'HEAD']).trim()
  Object.assign(process.env, { GH_TOKEN: 'geheim', GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug', MEIN_SECRET: 'x' })
  const npm = npmErsatz(path.join(wurzel, 'npm-ersatz'), ':')
  const grund = rechneNach(w.git, kopf, [GRENZE])
  for (const k of ['GH_TOKEN', 'GITHUB_EVENT_NAME', 'GITHUB_BASE_REF', 'MEIN_SECRET']) delete process.env[k]
  const [, meldung, sicht, rest] = /json: (FEHLER (\{.*?\}); (.*))$/.exec(grund) ?? []
  const s = JSON.parse(sicht ?? '{}')
  pruefe('kein Token, kein GITHUB_* beim Wächter, PATH und AK_ROOT da', s.geheim?.length === 0 && s.pfad === true && s.akRoot === true, grund)
  pruefe('er liest den zusammengeführten Stand und dessen Grenzdatei', s.stand === 'aus dem Zug\n' && s.grenze === true, s)
  pruefe('er läuft im Code von main: ohne Daten, Doku und ohne Datei des Zugs', s.cwd?.join() === '.gitignore,package-lock.json,package.json,shared,tools', s.cwd)
  pruefe('Grund: höchstens zwei Zeilen mit dem Verstoß, gekürzt auf 600 Zeichen', /^höchstens zwei x+$/.test(rest) && meldung.length === 600, rest)
  pruefe('npm: ein Aufruf mit Sperrdatei und ohne Installationsskripte, ebenfalls ohne Token', npm.aufrufe().join() === 'ci --ignore-scripts --no-audit --no-fund' && npm.umgebung().some((z) => z.startsWith('PATH=')) && !npm.umgebung().some((z) => /TOKEN|SECRET|^GITHUB_/.test(z)), npm.aufrufe())
  pruefe('Messordner: eigener Name im Temp-Ordner', s.ordner?.startsWith(path.join(wurzel, 'zug-ratschen-')) && s.ordner.endsWith('/main'), s.ordner)
  pruefe('Messordner ist weg', !readdirSync(wurzel).some((o) => /^zug-ratschen-(?!test)/.test(o)), readdirSync(wurzel))

  const mitWaechter = (text) => rechneNach(w.git, w.aufMain({ [WAECHTER]: text }), [GRENZE])
  const drei = mitWaechter("console.error('höchstens eins\\nhöchstens zwei\\nhöchstens drei')\nprocess.exit(1)\n")
  pruefe('drei Zeilen mit Verstoß → die ersten zwei', drei.endsWith('json: höchstens eins; höchstens zwei'), drei)
  const still = mitWaechter('process.exit(1)\n')
  pruefe('Wächter scheitert ohne ein Wort → der Grund nennt den Befehl', /: Wächter ohne Urteil, Command failed: \S+ tools\/heute-utc\.mjs --quelle /.test(still), still)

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
