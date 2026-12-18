/**
 * Tests für tools/check-worker-alle.mjs (N-453): `npm run check:worker` nennt rote Teilschritte in der Form der Sammelwächter,
 * die tools/pr-kettenlog-rot.mjs erkennt (E163, 13.12.2026: vorher „roter Test unbekannt“). Fixture: zwei grüne, zwei rote Schritte.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnMitLimit } from './kind-mit-limit.mjs'
import { endeZeilen, fuehreAus, schlusszeilen, schritteAus } from './check-worker-alle.mjs'
import { rotEintraege } from './pr-kettenlog-rot.mjs'

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const gleich = (name, ist, soll) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

// 1. Kette zerlegen: Reihenfolge, auch `a &&b` ohne Leerzeichen (so steht es in package.json), keine leeren Teile.
gleich('schritteAus: Reihenfolge und „&&“ ohne Leerzeichen', schritteAus('tsc -p a && tsx x.test.ts &&tsx y.test.ts && node z.cjs'), ['tsc -p a', 'tsx x.test.ts', 'tsx y.test.ts', 'node z.cjs'])
gleich('schritteAus: leere Teile fallen weg', schritteAus(' && a && '), ['a'])

// 1b. Verdrahtung: `npm run check:worker` ist der Läufer, die Kette steht unverändert in check:worker-schritte (erster Schritt tsc, letzter stand-ablage).
const skripte = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).scripts
const echte = schritteAus(skripte['check:worker-schritte'])
pruefe('check:worker startet den Läufer', skripte['check:worker'] === 'node tools/check-worker-alle.mjs', skripte['check:worker'])
pruefe('Kette: erster und letzter Schritt wie vorher', echte[0] === 'tsc --noEmit -p worker/tsconfig.json' && echte.at(-1) === 'node tools/stand-ablage.test.mjs', [echte[0], echte.at(-1)])
pruefe('Kette: worker-tagesdeckel ist ein eigener Schritt', echte.includes('tsx tools/worker-tagesdeckel.test.ts'))

// 2. Fixture: gruen-1, rot-1 (Exit 3), gruen-2, rot-2 (Exit 1); alle laufen, auch hinter dem ersten roten.
const schritte = ['tsx tools/gruen-eins.test.ts', 'tsx tools/rot-eins.test.ts', 'tsx tools/gruen-zwei.test.ts', 'node tools/rot-zwei.test.cjs']
const exitJe = { 'tsx tools/rot-eins.test.ts': 3, 'node tools/rot-zwei.test.cjs': 1 }
const gelaufen = []
const ausfuehren = (s) => {
  gelaufen.push(s)
  const status = exitJe[s] ?? 0
  return { status, ausgabe: status ? `Zeile davor\n✖ Fall in ${s}\n` : `ok ${s}\n` }
}
const ergebnis = fuehreAus(schritte, { ausfuehren })
gleich('alle vier Schritte laufen in der Reihenfolge, auch hinter einem roten', gelaufen, schritte)
gleich('rote Schritte mit Exit-Code', ergebnis.rote.map((r) => [r.schritt, r.status]), [['tsx tools/rot-eins.test.ts', 3], ['node tools/rot-zwei.test.cjs', 1]])

const schluss = schlusszeilen(ergebnis)
pruefe('rot: nicht grün', schluss.gruen === false)
gleich('Liste „  - Schritt“ nennt die roten Schritte (pruefgrund.sh liest sie)', schluss.zeilen.filter((z) => z.startsWith('  - ')), ['  - tsx tools/rot-eins.test.ts', '  - node tools/rot-zwei.test.cjs'])
gleich('Schlusszeile in der bekannten Form', schluss.zeilen.filter((z) => /^check:worker: \d+ von \d+ Prüfungen rot:$/.test(z)), ['check:worker: 2 von 4 Prüfungen rot:'])
gleich('rotEintraege nennt genau die zwei roten Schritte und die Schlusszeile', rotEintraege(schluss.zeilen),
  ['check:worker: 2 von 4 Prüfungen rot:', 'tsx tools/rot-eins.test.ts (Exit 3)', 'node tools/rot-zwei.test.cjs (Exit 1)'])
pruefe('grüne Schritte stehen nirgends in den Rot-Einträgen', !rotEintraege(schluss.zeilen).some((e) => e.includes('gruen')))
pruefe('letzte Zeilen der roten Schritte stehen im Log', schluss.zeilen.some((z) => z.includes('✖ Fall in tsx tools/rot-eins.test.ts')))

// 3. Alles grün: eine grüne Schlusszeile, nichts rot.
const gruen = schlusszeilen(fuehreAus(['a', 'b'], { ausfuehren: () => ({ status: 0, ausgabe: '' }) }))
gleich('grün: eine Zeile', gruen, { gruen: true, zeilen: ['check:worker: 2 von 2 Prüfungen grün.'] })
gleich('grün: rotEintraege leer', rotEintraege(gruen.zeilen), [])

// 4. Kein Exit-Code (Signal, null) zählt als rot.
gleich('Status null zählt als rot (Exit 1)', fuehreAus(['x'], { ausfuehren: () => ({ status: null, ausgabe: '' }) }).rote.map((r) => r.status), [1])
gleich('endeZeilen: nur die letzten n', endeZeilen('1\n2\n3\n4\n', 2), ['3', '4'])

// 5. Prozess: echte Kindprozesse über eine Fixture-package.json, Exit-Code und Schlusszeile auf stderr.
const ordner = mkdtempSync(join(tmpdir(), 'check-worker-'))
try {
  const paket = join(ordner, 'package.json')
  const knoten = (code) => `node -e "${code}"`
  const kette = [knoten('console.log(1)'), knoten('console.error(`kaputt`);process.exit(2)'), knoten('process.exit(0)'), knoten('process.exit(5)')].join(' && ')
  writeFileSync(paket, JSON.stringify({ scripts: { 'check:worker-schritte': kette } }))
  const skript = fileURLToPath(new URL('./check-worker-alle.mjs', import.meta.url))
  const r = spawnMitLimit(process.execPath, [skript, paket], { encoding: 'utf8' })
  pruefe('Prozess: Exit 1 bei zwei roten Schritten', r.status === 1, r.status)
  pruefe('Prozess: Schlusszeile „2 von 4 Prüfungen rot:“ auf stderr', /^check:worker: 2 von 4 Prüfungen rot:$/m.test(r.stderr), r.stderr)
  pruefe('Prozess: rotEintraege erkennt beide Exit-Codes', rotEintraege(`${r.stdout}${r.stderr}`.split('\n')).filter((e) => /\(Exit [25]\)$/.test(e)).length === 2)
  writeFileSync(paket, JSON.stringify({ scripts: { 'check:worker-schritte': knoten('process.exit(0)') } }))
  const g = spawnMitLimit(process.execPath, [skript, paket], { encoding: 'utf8' })
  pruefe('Prozess: grün → Exit 0 und Schlusszeile auf stdout', g.status === 0 && /check:worker: 1 von 1 Prüfungen grün\./.test(g.stdout), g)
  const fehlt = spawnMitLimit(process.execPath, [skript, paket, 'gibt-es-nicht'], { encoding: 'utf8' })
  pruefe('Prozess: fehlendes Skript → Exit 1 mit Meldung', fehlt.status === 1 && /fehlt oder ist leer/.test(fehlt.stderr), fehlt.stderr)
} finally {
  rmSync(ordner, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-worker-alle.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('check-worker-alle.test: grün')
