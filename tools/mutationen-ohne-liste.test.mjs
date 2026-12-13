/**
 * Test zu `mutationen-ohne-liste.mjs`: Kulisse in einem Wegwerf-Ordner unter `os.tmpdir()`. Je Rolle zwei Glieder:
 * aufgerufen mit Liste (direkt, über npm), aufgerufen ohne Liste (direkt, über zweistufiges npm), nur im Test bzw. nur im
 * Workflow-Kommentar genannt, über npm-Skript (einstufig, zweistufig), Außenwirkung (Name, wrangler im Code).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { erreichbareSkripte, genannteWerkzeuge, istAussenwirkung, mutierteDateien, npmSkripte, textZeilen, zaehle, zeilenzahl } from './mutationen-ohne-liste.mjs'

const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'mutationen-ohne-liste.mjs')

// Namenserkennung: eigenes Wort, kein Unterordner, kein längerer Name, kein Fremdpräfix.
const namen = ['a.mjs', 'b.mjs']
assert.deepEqual([...genannteWerkzeuge('run: node tools/a.mjs --x', namen)], ['a.mjs'])
assert.deepEqual([...genannteWerkzeuge('node ./tools/b.mjs && node tools/a.mjs', namen)].sort(), ['a.mjs', 'b.mjs'])
assert.deepEqual([...genannteWerkzeuge('node tools/sub/a.mjs', namen)], [])
assert.deepEqual([...genannteWerkzeuge('node tools/a.mjs.bak', namen)], [])
assert.deepEqual([...genannteWerkzeuge('node mytools/a.mjs', namen)], [])
assert.deepEqual([...genannteWerkzeuge('node tools/xa.mjs', namen)], [])
assert.deepEqual([...genannteWerkzeuge('echo a.mjs; node tools/aXmjs', namen)], [])
assert.equal(zeilenzahl(''), 0)
assert.equal(zeilenzahl('a'), 1)
assert.equal(zeilenzahl('a\n'), 1)
assert.equal(zeilenzahl('\n'), 1)
assert.deepEqual(npmSkripte('npm run-script x && npm run y:z --silent\nnpm ci'), ['x', 'y:z'])
// npm-Kette, Kreise und Fehlnamen.
const sk = { a: 'npm run b && echo', b: 'node tools/x.mjs', k1: 'npm run k2', k2: 'npm run k1' }
assert.deepEqual([...erreichbareSkripte(['a'], sk)].sort(), ['a', 'b'])
assert.deepEqual([...erreichbareSkripte(['k1'], sk)].sort(), ['k1', 'k2'])
assert.deepEqual([...erreichbareSkripte(['gibtsnicht'], sk)], [])
// Listen: nur `aenderungen[].datei`, kaputte Formen zählen nichts.
assert.deepEqual(
  [...mutierteDateien([[{ name: 'k', aenderungen: [] }, { aenderungen: [{ datei: 'tools/m.mjs' }, { datei: 'tools\\n.mjs' }] }], { x: 1 }, [null]])].sort(),
  ['tools/m.mjs', 'tools/n.mjs'],
)
// Einzelform (ohne aenderungen, wie im Läufer): datei am Mutanten zählt; leere aenderungen zählen nichts.
assert.deepEqual([...mutierteDateien([[{ name: 'e', datei: 'tools/e.mjs', suche: 'a', ersetze: 'b' }, { name: 'l', datei: 'tools/l.mjs', aenderungen: [] }]])], ['tools/e.mjs'])
// Außenwirkung: Name oder wrangler im Code, nicht im Kommentar.
assert.equal(istAussenwirkung('d1-x.mjs', ''), true)
assert.equal(istAussenwirkung('deploy-y.mjs', ''), true)
assert.equal(istAussenwirkung('z.mjs', "run('wrangler d1 execute')"), true)
assert.equal(istAussenwirkung('z.mjs', 'wrangler deploy --x'), true)
assert.equal(istAussenwirkung('z.mjs', 'wrangler r2 object put'), true)
assert.equal(istAussenwirkung('z.mjs', 'wrangler dev'), false)
assert.equal(istAussenwirkung('z.mjs', '// wrangler deploy\nconst a = 1'), false)
assert.equal(istAussenwirkung('mein-d1.mjs', ''), false)

const wurzel = mkdtempSync(join(tmpdir(), 'ohne-liste-'))
try {
  const schreibe = (pfad, text) => {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), text)
  }
  // Werkzeuge: Zeilenzahl = Zeilen ohne das Schluss-Newline.
  schreibe('tools/direkt-mit.mjs', 'a\nb\n')
  schreibe('tools/direkt-ohne.mjs', 'a\nb\nc\n')
  schreibe('tools/npm-mit.mjs', 'a\n')
  schreibe('tools/npm-ohne.mjs', 'a\nb\nc\nd')
  schreibe('tools/npm-tief-ohne.mjs', 'a\n')
  schreibe('tools/nur-test.mjs', 'x\n')
  schreibe('tools/nur-kommentar.mjs', 'x\n')
  schreibe('tools/d1-sync.mjs', 'x\ny\n')
  schreibe('tools/roh.mjs', "run('wrangler secret put X')\n")
  schreibe('tools/nur-test.test.mjs', "import './nur-test.mjs' // tools/nur-test.mjs\n")
  schreibe('tools/direkt-ohne.test.mjs', 'x\n')
  schreibe('tools/unter/tief.mjs', 'x\n')
  schreibe('tools/yaml-ohne.mjs', 'a\n')
  schreibe('.github/workflows/b.yaml', 'jobs:\n  y:\n    steps:\n      - run: node tools/yaml-ohne.mjs\n')
  schreibe('tools/mutationen/notizen.md', '# keine Liste\n')
  schreibe(
    'package.json',
    JSON.stringify({
      scripts: {
        'check:eins': 'node tools/npm-mit.mjs && node tools/npm-ohne.mjs',
        'check:aussen': 'npm run check:tief',
        'check:tief': 'node tools/npm-tief-ohne.mjs',
        'check:ungenutzt': 'node tools/nur-test.mjs',
      },
    }),
  )
  schreibe(
    '.github/workflows/a.yml',
    [
      'jobs:',
      '  x:',
      '    steps:',
      '      - run: node tools/direkt-mit.mjs',
      '      - run: |',
      '          node tools/direkt-ohne.mjs --x',
      '          node tools/d1-sync.mjs',
      '          node tools/roh.mjs',
      '      # node tools/nur-kommentar.mjs',
      '      - run: npm run check:eins',
      '      - run: npm run check:aussen',
      '      - run: node tools/unter/tief.mjs',
      '      - run: node tools/direkt-ohne.test.mjs',
      '',
    ].join('\n'),
  )
  const mutant = (datei) => ({ name: 'm', aenderungen: [{ datei, suche: 'a', ersetze: 'b' }], tests: ['node x'] })
  schreibe('tools/mutationen/eins.json', JSON.stringify([{ name: 'Kontrolle (unmutiert)', aenderungen: [] }, mutant('tools/direkt-mit.mjs')]))
  schreibe('tools/mutationen/zwei.json', JSON.stringify([mutant('tools/npm-mit.mjs'), mutant('tools/nur-test.mjs')]))

  const erg = zaehle(wurzel)
  assert.deepEqual(
    erg.ohneListe.map((w) => [w.datei, w.zeilen, w.aussenwirkung]),
    [
      ['tools/d1-sync.mjs', 2, true],
      ['tools/direkt-ohne.mjs', 3, false],
      ['tools/npm-ohne.mjs', 4, false],
      ['tools/npm-tief-ohne.mjs', 1, false],
      ['tools/roh.mjs', 1, true],
      ['tools/yaml-ohne.mjs', 1, false],
    ],
  )
  // Gesamt: direkt-mit, direkt-ohne, d1-sync, roh, npm-mit, npm-ohne, npm-tief-ohne, yaml-ohne (.yaml); nur-test, nur-kommentar, tief und die Tests fehlen.
  assert.equal(erg.gesamt, 8)
  assert.equal(erg.ohne, 6)
  assert.deepEqual(textZeilen(erg).slice(-3), ['1 tools/roh.mjs (Außenwirkung)', '1 tools/yaml-ohne.mjs', '6 von 8 Workflow-Werkzeugen ohne Liste'])

  // Prozess: Textausgabe, --json, Exit 0.
  const text = spawnSync(process.execPath, [werkzeug, wurzel], { encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(text.status, 0, text.stderr)
  assert.equal(text.stdout.trim().split('\n').pop(), '6 von 8 Workflow-Werkzeugen ohne Liste')
  assert.equal(text.stdout.trim().split('\n')[0], '2 tools/d1-sync.mjs (Außenwirkung)')
  const json = spawnSync(process.execPath, [werkzeug, '--json', wurzel], { encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(json.status, 0, json.stderr)
  assert.deepEqual(JSON.parse(json.stdout), erg)
  assert.ok(json.stdout.startsWith('{\n  "ohneListe": ['), 'JSON mit Einrückung 2')
  // Ohne Wurzelargument zählt es das eigene Repo (Ordner über tools/): nur die Form der Schlusszeile ist fest.
  const eigen = spawnSync(process.execPath, [werkzeug], { encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(eigen.status, 0, eigen.stderr)
  assert.match(eigen.stdout.trim().split('\n').pop(), /^\d+ von \d+ Workflow-Werkzeugen ohne Liste$/)

  // Eine Liste, die das Werkzeug nennt, nimmt es aus der Zählung; ohne die Liste steht es wieder drin.
  schreibe('tools/mutationen/drei.json', JSON.stringify([mutant('tools/direkt-ohne.mjs')]))
  assert.equal(zaehle(wurzel).ohne, 5)
  // Einzelform-Liste nimmt das Werkzeug ebenfalls aus der Zählung.
  schreibe('tools/mutationen/vier.json', JSON.stringify([{ name: 'm', datei: 'tools/npm-ohne.mjs', suche: 'a', ersetze: 'b', tests: ['node x'] }]))
  assert.equal(zaehle(wurzel).ohne, 4)
  // Nicht lesbare Liste: Exit 2, kein stilles Zählen.
  schreibe('tools/mutationen/kaputt.json', '{ nicht json')
  const kaputt = spawnSync(process.execPath, [werkzeug, wurzel], { encoding: 'utf8', windowsHide: true, timeout: 60000 })
  assert.equal(kaputt.status, 2)
  assert.match(kaputt.stderr, /kaputt\.json nicht lesbar/)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('mutationen-ohne-liste.test: ok')
