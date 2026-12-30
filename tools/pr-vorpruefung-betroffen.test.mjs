/**
 * Test zu tools/pr-vorpruefung-betroffen.mjs: Auswahl, Zeitgrenze, Bericht und der echte Lauf im Wegwerf-Repo
 * (rot nur am Kopf = Exit 1, rot auch auf der Basis = Hinweis, zu lange Prüfung nicht gefahren, abgeschaltet per Umgebung).
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { bericht, fahre, fehlerZeilen, fundstellen, HOECHSTENS_S, istTechnisch, KLON_S, nenntDatei, NUR_LINUX, waehle, WAECHTER } from './pr-vorpruefung-betroffen.mjs'

// Dateiname als ganzes Wort
assert.equal(nenntDatei("import './lib/x.ts'", 'x.ts'), true)
assert.equal(nenntDatei('abc-x.ts und y_x.ts', 'x.ts'), false)
assert.equal(nenntDatei('abc-x.ts, dann x.ts', 'x.ts'), true, 'zweites Vorkommen zählt')

// Auswahl: geänderter Test zuerst, dann seltene Namen vor häufigen, bei Gleichstand kurze zuerst; zu lange bleiben der Kette
const tests = new Map([
  ['tools/a.test.mjs', 'haeufig.mjs'],
  ['tools/b.test.mjs', 'haeufig.mjs'],
  ['tools/c.test.mjs', 'selten.mjs'],
  ['tools/d.test.mjs', 'nichts'],
  ['tools/e.test.mjs', 'eigener'],
  ['tools/f.test.mjs', 'haeufig.mjs'],
])
const dauern = { 'tools/a.test.mjs': 5, 'tools/b.test.mjs': 2, 'tools/f.test.mjs': HOECHSTENS_S + 1 }
const wahl = waehle({ dateien: ['tools/haeufig.mjs', 'tools/selten.mjs', 'tools/e.test.mjs'], tests, dauer: (p) => dauern[p] ?? 1, gibtEs: () => false })
assert.deepEqual(wahl.auftraege.map((a) => a.skript), ['tools/e.test.mjs', 'tools/c.test.mjs', 'tools/b.test.mjs', 'tools/a.test.mjs'])
assert.deepEqual(wahl.zuLang, ['tools/f.test.mjs'])
assert.equal(waehle({ dateien: ['tools/haeufig.mjs'], tests, dauer: () => HOECHSTENS_S, gibtEs: () => false }).auftraege.length, 3, 'genau an der Grenze läuft die Prüfung')

// Feste Wächter je Pfad, vor den Tests und nie doppelt
const waechter = (...dateien) => waehle({ dateien, tests: new Map([['tools/mutantenname-zeile.test.mjs', 'l.json']]), dauer: () => 1 }).auftraege.map((a) => a.skript)
assert.deepEqual(waechter('tools/mutationen/l.json'), ['tools/wissen-zeilen.mjs', 'tools/mutantenname-zeile.test.mjs'])
assert.deepEqual(waechter('docs/wissen/a.md'), ['tools/md-groesse.mjs', 'tools/wissen-zeilen.mjs', 'tools/wissen-pfade.mjs'])
assert.deepEqual(waechter('CLAUDE.md'), ['tools/md-groesse.mjs', 'tools/wissen-zeilen.mjs', 'tools/wissensbaum-pruefen.mjs', 'tools/wissensbaum-erhalt.test.mjs', 'tools/wissen-pfade.mjs'])
assert.deepEqual(waechter('data/patchnotes/a.yaml'), ['tools/wissen-zeilen.mjs', 'pipeline/check-patchnotes-titel.ts', 'pipeline/check-patchnotes.ts'])
assert.deepEqual(waechter('data/patchnotes/notiz.txt'), ['tools/wissen-zeilen.mjs'])
assert.deepEqual(waechter('pipeline/check-x-bestand.ts'), ['tools/wissen-zeilen.mjs', 'tools/bestand-marken.test.mjs', 'tools/pr-nur-doku-inventar.test.mjs', 'tools/check-logic-vollstaendig.mjs', 'tools/stumme-pfade.mjs', 'tools/shared-ungetestet.mjs'])
assert.deepEqual(waechter('tools/check-bestand-liste.txt'), ['tools/wissen-zeilen.mjs', 'tools/bestand-marken.test.mjs', 'tools/check-logic-vollstaendig.mjs'])
// Abschnitt 21: je Regel des Auftrags ihr Wächter, und nur bei passendem Diff
const ohneZeilen = (...d) => waechter(...d).filter((s) => s !== 'tools/wissen-zeilen.mjs')
assert.deepEqual(ohneZeilen('pipeline/check-neu.ts'), ['tools/pr-nur-doku-inventar.test.mjs', 'tools/check-logic-vollstaendig.mjs', 'tools/stumme-pfade.mjs', 'tools/shared-ungetestet.mjs'])
assert.deepEqual(ohneZeilen('web/src/a/b.tsx'), ['pipeline/check-beleg-href.ts'])
assert.deepEqual(ohneZeilen('web/src/a.css'), [])
assert.deepEqual(ohneZeilen('shared/neu.ts'), ['tools/stumme-pfade.mjs', 'tools/shared-ungetestet.mjs'])
assert.deepEqual(ohneZeilen('pipeline/lib/neu.ts'), ['tools/stumme-pfade.mjs', 'tools/shared-ungetestet.mjs'])
assert.deepEqual(ohneZeilen('.github/workflows/a.yml'), ['tools/stumme-pfade.mjs'])
assert.deepEqual(ohneZeilen('data/a.yaml'), [])
assert.deepEqual(ohneZeilen('tools/pr-nur-doku.mjs'), ['tools/pr-nur-doku-inventar.test.mjs', 'tools/stumme-pfade.mjs'])
assert.deepEqual(ohneZeilen('tools/pr-nur-doku-inventar.mjs'), ['tools/pr-nur-doku-inventar.test.mjs', 'tools/stumme-pfade.mjs'])
assert.deepEqual(ohneZeilen('tools/neu.test.mjs').slice(0, 2), ['tools/pr-nur-doku-inventar.test.mjs', 'tools/browser-weiche.test.mjs'])
assert.equal(ohneZeilen('tools/unter/neu.test.mjs').includes('tools/browser-weiche.test.mjs'), false, 'die Weiche prüft nur tools/ selbst')
// Gelöschte oder umbenannte Datei: tote Verweise in der Doku, auch ohne geänderte .md
const geloescht = waehle({ dateien: ['data/weg.json'], tests: new Map(), dauer: () => 1, gibtEs: (p) => p !== 'data/weg.json' }).auftraege
assert.deepEqual(geloescht.map((a) => [a.skript, a.beiLoeschung]), [['tools/wissen-zeilen.mjs', undefined], ['tools/wissen-pfade.mjs', undefined]])
// Die Schalter der neuen Wächter: jeder einzelne ändert, was läuft oder was die Meldung nennt
const schalter = Object.fromEntries(WAECHTER.slice(7).map(({ skript, args, nur, liste, beiLoeschung, tun }) => [skript, { args, nur: Boolean(nur), liste: Boolean(liste), beiLoeschung: Boolean(beiLoeschung), tun: tun?.split(' ')[0] }]))
const leer = { args: [], nur: false, liste: false, beiLoeschung: false }
assert.deepEqual(schalter, {
  'tools/wissen-pfade.mjs': { ...leer, beiLoeschung: true, tun: 'Toten' },
  'tools/pr-nur-doku-inventar.test.mjs': { ...leer, tun: 'Neue' },
  'tools/browser-weiche.test.mjs': { ...leer, tun: 'Browser-Test' },
  'pipeline/check-patchnotes.ts': { ...leer, tun: undefined },
  'tools/check-logic-vollstaendig.mjs': { ...leer, tun: 'Neue' },
  'pipeline/check-beleg-href.ts': { ...leer, tun: 'Ziel' },
  'tools/stumme-pfade.mjs': { ...leer, args: ['--dateien'], nur: true, liste: true, tun: 'Im' },
  'tools/shared-ungetestet.mjs': { ...leer, liste: true, tun: 'Für' },
})
// Nur vorhandene Dateien werden angehängt
const mit = (dateien, da) => waehle({ dateien, tests: new Map(), dauer: () => 1, gibtEs: (p) => p.startsWith('tools/') || da.includes(p) }).auftraege
const stumm = (l) => l.find((a) => a.skript === 'tools/stumme-pfade.mjs')
assert.deepEqual(stumm(mit(['shared/x.ts', 'shared/weg.ts'], ['shared/x.ts'])).anhang, ['shared/x.ts'])
assert.deepEqual(stumm(mit(['.github/workflows/a.yml'], [])).anhang, [], 'nur Workflows: der Lauf bleibt, ohne Code-Dateien')

// Absturz gegen Fund
assert.equal(istTechnisch(2, []), true)
assert.equal(istTechnisch(1, ['Error: kaputt', 'Node.js v22.1.0']), true)
assert.equal(istTechnisch(1, ['✖ Fund', 'siehe Node.js v22']), false)
assert.deepEqual(fundstellen(['modulGetestet shared/a.ts neu', 'unberuehrt    shared/ab.ts x', 'tools/b.mjs: 3 no-empty'], ['shared/a.ts', 'tools/b.mjs']), ['modulGetestet shared/a.ts neu', 'tools/b.mjs: 3 no-empty'])
assert.equal(fundstellen(Array.from({ length: 9 }, () => 'a.ts'), ['a.ts']).length, 8)
for (const w of WAECHTER) assert.doesNotThrow(() => readFileSync(resolve(import.meta.dirname, '..', w.skript)), `Wächter ${w.skript} gibt es`)

// Zeitgrenze (gestellte Uhr in ms): nach Ablauf startet nichts mehr, höchstens n zugleich
let uhr = 0
let zugleich = 0
let hoechstens = 0
const lauf = async (a, rest) => {
  zugleich++
  hoechstens = Math.max(hoechstens, zugleich)
  assert.ok(rest > 0 && rest <= 60, `Restzeit in Sekunden: ${rest}`)
  await new Promise((r) => setImmediate(r))
  uhr += 10_000
  zugleich--
  return { ...a, rot: false, offen: false, ende: [] }
}
const sechs = Array.from({ length: 6 }, (_, i) => ({ skript: `t${i}`, args: [] }))
const alle = await fahre(sechs, { bis: 60_000, n: 2, lauf, jetzt: () => uhr })
assert.deepEqual(alle.map((e) => [e.skript, e.offen]), sechs.map((a) => [a.skript, false]))
assert.equal(hoechstens, 2)
uhr = 0
assert.deepEqual((await fahre(sechs, { bis: 1000, n: 2, lauf, jetzt: () => uhr })).map((e) => e.offen), sechs.map(() => true), 'eine Sekunde Rest: nichts startet')
assert.deepEqual((await fahre(sechs, { bis: 25_000, n: 1, lauf, jetzt: () => uhr })).map((e) => e.offen), [false, false, false, true, true, true], 'nach Ablauf bleibt der Rest offen')

// Zeit für den Basisvergleich (Issue 7920): ab dem ersten Rot bleiben Klon plus Dauer der roten Prüfungen frei
const reste = []
const mitRot = (rote, mehr = {}) => async (a, rest) => {
  reste.push(rest)
  uhr += 5000
  return { ...a, rot: rote.includes(a.skript), offen: false, ende: [], ...mehr }
}
const gestartet = async (rote, opt, mehr) => {
  uhr = 0
  reste.length = 0
  return (await fahre(sechs, { bis: 40_000, n: 1, jetzt: () => uhr, lauf: mitRot(rote, mehr), ...opt })).filter((e) => !e.offen).length
}
assert.equal(await gestartet(['t0'], { klonS: 10 }), 5, '40 s: t0 rot (5 s), frei bleiben 10 + 1 + 5 = 16 s, gestartet wird bei 5, 10, 15, 20')
assert.deepEqual(reste, [40, 19, 14, 9, 4], 'auch die Frist eines Auftrags endet vor der Reserve')
assert.equal(await gestartet(['t0', 't1'], { klonS: 10 }), 4, 'die zweite rote Prüfung kostet ihre Dauer dazu, den Klon nicht noch einmal')
assert.deepEqual(reste, [40, 19, 9, 4])
assert.equal(await gestartet([], { klonS: 10 }), 6, 'ohne Rot wie bisher')
assert.equal(await gestartet(['t0'], {}), 6, 'ohne klonS (Lauf auf der Basis) keine Reserve')
assert.equal(await gestartet(['t0'], { klonS: 10 }, { technisch: true }), 6, 'ein abgestürzter Wächter wird nie verglichen: keine Reserve')
assert.equal(KLON_S, 10)

// Linux-Prüfungen: nur unter Windows ausgelassen, mit Zeile
const linux = new Map([...NUR_LINUX, 'tools/a.test.mjs'].map((p) => [p, 'x.mjs']))
const auf = (plattform) => waehle({ dateien: ['tools/x.mjs'], tests: linux, dauer: (p) => (p === NUR_LINUX[0] ? HOECHSTENS_S + 1 : 1), gibtEs: () => false, plattform })
assert.deepEqual(NUR_LINUX, ['pipeline/check-lib-ungetestet-5.ts', 'tools/zug-tests-kapsel.test.mjs', 'tools/zug-tests.test.mjs'])
assert.deepEqual(auf('win32').auftraege.map((a) => a.skript), ['tools/a.test.mjs'])
assert.deepEqual([...auf('win32').nurLinux].sort(), NUR_LINUX)
assert.deepEqual(auf('win32').zuLang, [], 'übersprungen wird nur einmal genannt')
assert.deepEqual(auf('linux').auftraege.map((a) => a.skript), ['tools/a.test.mjs', ...NUR_LINUX.slice(1)])
assert.deepEqual(auf('linux').nurLinux, [])
for (const p of NUR_LINUX) assert.doesNotThrow(() => readFileSync(resolve(import.meta.dirname, '..', p)), `${p} gibt es`)
assert.deepEqual(bericht([], new Set(), [], { nurLinux: NUR_LINUX }).gelb, [`Unter Windows übersprungen (nur Linux), sie laufen in der Kette: ${NUR_LINUX.join(', ')}`])

// Fehlerzeilen vor den letzten Zeilen
assert.deepEqual(fehlerZeilen(['  ✓ a', 'FEHLER: b', '  ✓ c']), ['FEHLER: b'])
assert.deepEqual(fehlerZeilen(['  ✓ a', '✗ b', '✖ c', 'AssertionError [X]: d', 'TypeError: e']), ['✗ b', '✖ c', 'AssertionError [X]: d', 'TypeError: e'])
assert.deepEqual(fehlerZeilen(Array.from({ length: 9 }, (_, i) => `z${i}`)), ['z1', 'z2', 'z3', 'z4', 'z5', 'z6', 'z7', 'z8'], 'ohne Fehlerzeile die letzten acht')

// Bericht
const e = (skript, rot, offen = false) => ({ skript, args: [], rot, offen, ende: ['Grund'] })
const b = bericht([e('tools/k.mjs', true), e('pipeline/z.ts', true), e('tools/g.mjs', false), e('tools/o.mjs', false, true)], new Set(['tools/k.mjs']), ['tools/lang.mjs'])
assert.deepEqual(b.rot, ['Betroffene Prüfung rot: npx tsx pipeline/z.ts\n    Grund'])
assert.equal(b.gelb.length, 2)
assert.match(b.gelb[0], /^tools\/k\.mjs ist rot, auf der Basis aber auch/)
assert.match(b.gelb[1], /^2 betroffene Prüfungen liefen nicht .*: tools\/o\.mjs, tools\/lang\.mjs$/)
assert.deepEqual(bericht([e('tools/g.mjs', false)], new Set(), []), { rot: [], gelb: [] })
assert.deepEqual(bericht([e('tools/k.mjs', true), e('tools/n.mjs', true)], new Set(), [], { ungeprueft: new Set(['tools/k.mjs']) }).rot, ['Betroffene Prüfung rot, Basis nicht verglichen: node tools/k.mjs\n    Grund', 'Betroffene Prüfung rot: node tools/n.mjs\n    Grund'])

// Echter Lauf im Wegwerf-Repo
const SKRIPT = resolve(import.meta.dirname, 'pr-vorpruefung-betroffen.mjs')
const wurzel = mkdtempSync(join(tmpdir(), 'betroffen-'))
const temp = mkdtempSync(join(tmpdir(), 'betroffen-temp-'))
const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: wurzel, encoding: 'utf8', timeout: 20_000 })
const schreibe = (dateien) => {
  for (const [p, t] of Object.entries(dateien)) {
    mkdirSync(dirname(join(wurzel, p)), { recursive: true })
    writeFileSync(join(wurzel, p), t)
  }
  git('add', '.')
  git('commit', '-q', '-m', 'x')
}
const starte = (env = {}, sekunden = '40') => {
  const r = spawnSync(process.execPath, [SKRIPT, 'basis', sekunden], { cwd: wurzel, encoding: 'utf8', timeout: 60_000, env: { ...process.env, TMPDIR: temp, TEMP: temp, TMP: temp, VORPRUEFUNG_TESTS: '', PR_BASIS: 'zug', PR_TEXT: 'x', PR_ZIEL: 'y', ...env } })
  return { status: r.status, aus: r.stdout, fehler: r.stderr }
}
const PRUEFT = (soll) => `import { wert } from './wert.mjs'\nfor (const n of ['PR_BASIS', 'PR_TEXT', 'PR_ZIEL', 'PATCHNOTES_BASIS']) if (n in process.env) { console.error('FEHLER: ' + n + ' durchgereicht'); process.exit(1) }\nif (process.env.VORPRUEFUNG_TESTS !== 'aus') { console.error('FEHLER: Tests starten Tests'); process.exit(1) }\nif (wert !== ${soll}) { console.error('FEHLER: Wert ' + wert); process.exit(1) }\n`
try {
  git('init', '-q', '-b', 'main')
  symlinkSync(resolve(import.meta.dirname, '../node_modules'), join(wurzel, 'node_modules'), 'junction') // tsx für den Wächter in TypeScript
  schreibe({ '.gitignore': 'node_modules\n', 'package.json': '{}\n', 'tools/wert.mjs': 'export const wert = 1\n', 'tools/gut.test.mjs': PRUEFT(1), 'tools/fremd.test.mjs': "process.exit(1)\n", 'tools/alt.test.mjs': PRUEFT(5) })
  git('branch', 'basis')
  schreibe({ 'tools/wert.mjs': 'export const wert = 2\n' })
  const rot = starte()
  assert.equal(rot.status, 1, rot.fehler)
  assert.match(rot.fehler, /Betroffene Prüfung rot: node tools\/gut\.test\.mjs\n {4}FEHLER: Wert 2/)
  assert.doesNotMatch(rot.fehler, /alt\.test|fremd\.test/, 'auf der Basis rot bzw. nicht betroffen: kein Befund')
  assert.match(rot.aus, /tools\/alt\.test\.mjs ist rot, auf der Basis aber auch/)
  assert.deepEqual(starte({ VORPRUEFUNG_TESTS: 'aus' }), { status: 0, aus: '', fehler: '' }, 'abgeschaltet')
  schreibe({ 'tools/gut.test.mjs': PRUEFT(2), 'tools/pruef-dauern.json': JSON.stringify({ tests: { 'alt.test.mjs': 99 } }) })
  const gruen = starte()
  assert.equal(gruen.status, 0, gruen.fehler)
  assert.match(gruen.aus, /1 betroffene Prüfungen liefen nicht .*tools\/alt\.test\.mjs/, 'zu lange Prüfung bleibt der Kette')
  // Der Patch-Notes-Wächter bekommt die Basis (sonst prüft er nichts und endet grün), die anderen Tests nicht (PRUEFT)
  schreibe({ 'data/patchnotes/a.yaml': 'text: x\n', 'pipeline/check-patchnotes-titel.ts': "const basis: string = String(process.env.PATCHNOTES_BASIS)\nconsole.error('FEHLER: Basis ' + basis)\nprocess.exit(1)\n" })
  const titel = starte()
  assert.equal(titel.status, 1, titel.fehler)
  assert.match(titel.fehler, new RegExp(`Betroffene Prüfung rot: npx tsx pipeline/check-patchnotes-titel\\.ts\n {4}FEHLER: Basis ${git('rev-parse', 'basis').trim()}`))
  assert.doesNotMatch(titel.fehler, /durchgereicht/, 'nur der Wächter bekommt die Basis')
  // Abgestürzter Wächter: rot, auch wenn er auf der Basis ebenso abstürzt. Ein Fund, den auch die Basis hat, bleibt Hinweis; ein eigener nennt Fundstelle und Abhilfe.
  git('checkout', '-q', '--detach', 'basis')
  schreibe({
    'package.json': '{ "type": "module" }',
    'tools/check-logic-vollstaendig.mjs': 'process.exit(1)',
    'pipeline/check-beleg-href.ts': 'process.exit(3)',
    'tools/stumme-pfade.mjs': "import { existsSync } from 'node:fs'\nif (process.argv.includes('--liste')) {\n  console.log(['tools/neu.mjs: 1 no-empty', 'tools/alt.mjs: 2 no-empty', ...Array.from({ length: 12 }, (_, i) => 'fuell' + i)].join(String.fromCharCode(10)))\n  process.exit(0)\n}\nif (process.argv.slice(3).some((f) => !existsSync(f))) process.exit(1)\nif (existsSync('tools/neu.mjs')) {\n  console.error('✖ Neue stumme catch-Blöcke ' + process.argv.slice(2).join(' '))\n  for (let i = 0; i < 12; i++) console.error('danach ' + i)\n  process.exit(1)\n}",
    'tools/shared-ungetestet.mjs': "if (process.argv.includes('--liste')) console.log('tools/neu.mjs: nie zeigen')\nfor (let i = 0; i < 9; i++) console.error('zeile' + i)\nconsole.error('Paket fehlt')\nconsole.error('✖ Folgefehler')\nprocess.exit(2)",
  })
  git('branch', '-f', 'basis', 'HEAD')
  schreibe({ 'tools/neu.mjs': 'export const n = 1', 'pipeline/lib/x.ts': 'export const x = 1', 'pipeline/check-x.ts': 'export const c = 1', 'web/src/neu.tsx': 'export const c = 1' })
  const waechterLauf = starte()
  assert.equal(waechterLauf.status, 1)
  const befunde = waechterLauf.fehler
  assert.match(befunde, /Wächter nicht gelaufen \(technischer Fehler[^\n]*: node tools\/shared-ungetestet\.mjs\n {4}zeile3\n[^]*Paket fehlt\n {4}✖ Folgefehler/)
  assert.doesNotMatch(befunde, /zeile2\n|nie zeigen|Tun: Für/, 'höchstens acht Zeilen, ohne Fundstellen und Abhilfe: der Wächter hat nicht geurteilt')
  assert.match(befunde, /Betroffene Prüfung rot: node tools\/stumme-pfade\.mjs --dateien pipeline\/check-x\.ts pipeline\/lib\/x\.ts tools\/neu\.mjs\n {4}✖ Neue stumme catch-Blöcke --dateien pipeline\/check-x\.ts pipeline\/lib\/x\.ts tools\/neu\.mjs\n {4}Fundstelle: tools\/neu\.mjs: 1 no-empty\n {4}Tun: Im neuen catch/)
  assert.doesNotMatch(befunde, /alt\.mjs|danach/)
  assert.match(waechterLauf.aus, /tools\/check-logic-vollstaendig\.mjs ist rot, auf der Basis aber auch/)
  assert.match(waechterLauf.aus, /liefen nicht .*: pipeline\/check-beleg-href\.ts/, 'ohne Netz kein Urteil: gemeldet, nie still')
  // Viele Aufträge, einer rot, auch auf der Basis rot (Issue 7920): es bleibt Zeit für den Vergleich, also nur ein Hinweis
  git('checkout', '-q', '--detach', 'basis')
  git('rm', '-q', '-r', 'tools')
  const langsam = Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`tools/s${String(i).padStart(2, '0')}.test.mjs`, "// viel.mjs\nawait new Promise((r) => setTimeout(r, 1000))\n"]))
  schreibe({ ...langsam, 'tools/a-rot.test.mjs': "// viel.mjs\nprocess.exit(1)\n", 'tools/viel.mjs': 'export const v = 1\n' })
  git('branch', '-f', 'basis', 'HEAD')
  schreibe({ 'tools/viel.mjs': 'export const v = 2\n' })
  const einer = { CI: '', CLAUDE_CODE_REMOTE: '' } // eine Prüfung nach der anderen
  const viele = starte(einer, '16')
  assert.equal(viele.status, 0, viele.fehler)
  assert.match(viele.aus, /tools\/a-rot\.test\.mjs ist rot, auf der Basis aber auch/)
  assert.match(viele.aus, /liefen nicht /)
  // Reicht die Zeit nicht einmal für den Klon: weiter rot, aber ehrlich benannt
  const knapp = starte(einer, '4')
  assert.equal(knapp.status, 1)
  assert.match(knapp.fehler, /Betroffene Prüfung rot, Basis nicht verglichen: node tools\/a-rot\.test\.mjs/)
  assert.equal(git('status', '--porcelain'), '', 'der Lauf lässt nichts im Repo liegen')
  assert.deepEqual(readdirSync(temp).filter((n) => /^(?:vorpruefung-basis|lauf-temp)-/.test(n)), [], 'und keinen Klon im Temp-Ordner')
} finally {
  unlinkSync(join(wurzel, 'node_modules')) // erst den Verweis lösen, nie sein Ziel löschen
  rmSync(wurzel, { recursive: true, force: true })
  rmSync(temp, { recursive: true, force: true })
}

console.log('pr-vorpruefung-betroffen.test: ok')
