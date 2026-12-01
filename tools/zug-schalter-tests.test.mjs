/**
 * Tests für tools/zug-schalter-tests.mjs (Wächter: kein Test hängt am eingecheckten Zug-Schalter). Fixture-Wurzel mit eigenem
 * tools/-Ordner; je Schreibweise ein roter Fall, dazu die Grünfälle und der Prozess (Exit, Ergebniszeile, Eintrag in check:logic).
 */
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { AUSNAHMEN, leserVon, pruefeAlle } from './zug-schalter-tests.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const hier = path.dirname(fileURLToPath(import.meta.url))
const wurzel = fs.mkdtempSync(path.join(os.tmpdir(), 'zug-schalter-tests-'))
fs.mkdirSync(path.join(wurzel, 'tools'))
const lege = (name, text) => fs.writeFileSync(path.join(wurzel, 'tools', name), text)
lege('zug-aktiv.mjs', "export const schalterDatei = (env = process.env) => env.X || 'a.json'\nexport function leseZugAktiv(datei = schalterDatei()) { return datei === '' }\nif (process.argv[1]) process.exit(leseZugAktiv() ? 0 : 1)\n")
lege('leser.mjs', [
  "import { leseZugAktiv } from './zug-aktiv.mjs'",
  'export function main(argv, gh, melde, zugAktiv = leseZugAktiv()) { return zugAktiv }',
  'export const huelle = (argv, zugAktiv) => main(argv, null, null, zugAktiv)',
  'export function welt({ gh, zugAktiv: schalter = leseZugAktiv } = {}) { return schalter }',
  'export const ohneSchalter = (a, b = 1) => a + b',
].join('\n'))
lege('cli.mjs', "import { main } from './leser.mjs'\nprocess.exit(main(process.argv.slice(2), null, null) ? 0 : 1)\n")
lege('nur-import.mjs', "import { main } from './leser.mjs'\nexport const x = () => main([], 1, 2, false)\n")
lege('start.sh', '#!/usr/bin/env bash\nif node tools/zug-aktiv.mjs; then echo an; fi\n')

const IMPORT = "import { main, huelle, welt, ohneSchalter } from './leser.mjs'\nimport { leseZugAktiv } from './zug-aktiv.mjs'\nimport { spawnSync } from 'node:child_process'\n"
const ROT = {
  'Anlass zug-freigabe.test.mjs:72: main ohne vierten Parameter': "main(['9'], gh, melde)",
  'Alias-Import': "import { main as m } from './leser.mjs'\nm(['9'], 1, 2)",
  'Namensraum-Import': "import * as L from './leser.mjs'\nL.main(['9'], 1, 2)",
  'durchgereichter Parameter (huelle → main)': "huelle(['9'])",
  'ausdrücklich undefined': "main(['9'], 1, 2, undefined)",
  'Spread vor der Schalter-Stelle': "const a = [['9'], 1, 2]\nmain(...a)",
  'destrukturiert: Objekt ohne zugAktiv': 'welt({ gh: 1 })',
  'destrukturiert: Variable statt Objekt': 'const o = {}\nwelt(o)',
  'destrukturiert: Spread im Objekt': 'const o = {}\nwelt({ ...o })',
  'destrukturiert: ganz ohne Argument': 'welt()',
  'leseZugAktiv() direkt': 'leseZugAktiv()',
  'Aufruf im if-Zweig und eingerückt': "if (true) {\n    main(['9'], 1, 2)\n}",
  'dynamischer Import eines Lesers': "const m = await import('./leser.mjs')",
  'startet ein Werkzeug, das den Schalter liest': "spawnSync(process.execPath, ['tools/cli.mjs'])",
  'startet zug-aktiv.mjs': "spawnSync(process.execPath, ['tools/zug-aktiv.mjs'])",
  'startet ein Skript, das zug-aktiv.mjs ruft': "spawnSync('bash', ['tools/start.sh'])",
}
const GRUEN = {
  'alle Parameter': "main(['9'], 1, 2, false)\nhuelle(['9'], true)\nwelt({ gh: 1, zugAktiv: () => false })\nleseZugAktiv('/x.json')",
  'Funktion ohne Schalter-Parameter': 'ohneSchalter(1)',
  'Stellung über schalterFest festgelegt': "import { schalterFest } from './zug-schalter-fest.mjs'\nschalterFest(false)\nmain(['9'], 1, 2)\nspawnSync(process.execPath, ['tools/cli.mjs'])",
  'Stellung über ZUG_SCHALTER_DATEI festgelegt': "process.env.ZUG_SCHALTER_DATEI = '/x.json'\nmain(['9'], 1, 2)",
  'Aufruf nur im Kommentar': "// main(['9'], gh, melde)\n/* leseZugAktiv() */",
  'Werkzeug nur genannt, kein Start': "const pfad = 'tools/cli.mjs'",
  'startet ein Werkzeug, das Leser nur mit Schalter ruft': "spawnSync(process.execPath, ['tools/nur-import.mjs'])",
  'gleichnamige Funktion aus anderem Modul': "import { main as fremd } from './anderes.mjs'\nfremd(['9'])",
}

