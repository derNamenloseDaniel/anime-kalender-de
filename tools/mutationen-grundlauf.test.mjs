/**
 * Tests für tools/mutationen-grundlauf.mjs (N-741, 19.12.2026): Grundlauf aller Mutantenlisten ohne Mutation; reiner Bericht ohne Ratsche (Exit 0, außer Aufruffehler Exit 2).
 * Je Rolle (grün, rot, hängend) mindestens zwei Glieder; der Prozesstest fährt echte Befehle mit kurzer Frist über main().
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { befehleDerListe, fahreBefehle, main, parseArgs, status, urteilJeListe } from './mutationen-grundlauf.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}
const gleich = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const mut = (name, tests) => ({ name, datei: 'a.ts', suche: 'x', ersetze: 'y', ...(tests ? { tests } : {}) })
const text = (l) => JSON.stringify(l)

// Befehle einer Liste: Vereinigung der tests, ohne Dopplung, leere Befehle weg.
const b1 = befehleDerListe(text([{ name: 'Kontrolle', aenderungen: [], tests: ['node a.test.mjs'] }, mut('m1', ['node a.test.mjs', 'node b.test.mjs']), mut('m2', ['node b.test.mjs', '  '])]), true)
pruefe('Befehle: Vereinigung ohne Dopplung, leerer Befehl fällt weg', gleich(b1.befehle, ['node a.test.mjs', 'node b.test.mjs']) && !b1.ohneTests)
const b2 = befehleDerListe(text([mut('m1'), mut('m2')]), true)
pruefe('Liste ohne jedes tests: ohneTests, keine Befehle', b2.ohneTests && b2.befehle.length === 0)
const b3 = befehleDerListe(text([mut('m1', ['claude plugin test x', 'node a.test.mjs']), mut('m2', ['node c.test.mjs && claude plugin test y'])]), false)
pruefe('Ohne claude im PATH: claude-Befehle ausgelassen und gezählt (zwei Glieder)', gleich(b3.befehle, ['node a.test.mjs']) && b3.ausgelassen === 2)
const b4 = befehleDerListe(text([mut('m1', ['claude plugin test x'])]), true)
pruefe('Mit claude im PATH: nichts ausgelassen', b4.befehle.length === 1 && b4.ausgelassen === 0)
let wirft = false
try {
  befehleDerListe('{"a":1}', true)
} catch {
  wirft = true
}
pruefe('Liste kein Array: wirft statt still leer', wirft)

// Urteil je Lauf.
pruefe('status: grün, rot, Zeitüberschreitung', status({ gruen: true }) === 'gruen' && status({ gruen: false, abgelaufen: false }) === 'rot' && status({ gruen: false, abgelaufen: true }) === 'zeit')

// fahreBefehle: jeder Befehl einmal, Zeitüberschreitung genau einmal wiederholt.
const aufrufe = []
const falsch = async (b) => {
  aufrufe.push(b)
  if (b.startsWith('rot')) return { gruen: false, abgelaufen: false, code: 1, ausgabe: 'kaputt' }
  if (b.startsWith('haengt')) return { gruen: false, abgelaufen: true, code: null, ausgabe: '' }
  return { gruen: true, abgelaufen: false, code: 0, ausgabe: '' }
}
const erg = await fahreBefehle(['gruen1', 'gruen2', 'rot1', 'rot2', 'haengt1', 'haengt2', 'gruen1', 'rot1'], falsch, 3)
pruefe('Doppelte Befehle laufen nur einmal (gruen1, rot1)', aufrufe.filter((b) => b === 'gruen1').length === 1 && aufrufe.filter((b) => b === 'rot1').length === 1)
pruefe('Hängende Befehle werden genau einmal wiederholt (zwei Glieder)', aufrufe.filter((b) => b === 'haengt1').length === 2 && aufrufe.filter((b) => b === 'haengt2').length === 2)
pruefe('Ergebnis je Rolle: zwei grün, zwei rot, zwei Zeit', ['gruen1', 'gruen2'].every((b) => erg.get(b).status === 'gruen') && ['rot1', 'rot2'].every((b) => erg.get(b).status === 'rot') && ['haengt1', 'haengt2'].every((b) => erg.get(b).status === 'zeit'))
pruefe('Ausgabe und Exit des roten Befehls bleiben erhalten', erg.get('rot1').code === 1 && erg.get('rot1').ausgabe === 'kaputt')
let gleichzeitig = 0
let spitze = 0
await fahreBefehle(['a', 'b', 'c', 'd', 'e', 'f'], async () => {
  spitze = Math.max(spitze, ++gleichzeitig)
  await new Promise((r) => setTimeout(r, 5))
  gleichzeitig--
  return { gruen: true, abgelaufen: false, code: 0, ausgabe: '' }
}, 2)
pruefe('Parallelität: nie mehr als --parallel gleichzeitig, aber mehr als einer', spitze === 2)

// Urteil je Liste.
const listen = {
  'gut.json': { befehle: ['gruen1', 'gruen2'], ausgelassen: 0, ohneTests: false },
  'rot.json': { befehle: ['gruen1', 'rot1', 'rot2'], ausgelassen: 0, ohneTests: false },
  'zeit.json': { befehle: ['haengt1', 'haengt2', 'gruen2'], ausgelassen: 1, ohneTests: false },
  'leer.json': { befehle: [], ausgelassen: 0, ohneTests: true },
}
const u = urteilJeListe(listen, erg)
pruefe('Urteil: gut 2 grün; rot 1 grün 2 rot; zeit 1 grün 2 Zeit', u['gut.json'].gruen === 2 && u['gut.json'].rot === 0 && u['rot.json'].rot === 2 && u['rot.json'].gruen === 1 && u['zeit.json'].zeit === 2 && u['zeit.json'].gruen === 1)
pruefe('Urteil nennt die roten Befehle und die ausgelassenen', gleich(u['rot.json'].rote, ['rot1', 'rot2']) && gleich(u['zeit.json'].zeitlimit, ['haengt1', 'haengt2']) && u['zeit.json'].ausgelassen === 1 && u['leer.json'].ohneTests)
// Argumente.
pruefe('Argumente: Schalter und Werte', gleich(parseArgs(['--frist', '30', '--parallel', '2', '--liste', 'x.json', '--json', 'u.json']).listen, ['x.json']) && parseArgs(['--frist', '30']).frist === 30 && parseArgs(['--parallel', '2']).parallel === 2 && parseArgs(['--json', 'u.json']).json === 'u.json')
pruefe('Argumente: unbekannt, entfernte Schalter (--pruefen, --schreiben, --basis), Frist 0 sind Fehler (fünf Fälle)', ['--quatsch', '--pruefen', '--schreiben', '--basis'].every((a) => parseArgs([a]).fehler !== null) && parseArgs(['--frist', '0']).fehler !== null)

// Prozesstest: echte Befehle über main() in einer Wegwerf-Wurzel.
const wurzel = mkdtempSync(join(tmpdir(), 'grundlauf-test-'))
try {
  mkdirSync(join(wurzel, 'tools', 'mutationen'), { recursive: true })
  const schreibe = (name, liste) => writeFileSync(join(wurzel, 'tools', 'mutationen', name), text(liste))
  const gruen = 'node -e "process.exit(0)"'
  const gruen2 = 'node -e "console.log(1)"'
  const rot = 'node -e "process.exit(3)"'
  const rot2 = 'node -e "process.exit(4)"'
  const haengt = 'node -e "setTimeout(function(){},30000)"'
  const haengt2 = 'node -e "setTimeout(function(){},31000)"'
  schreibe('a-gruen.json', [mut('m1', [gruen]), mut('m2', [gruen2])])
  schreibe('b-gruen-geteilt.json', [mut('m1', [gruen, gruen2])])
  schreibe('c-rot.json', [mut('m1', [gruen, rot]), mut('m2', [rot2])])
  schreibe('d-haengt.json', [mut('m1', [haengt]), mut('m2', [haengt2, gruen])])
  const still = (f) => {
    const alt = console.log
    const alt2 = console.error
    console.log = () => {}
    console.error = () => {}
    return f().finally(() => {
      console.log = alt
      console.error = alt2
    })
  }
  const jsonPfad = join(wurzel, 'urteil.json')
  const exitOhne = await still(() => main(['--frist', '1', '--parallel', '3', '--json', jsonPfad], wurzel))
  const ist = JSON.parse(readFileSync(jsonPfad, 'utf8'))
  pruefe('Prozess: Exit 0 auch bei roter und hängender Liste (Bericht ohne Ratsche)', exitOhne === 0 && ist['c-rot.json'].rot > 0 && ist['d-haengt.json'].zeit > 0)
  pruefe('Prozess: grüne Listen (zwei Glieder) ohne Befund', ist['a-gruen.json'].rot + ist['a-gruen.json'].zeit === 0 && ist['b-gruen-geteilt.json'].rot + ist['b-gruen-geteilt.json'].zeit === 0 && ist['b-gruen-geteilt.json'].gruen === 2)
  pruefe('Prozess: rote Liste zählt zwei rote Befehle und einen grünen', ist['c-rot.json'].rot === 2 && ist['c-rot.json'].gruen === 1 && ist['c-rot.json'].zeit === 0)
  pruefe('Prozess: hängende Liste zählt zwei Zeitüberschreitungen statt rot', ist['d-haengt.json'].zeit === 2 && ist['d-haengt.json'].rot === 0 && ist['d-haengt.json'].gruen === 1)
  const nur = await still(() => main(['--frist', '1', '--liste', 'a-gruen.json', '--liste', 'b-gruen-geteilt.json'], wurzel))
  pruefe('Prozess: --liste fährt nur die genannten grünen Listen, Exit 0', nur === 0)

  // Aufruffehler: Exit 2 (unbekannter Schalter, entfernter Schalter, fehlender Listenordner).
  pruefe('Aufruffehler: unbekannter und entfernter Schalter geben Exit 2 (zwei Fälle)', (await still(() => main(['--quatsch'], wurzel))) === 2 && (await still(() => main(['--pruefen'], wurzel))) === 2)
  pruefe('Aufruffehler: Wurzel ohne Listenordner gibt Exit 2', (await still(() => main(['--frist', '1'], join(wurzel, 'nirgends')))) === 2)
  pruefe('Es wird keine Grenzdatei geschrieben', !existsSync(join(wurzel, 'tools', 'mutationen-grundlauf-grenze.json')))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length > 0) {
  console.error(`\n${fehler.length} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('\nalle Prüfungen grün')
