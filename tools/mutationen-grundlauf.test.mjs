/**
 * Tests für tools/mutationen-grundlauf.mjs (N-741, 19.12.2026): Grundlauf aller Mutantenlisten ohne Mutation, Ratsche gegen tools/mutationen-grundlauf-grenze.json.
 * Je Rolle (grün, rot, hängend, bekannt, neu) mindestens zwei Glieder; der Prozesstest fährt echte Befehle mit kurzer Frist über main().
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { bewerte, befehleDerListe, fahreBefehle, grenzeAusUrteil, main, parseArgs, status, steigendeEintraege, urteilJeListe, vergleicheMitGrenze } from './mutationen-grundlauf.mjs'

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

// Urteil je Liste, Grenze, Ratsche.
const listen = {
  'gut.json': { befehle: ['gruen1', 'gruen2'], ausgelassen: 0, ohneTests: false },
  'rot.json': { befehle: ['gruen1', 'rot1', 'rot2'], ausgelassen: 0, ohneTests: false },
  'zeit.json': { befehle: ['haengt1', 'haengt2', 'gruen2'], ausgelassen: 1, ohneTests: false },
  'leer.json': { befehle: [], ausgelassen: 0, ohneTests: true },
}
const u = urteilJeListe(listen, erg)
pruefe('Urteil: gut 2 grün; rot 1 grün 2 rot; zeit 1 grün 2 Zeit', u['gut.json'].gruen === 2 && u['gut.json'].rot === 0 && u['rot.json'].rot === 2 && u['rot.json'].gruen === 1 && u['zeit.json'].zeit === 2 && u['zeit.json'].gruen === 1)
pruefe('Urteil nennt die roten Befehle und die ausgelassenen', gleich(u['rot.json'].rote, ['rot1', 'rot2']) && gleich(u['zeit.json'].zeitlimit, ['haengt1', 'haengt2']) && u['zeit.json'].ausgelassen === 1 && u['leer.json'].ohneTests)
const g = grenzeAusUrteil(u)
pruefe('Grenze aus dem Urteil: nur Listen mit Befund, Zahl je Klasse', gleich(g, { rot: { 'rot.json': 2 }, zeit: { 'zeit.json': 2 } }))
pruefe('Ratsche: Ist gleich Grenze, kein Verstoß', vergleicheMitGrenze(u, g).zuviel.length === 0 && vergleicheMitGrenze(u, g).streichen.length === 0)
const mehr = vergleicheMitGrenze(u, { rot: { 'rot.json': 1 }, zeit: {} })
pruefe('Ratsche: mehr rot als erlaubt und neue Zeitüberschreitung sind zuviel (zwei Fälle)', mehr.zuviel.length === 2 && mehr.zuviel.some((z) => z.liste === 'rot.json' && z.erlaubt === 1) && mehr.zuviel.some((z) => z.liste === 'zeit.json' && z.klasse === 'zeit' && z.erlaubt === 0))
const weniger = vergleicheMitGrenze(u, { rot: { 'rot.json': 5, 'gut.json': 1, 'weg.json': 2 }, zeit: { 'zeit.json': 2 } })
pruefe('Ratsche: kleineres Ist, grüne und verschwundene Liste stehen zum Streichen', weniger.zuviel.length === 0 && weniger.streichen.length === 3 && weniger.streichen.some((s) => s.liste === 'gut.json' && s.grund === 'Befund weg') && weniger.streichen.some((s) => s.liste === 'weg.json' && s.grund === 'Liste fehlt') && weniger.streichen.some((s) => s.liste === 'rot.json' && s.grund === 'Befund kleiner'))
pruefe('Steigende Einträge: neu und höher werden genannt, gleich und niedriger nicht', gleich(steigendeEintraege({ rot: { a: 2, b: 1, c: 3 }, zeit: { z: 1 } }, { rot: { a: 2, b: 2 }, zeit: {} }), ['rot c: neu -> 3', 'zeit z: neu -> 1']) && steigendeEintraege({ rot: { a: 1 }, zeit: {} }, { rot: { a: 2 }, zeit: {} }).length === 0)

// Argumente.
pruefe('Argumente: Schalter und Werte', gleich(parseArgs(['--pruefen', '--basis', 'origin/zug', '--frist', '30', '--parallel', '2', '--liste', 'x.json']).listen, ['x.json']) && parseArgs(['--pruefen', '--basis', 'origin/zug']).basis === 'origin/zug' && parseArgs(['--frist', '30']).frist === 30)
pruefe('Argumente: unbekannt, --basis ohne --pruefen, Frist 0 sind Fehler (drei Fälle)', parseArgs(['--quatsch']).fehler !== null && parseArgs(['--basis', 'x']).fehler !== null && parseArgs(['--frist', '0']).fehler !== null)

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
  pruefe('Prozess: Exit 1 bei roter und hängender Liste', exitOhne === 1)
  pruefe('Prozess: grüne Listen (zwei Glieder) ohne Befund', ist['a-gruen.json'].rot + ist['a-gruen.json'].zeit === 0 && ist['b-gruen-geteilt.json'].rot + ist['b-gruen-geteilt.json'].zeit === 0 && ist['b-gruen-geteilt.json'].gruen === 2)
  pruefe('Prozess: rote Liste zählt zwei rote Befehle und einen grünen', ist['c-rot.json'].rot === 2 && ist['c-rot.json'].gruen === 1 && ist['c-rot.json'].zeit === 0)
  pruefe('Prozess: hängende Liste zählt zwei Zeitüberschreitungen statt rot', ist['d-haengt.json'].zeit === 2 && ist['d-haengt.json'].rot === 0 && ist['d-haengt.json'].gruen === 1)
  const nur = await still(() => main(['--frist', '1', '--liste', 'a-gruen.json', '--liste', 'b-gruen-geteilt.json'], wurzel))
  pruefe('Prozess: --liste fährt nur die genannten grünen Listen, Exit 0', nur === 0)

  // Schreiben und Prüfen gegen die Grenzdatei der Wegwerf-Wurzel.
  mkdirSync(join(wurzel, 'tools'), { recursive: true })
  const geschrieben = await still(() => main(['--frist', '1', '--schreiben'], wurzel))
  const grenze = JSON.parse(readFileSync(join(wurzel, 'tools', 'mutationen-grundlauf-grenze.json'), 'utf8'))
  pruefe('Schreiben: Grenzdatei hat die rote und die hängende Liste mit Zahl', geschrieben === 0 && gleich(grenze, { rot: { 'c-rot.json': 2 }, zeit: { 'd-haengt.json': 2 } }))
  pruefe('Prüfen gegen die frische Grenze: Exit 0', (await still(() => main(['--frist', '1', '--pruefen'], wurzel))) === 0)
  schreibe('e-neu-rot.json', [mut('m1', [rot]), mut('m2', [rot2])])
  pruefe('Prüfen: neue rote Liste ist über der Grenze, Exit 1', (await still(() => main(['--frist', '1', '--pruefen'], wurzel))) === 1)
  pruefe('Schreiben verweigert die steigende Grenze, Exit 1', (await still(() => main(['--frist', '1', '--schreiben'], wurzel))) === 1)
  rmSync(join(wurzel, 'tools', 'mutationen', 'e-neu-rot.json'))
  schreibe('f-neu-haengt.json', [mut('m1', [haengt]), mut('m2', [haengt2])])
  const zeitHinweise = []
  const zeitUrteil = urteilJeListe({ 'f-neu-haengt.json': { befehle: [haengt, haengt2], ausgelassen: 0, ohneTests: false } }, new Map([[haengt, { status: 'zeit', code: null, ausgabe: '' }], [haengt2, { status: 'zeit', code: null, ausgabe: '' }]]))
  pruefe('Prüfen: neue Liste mit Zeitüberschreitung ist nur ein Hinweis, Exit 0 (Ratsche und Prozess, zwei Fälle)', bewerte(zeitUrteil, { pruefen: true, listen: ['f-neu-haengt.json'] }, wurzel, (z) => zeitHinweise.push(z)) === 0 && zeitHinweise.some((z) => (z.startsWith('Hinweis ZEIT') && z.includes('f-neu-haengt.json'))) && (await still(() => main(['--frist', '1', '--pruefen', '--liste', 'f-neu-haengt.json'], wurzel))) === 0)
  rmSync(join(wurzel, 'tools', 'mutationen', 'f-neu-haengt.json'))
  schreibe('c-rot.json', [mut('m1', [gruen]), mut('m2', [gruen2])])
  const meldungen = []
  const nachFix = bewerte(urteilJeListe({ 'c-rot.json': { befehle: [gruen], ausgelassen: 0, ohneTests: false } }, new Map([[gruen, { status: 'gruen', code: 0, ausgabe: '' }]])), { pruefen: true, listen: ['c-rot.json'] }, wurzel, (z) => meldungen.push(z))
  pruefe('Grün gewordene Liste: Hinweis STREICHEN, aber Exit 0', nachFix === 0 && meldungen.some((z) => z.includes('STREICHEN c-rot.json')))

  // Basisvergleich: die Grenzdatei der Wegwerf-Wurzel als Stand eines Git-Commits, dann ein höherer Eintrag.
  const git = (...a) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.org', '-c', 'commit.gpgsign=false', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
  const gitOk = git('init', '-q').status === 0 && git('add', 'tools/mutationen-grundlauf-grenze.json').status === 0 && git('commit', '-q', '-m', 'basis').status === 0
  pruefe('Basisvergleich: Wegwerf-Repo mit Basis-Grenze angelegt', gitOk)
  const grenzPfad = join(wurzel, 'tools', 'mutationen-grundlauf-grenze.json')
  writeFileSync(grenzPfad, text({ rot: { 'c-rot.json': 2, 'a-gruen.json': 1 }, zeit: { 'd-haengt.json': 2 } }))
  const mitBasis = await still(() => main(['--frist', '1', '--pruefen', '--basis', 'HEAD', '--liste', 'a-gruen.json'], wurzel))
  const ohneBasis = await still(() => main(['--frist', '1', '--pruefen', '--liste', 'a-gruen.json'], wurzel))
  pruefe('Basisvergleich: neuer Grenzeintrag gegenüber der Basis ist Exit 1, ohne --basis Exit 0 (zwei Fälle)', mitBasis === 1 && ohneBasis === 0)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length > 0) {
  console.error(`\n${fehler.length} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('\nalle Prüfungen grün')
