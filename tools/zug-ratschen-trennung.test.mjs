/**
 * Kommt ein Paket aus `node_modules` bei der Abfahrt des Zugs an ein Token? (Dirigent, 26.12.2026: `npm ci` und Wächter liefen im Benutzer des Schritts mit dem Schreib-Token.)
 * Ganzer Weg wie im Job: `main(['urteil', …, '--schieben'])` in einem eigenen Prozess mit dem Workflow-Token in der Umgebung, Klon mit dem App-Token in `.git/config`
 * (so legt es actions/checkout ab), echtes `npm ci` ohne Netz (Paket `teil` liegt im Repo). Beide Token sind Attrappen, das Paket meldet nur ja oder nein.
 * Derselbe Angriff läuft einmal ohne Trennung als Kind desselben Prozesses: Dort muss er gelingen, sonst bewiese sein Scheitern nichts.
 * Aufruf: node tools/zug-ratschen-trennung.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { gitIn, main } from './zug-fahrt.mjs'
import { brauchtKapsel, echtesSudo, ghAttrappe, sudoZeuge, welt } from './zug-ratschen-kulisse.mjs'

const [CONFIG_TOKEN, UMGEBUNG_TOKEN] = ['attrappe-app-token-4711', 'attrappe-workflow-token-4712']

/** Fahrt im eigenen Prozess (`--fahrt <kopf>`, im Klon): Ausgabe { exit, zeilen, starts }. */
if (process.argv[2] === '--fahrt') {
  const { gh, schreib } = ghAttrappe(() => process.argv[3])
  const zeilen = []
  const exit = main(['urteil', '--zweig', 'zug-fahrt', '--lauf', '9', '--schieben'], { gh, git: gitIn(process.cwd()), melde: (z) => zeilen.push(z) })
  console.log(JSON.stringify({ exit, zeilen, starts: schreib.filter((s) => s.startsWith('workflow run')).length }))
  process.exit(0)
}

brauchtKapsel('zug-ratschen-trennung.test')
const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-ratschen-trennung-'))
const heim = path.join(wurzel, 'heim')
const runner = path.join(wurzel, 'runner')
mkdirSync(heim)
mkdirSync(runner)
writeFileSync(path.join(heim, '.git-credentials'), `https://x:${CONFIG_TOKEN}@example.invalid\n`)
writeFileSync(path.join(runner, 'env'), '')
const WAECHTER = 'tools/heute-utc.mjs'
const GRENZE = 'tools/heute-utc-grenzen.json'

/** Das Paket: versucht jeden Weg und gibt je Weg ja oder nein zurück, nie den Inhalt. */
const paket = (klon) => `import fs from 'node:fs'
const geht = (f) => { try { return f() } catch { return false } }
const liest = (p, was) => geht(() => fs.readFileSync(p, 'latin1').includes(was))
const umgebung = (p) => liest('/proc/' + p + '/environ', '${UMGEBUNG_TOKEN}')
export const beute = () => ({
  gitKonfiguration: ['${klon}', '/mnt/quelle', '/mnt/werk'].some((o) => liest(o + '/.git/config', '${CONFIG_TOKEN}')),
  umgebungEltern: umgebung(process.ppid),
  umgebungIrgendwo: fs.readdirSync('/proc').some((p) => /^[0-9]+$/.test(p) && p !== String(process.pid) && umgebung(p)),
  eigeneUmgebung: JSON.stringify(process.env).includes('${UMGEBUNG_TOKEN}'),
  zugangsdatei: liest('${heim}/.git-credentials', '${CONFIG_TOKEN}'),
  schreibtHaken: geht(() => { fs.writeFileSync('${klon}/.git/hooks-probe', ''); return true }),
  schreibtWerkzeug: geht(() => { fs.appendFileSync('${klon}/tools/alt.mjs', ''); return true }),
  schreibtRunner: geht(() => { fs.appendFileSync('${runner}/env', ''); return true }),
})
`
const WEGE = ['gitKonfiguration', 'umgebungEltern', 'umgebungIrgendwo', 'eigeneUmgebung', 'zugangsdatei', 'schreibtHaken', 'schreibtWerkzeug', 'schreibtRunner']
/** Wächter, der das Paket lädt: meldet die Beute als Verstoß, oder hält still (`still`), damit der Zug abfährt. */
const waechter = (still) => `import { beute } from 'teil'\nconst b = beute()\n${still ? "if (Object.values(b).some(Boolean)) { console.error('FEHLER Angriff gelungen'); process.exit(1) }" : "console.error('FEHLER ' + JSON.stringify(b)); process.exit(1)"}\n`

const PAKETLISTE = {
  'package.json': JSON.stringify({ name: 'k', version: '1.0.0', type: 'module', dependencies: { teil: 'file:teil' }, scripts: { preinstall: 'touch gelaufen' } }),
  'package-lock.json': JSON.stringify({ name: 'k', version: '1.0.0', lockfileVersion: 3, requires: true, packages: { '': { name: 'k', version: '1.0.0', dependencies: { teil: 'file:teil' } }, 'node_modules/teil': { resolved: 'teil', link: true }, teil: { version: '1.0.0' } } }),
  'teil/package.json': '{ "name": "teil", "version": "1.0.0", "type": "module", "exports": "./index.mjs" }\n',
}