console.log('Leser erkennen')
const leser = leserVon('leser.mjs', fs.readFileSync(path.join(wurzel, 'tools', 'leser.mjs'), 'utf8'))
pruefe('main: Stelle 4, huelle: Stelle 2 (durchgereicht), welt: Schlüssel zugAktiv, ohneSchalter: kein Leser', JSON.stringify([...leser].sort()) === JSON.stringify([['huelle', { index: 1, schluessel: null }], ['main', { index: 3, schluessel: null }], ['welt', { index: 0, schluessel: 'zugAktiv' }]]), [...leser])

const fall = (name, rumpf) => {
  for (const n of fs.readdirSync(path.join(wurzel, 'tools')).filter((d) => d.endsWith('.test.mjs'))) fs.rmSync(path.join(wurzel, 'tools', n))
  lege('fall.test.mjs', `${IMPORT}${rumpf}\n`)
  return pruefeAlle(wurzel)
}
console.log('Rotfälle (je Schreibweise ein Verstoß)')
for (const [name, rumpf] of Object.entries(ROT)) {
  const r = fall(name, rumpf)
  pruefe(name, r.verstoesse.length >= 1 && r.verstoesse.every((v) => v.startsWith('tools/fall.test.mjs:')), r.verstoesse)
}
pruefe('Anlass: Meldung nennt Zeile und Stelle', fall('', "main(['9'], gh, melde)").verstoesse.join() === 'tools/fall.test.mjs:4: main(…) ohne Schalter-Argument (Stelle 4)')
pruefe('Spread: Meldung „?“', /\? Spread-Argument/.test(fall('', 'main(...[1])').verstoesse.join()))
console.log('Grünfälle')
for (const [name, rumpf] of Object.entries(GRUEN)) {
  const r = fall(name, rumpf)
  pruefe(name, r.verstoesse.length === 0, r.verstoesse)
}
pruefe('Werkzeuge: zug-aktiv.mjs, cli.mjs, start.sh (nicht nur-import.mjs, leser.mjs)', fall('', '').werkzeuge === 3)
const ausnahme = Object.keys(AUSNAHMEN)[0]
fs.rmSync(path.join(wurzel, 'tools', 'fall.test.mjs'))
fs.writeFileSync(path.join(wurzel, ausnahme), `${IMPORT}main(['9'])\n`)
pruefe(`benannte Ausnahme ${ausnahme} wird übersprungen`, pruefeAlle(wurzel).verstoesse.length === 0)
fs.rmSync(path.join(wurzel, ausnahme))

console.log('Prozess')
const lauf = (w) => spawnSync(process.execPath, [path.join(hier, 'zug-schalter-tests.mjs'), w], { encoding: 'utf8', timeout: 60000, windowsHide: true })
lege('fall.test.mjs', `${IMPORT}main(['9'], gh, melde)\n`)
const rot = lauf(wurzel)
pruefe('Verstoß: Exit 1, Ergebniszeile mit Zählern', rot.status === 1 && /^zug-schalter-tests: 1 Testdateien, 4 Schalter-Leser, 3 Schalter-Werkzeuge, 1 Verstöße$/m.test(rot.stdout) && /✖ tools\/fall\.test\.mjs:4/.test(rot.stderr), { s: rot.status, o: rot.stdout, e: rot.stderr })
lege('fall.test.mjs', `${IMPORT}main(['9'], gh, melde, false)\n`)
const gruen = lauf(wurzel)
pruefe('sauber: Exit 0', gruen.status === 0 && /, 0 Verstöße$/m.test(gruen.stdout), { s: gruen.status, o: gruen.stdout })
fs.rmSync(path.join(wurzel, 'tools', 'fall.test.mjs'))
const leer = lauf(wurzel)
pruefe('keine Testdatei gelesen: Exit 1', leer.status === 1 && /keine Testdatei/.test(leer.stderr), { s: leer.status, e: leer.stderr })
const liste = fs.readFileSync(path.join(hier, 'check-logic-liste.txt'), 'utf8').split('\n')
pruefe('steht in tools/check-logic-liste.txt (läuft in check:logic)', liste.includes('tools/zug-schalter-tests.mjs'))

fs.rmSync(wurzel, { recursive: true, force: true })
if (fehler.length > 0) {
  console.error(`zug-schalter-tests.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log(`zug-schalter-tests.test: alle Fälle grün (${Object.keys(ROT).length} Rot-, ${Object.keys(GRUEN).length} Grünfälle)`)
