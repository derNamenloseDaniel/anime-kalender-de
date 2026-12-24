/** Test zu `zug-tests-lauf.mjs`: gemeinsame Frist (Uhr und Start eingespeist), Start wie in `check:logic`, Vorwärmen, Platz je Kapsel und Fehlerauszug. */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { POOLGROESSE } from './arbeiterpool.mjs'
import { PLAETZE, auszug, fahre } from './zug-tests-lauf.mjs'

let anzahl = 0
function gleich(name, ist, soll) {
  anzahl++
  assert.deepEqual(ist, soll, `${name}: ${JSON.stringify(ist)}`)
}

{
  let uhr = 0
  const gestartet = []
  const starte = async (auftrag, frist) => {
    const pfad = auftrag.args.at(-1)
    gestartet.push([pfad, frist])
    uhr += { lang: 6000, rot: 1000, kurz: 3000 }[pfad] ?? 0
    return { status: pfad === 'lang' ? 0 : 1, teile: [[2, `${pfad}\n`]] }
  }
  const liste = ['nie', 'kurz', 'rot', 'lang'].map((pfad, i) => ({ pfad, tsx: false, dauer: i + 1 }))
  const e = await fahre({ ort: { art: 'direkt', baum: '/b' }, fristMs: 10_000, pruefungen: liste }, { env: {}, plaetze: 1, starte, jetzt: () => uhr })
  gleich('Läufer: längste zuerst, jede bekommt nur die Restzeit, ohne Rest startet keine', gestartet, [['lang', 10], ['rot', 4], ['kurz', 3]])
  gleich('Läufer: von der Frist beendet oder nie gestartet ist „zeit“, nicht rot; Reihenfolge wie bestellt', e, [{ pfad: 'nie', stand: 'zeit', ende: [] }, { pfad: 'kurz', stand: 'zeit', ende: ['kurz'] }, { pfad: 'rot', stand: 'rot', ende: ['rot'] }, { pfad: 'lang', stand: 'gruen', ende: [] }])
}
{
  const auftraege = []
  const starte = async (a) => (auftraege.push(a), { status: 0, teile: [] })
  const baum = join(dirname(fileURLToPath(import.meta.url)), '..')
  const lauf = (fristMs) => fahre({ ort: { art: 'direkt', baum }, fristMs, pruefungen: [{ pfad: 'a.ts', tsx: true, dauer: 2 }, { pfad: 'b.mjs', tsx: false, dauer: 1 }] }, { env: { N: '1' }, plaetze: 3, starte, jetzt: () => 0 })
  gleich('Läufer: genau eine Sekunde Rest genügt zum Start', (await lauf(1000)).map((e) => e.stand), ['gruen', 'gruen'])
  gleich('Läufer: eine Millisekunde weniger nicht', (await lauf(999)).map((e) => e.stand), ['zeit', 'zeit'])
  const start = ['--min-semi-space-size=16', '--max-semi-space-size=32', '--import', './node_modules/tsx/dist/loader.mjs', 'a.ts']
  gleich('Läufer: TypeScript über den Lader statt über das CLI (ein Prozess statt zwei), alles im Baum', auftraege.map((a) => [a.args, a.cwd === baum]), [[start, true], [['b.mjs'], true]])
  const speicher = auftraege.map(({ env: { N, NODE_OPTIONS, NODE_COMPILE_CACHE, AK_LAUF_SPEICHER, AK_PAUSE_HOECHSTENS_MS } }) => [N, NODE_OPTIONS.endsWith('/tools/tsx-tempo.cjs'), dirname(NODE_COMPILE_CACHE) === dirname(AK_LAUF_SPEICHER), AK_PAUSE_HOECHSTENS_MS])
  gleich('Läufer: übergebene Umgebung, dazu Vorlader und gemeinsame Speicher wie in check:logic', speicher, [['1', true, true, '5'], ['1', true, true, '5']])
}
{
  // Stand ohne Vorlader, in der Kapsel und direkt; 50 TypeScript-Prüfungen und eine andere
  const wurzel = mkdtempSync(join(tmpdir(), 'zug-lauf-'))
  for (const ordner of ['tsx/dist', 'werk/stand', 'baum/node_modules/tsx/dist']) mkdirSync(join(wurzel, ordner), { recursive: true })
  for (const ordner of ['tsx/dist', 'baum/node_modules/tsx/dist']) writeFileSync(join(wurzel, ordner, 'loader.mjs'), '')
  const kapsel = { art: 'kapsel', werk: join(wurzel, 'werk'), quelle: '/q', klon: '/k', pakete: wurzel, verdeckt: [], sudo: 'sudo' }
  const lauf = async (ort, zahl, warmStatus = 1) => {
    const auftraege = []
    const starte = async (a, frist) => {
      auftraege.push([a, frist])
      await null
      return a.args.includes('-e') ? { status: warmStatus, teile: [] } : { status: 0, teile: [[2, 'zug-kapsel: steht\n']] }
    }
    const pruefungen = [...Array.from({ length: zahl }, (_, i) => ({ pfad: `p${i}.ts`, tsx: true, dauer: 1 })), { pfad: 'z.mjs', tsx: false, dauer: 1 }]
    const e = await fahre({ ort, fristMs: 90_000, pruefungen }, { env: { TMPDIR: '/t' }, plaetze: 3, starte, jetzt: () => 0 })
    return { auftraege, staende: [...new Set(e.map((x) => x.stand))], warm: auftraege.filter(([a]) => a.args.includes('-e')) }
  }
  try {
    const mit = await lauf(kapsel, 50)
    const text = mit.warm[0][0].args.at(-1)
    gleich('Vorwärmen: einmal, alle 50 aus dem Werk, höchstens 60 s (plus Reserve der Kapsel), scheitert am Namen in der ersten', [mit.warm.length, text.match(/^import "file:\/\/\/mnt\/werk\/p\d+\.ts"$/gm).length, mit.warm[0][1], text.includes('import { gibtEsNicht } from "file:///mnt/werk/p0.ts"')], [1, 50, 65, true])
    gleich('Vorwärmen: sein Exit ist kein Urteil', [mit.auftraege.length, mit.staende], [52, ['gruen']])
    gleich('Vorwärmen: unter 50 lohnt es nicht', (await lauf(kapsel, 49)).warm.length, 0)
    const direkt = await lauf({ art: 'direkt', baum: join(wurzel, 'baum') }, 50)
    gleich('Vorwärmen ohne Kapsel: aus dem Baum', direkt.warm[0][0].args.at(-1).includes('/baum/p49.ts"'), true)
    gleich('Stand ohne Vorlader: keiner wird verlangt, die Speicher bleiben', [direkt.auftraege[0][0].env.NODE_OPTIONS, direkt.auftraege[0][0].env.AK_LAUF_SPEICHER, mit.auftraege[0][0].args.some((a) => a.startsWith('NODE_OPTIONS='))], [undefined, join('/t', 'lauf-speicher'), false])
    mkdirSync(join(wurzel, 'werk', 'stand', 'tools'))
    writeFileSync(join(wurzel, 'werk', 'stand', 'tools', 'tsx-tempo.cjs'), '')
    const args = (await lauf(kapsel, 1)).auftraege[0][0].args
    gleich('Kapsel: Vorlader und Speicher unter den Pfaden der Kapsel', ['NODE_OPTIONS=--require /mnt/werk/tools/tsx-tempo.cjs', 'NODE_COMPILE_CACHE=/tmp/node-compile-cache', 'AK_LAUF_SPEICHER=/tmp/lauf-speicher'].filter((v) => !args.includes(v)), [])
    // Gleichzeitig: die ersten drei Prüfungen und das Vorwärmen
    const nummer = ([a]) => Number(a.args[a.args.indexOf('kapsel') + 1])
    gleich('Kapsel: jede gleichzeitige zählt ihre Prozesse woanders, alle unter 32768', [...new Set(mit.auftraege.map(nummer))].sort((a, b) => a - b), [1, 4501, 9001, 13501])
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}
{
  let jetzt = 0
  let hoechstens = 0
  const starte = async () => {
    hoechstens = Math.max(hoechstens, ++jetzt)
    await new Promise((r) => setImmediate(r))
    jetzt--
    return { status: 0, teile: [] }
  }
  await fahre({ ort: { art: 'direkt', baum: '/b' }, fristMs: 10_000, pruefungen: Array.from({ length: 20 }, (_, i) => ({ pfad: `${i}.mjs`, tsx: false, dauer: 1 })) }, { env: {}, starte, jetzt: () => 0 })
  gleich('Läufer: gleichzeitig eine mehr als Kerne, höchstens sechs', [hoechstens, PLAETZE], [Math.min(6, POOLGROESSE + 1), Math.min(6, POOLGROESSE + 1)])
}
gleich('Auszug: Fehlerzeile zuerst, dann der Schluss', auszug([[2, `AssertionError [ERR_ASSERTION]: verschiedene Tage\n${Array.from({ length: 9 }, (_, i) => `z${i}`).join('\n')}\n`]]), ['AssertionError [ERR_ASSERTION]: verschiedene Tage', 'z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8'])
gleich('Auszug: steht sie schon im Schluss, nicht doppelt', auszug([[1, '✗ Fall a\n1 von 2 rot\n']]), ['✗ Fall a', '1 von 2 rot'])

console.log(`zug-tests-lauf.test: ${anzahl} Fälle grün`)