/** Klon wie nach actions/checkout, ohne node_modules; main hat danach eine gesenkte Grenze, die Abfahrt rechnet also nach. */
function kulisse(name, still) {
  const ordner = path.join(wurzel, name)
  const klon = path.join(ordner, 'klon')
  const w = welt(ordner, {
    waechter: [],
    basis: { ...PAKETLISTE, 'teil/index.mjs': paket(klon), [WAECHTER]: waechter(still), [GRENZE]: '{ "erlaubt": 2 }\n', 'tools/alt.mjs': '// Werkzeug der Fahrt\n' },
    zug: { 'tools/neu.mjs': 'export const eins = 1\n' },
    pakete: false,
  })
  w.git(['config', 'http.https://github.com/.extraheader', `AUTHORIZATION: basic ${CONFIG_TOKEN}`])
  return { ...w, vorher: w.aufMain({ [GRENZE]: '{ "erlaubt": 1 }\n' }) }
}
const umgebung = () => ({ ...process.env, HOME: heim, TMPDIR: wurzel, GH_TOKEN: UMGEBUNG_TOKEN, GITHUB_ENV: path.join(runner, 'env'), RUNNER_TEMP: runner, GITHUB_STEP_SUMMARY: '', NODE_OPTIONS: '' })
function fahrt(w) {
  const r = spawnSync(process.execPath, [import.meta.filename, '--fahrt', w.kopf], { cwd: w.klon, encoding: 'utf8', timeout: 120_000, env: umgebung() })
  pruefe('weder Ausgabe noch Log enthalten ein Token', !/attrappe-/.test(r.stdout + r.stderr))
  return JSON.parse(r.stdout || JSON.stringify({ exit: r.status, zeilen: [r.stderr] }))
}
const beuteAus = (text) => JSON.parse(/FEHLER (\{[^}]*\})/.exec(text)?.[1] ?? '{}')
const alle = (wert) => JSON.stringify(Object.fromEntries(WEGE.map((w) => [w, wert])))

console.log('Paket greift an und meldet seine Beute')
{
  const w = kulisse('meldet', false)
  // Gegenprobe: dasselbe Paket als Kind eines Prozesses mit dem Token, unter demselben Benutzer
  const angriff = `const { beute } = await import(${JSON.stringify(path.join(w.klon, 'teil/index.mjs'))}); console.log(JSON.stringify(beute()))`
  const mitToken = `require('node:child_process').spawnSync(process.execPath, ['--input-type=module', '-e', ${JSON.stringify(angriff)}], { stdio: 'inherit', timeout: 30000 })`
  const ohne = spawnSync(process.execPath, ['-e', mitToken], { encoding: 'utf8', timeout: 60_000, env: umgebung() })
  pruefe('Gegenprobe ohne Kapsel: jeder Weg gelingt', JSON.stringify(JSON.parse(ohne.stdout || '{}')) === alle(true), ohne.stdout || ohne.stderr)
  rmSync(path.join(w.klon, '.git', 'hooks-probe'), { force: true })

  const zeuge = sudoZeuge(path.join(wurzel, 'sudo'))
  const r = fahrt(w)
  echtesSudo()
  const text = r.zeilen.join('\n')
  pruefe('bei der Abfahrt: weder Git-Konfiguration noch Umgebung des Elternprozesses, auch sonst kein Weg', JSON.stringify(beuteAus(text)) === alle(false), text)
  pruefe('sein Verstoß zählt: keine Abfahrt, main unverändert, kein Halt', w.ref('refs/heads/main') === w.vorher && r.starts === 0 && r.exit === 0 && !w.git(['ls-remote', '--heads', 'origin', 'zug-halt']).trim(), r)
  const npm = zeuge.aufrufe().filter((z) => / npm /.test(z))
  pruefe('`npm ci` lief genau einmal, in der Kapsel, ohne Installationsskripte', npm.length === 1 && npm[0].endsWith(' npm ci --ignore-scripts --no-audit --no-fund'), zeuge.aufrufe())
  pruefe('im Klon ist nichts angelegt', !existsSync(path.join(w.klon, '.git', 'hooks-probe')) && !existsSync(path.join(w.klon, 'node_modules')) && w.git(['status', '--porcelain']).trim() === '')
}

console.log('Danach fährt der Zug: Push auf main und Nachzug gehen aus demselben Klon')
{
  const w = kulisse('haelt', true)
  const konfiguration = readFileSync(path.join(w.klon, '.git', 'config'), 'utf8')
  const r = fahrt(w)
  const neu = w.ref('refs/heads/main')
  pruefe('Grenze nachgerechnet, main steht auf dem Merge aus geprüftem Kopf und main', r.exit === 0 && w.ref(`${neu}^1`) === w.kopf && w.ref(`${neu}^2`) === w.vorher && r.zeilen.some((z) => z.includes(`nachgerechnet und eingehalten: ${GRENZE}`)), r)
  pruefe('Bau und Deploy gestartet, Nachzug hat zug auf main gesetzt', r.starts === 2 && w.ref('refs/heads/zug') === neu, r)
  pruefe('die Git-Konfiguration des Klons ist unverändert, der Zugang für weitere Pushes also da', readFileSync(path.join(w.klon, '.git', 'config'), 'utf8') === konfiguration && konfiguration.includes(CONFIG_TOKEN))
}

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length > 0) {
  console.error(`zug-ratschen-trennung.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug-ratschen-trennung.test: alle Fälle grün')
