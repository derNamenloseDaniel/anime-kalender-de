/** Gegenprobe zu `tools/detektiv-ungetestet.mjs`: Aufruf `node tools/detektiv-ungetestet.test.mjs`. Mutationsprobe: `tools/mutationen/detektiv-ungetestet.json`. */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { bewerte, gegenGrenze, istRegelDatei, messe, regelFunktionen, woherZeilen } from './detektiv-ungetestet.mjs'

const WERKZEUG = join(dirname(fileURLToPath(import.meta.url)), 'detektiv-ungetestet.mjs')
const karte = (o) => new Map(Object.entries(o))
const A = 'tools/daten-detektiv/regeln-a.ts'
const B = 'tools/daten-detektiv/regeln-b.ts'

// Fixture: zwei Regeldateien, je vier Regeln. Je Rolle zwei Glieder: getestet nach Name, getestet nach Kennung, ungetestet, Name und Kennung nur im Kommentar.
// Dazu Nicht-Regeln, die nicht zählen dürfen: nicht exportiert, kein regel()-Aufruf, fremde Kennung, Regel außerhalb von regeln-*.ts und in einem Unterordner.
const REGELN_A = `import { regel } from './regel.ts'
export function aName(b) { return regel('DD-91', 'n', 'f', 1, []) }
export const aName2 = (b) => { const r = regel('DD-92', 'n', 'f', 1, []); return r }
export function aKennung(b) { return regel('DD-93', 'n', 'f', 1, []) }
export const aKennung2 = (b) => regel('DD-94', 'n', 'f', 1, [])
function intern(b) { return regel('DD-99', 'n', 'f', 1, []) }
export function keineRegel(b) { return [] }
export function fremd(b) { return regel('XX-10', 'n', 'f', 1, []) }
export const KONSTANTE = 5
`
const REGELN_B = `import { regel } from './regel.ts'
export function bOffen(b) { return regel('DD-95', 'n', 'f', 1, []) }
export function bOffen2(b) { return regel('DD-96', 'n', 'f', 1, []) }
export function bKomm(b) { return regel('DD-97', 'n', 'f', 1, []) }
export function bKomm2(b) { return regel('DD-98', 'n', 'f', 1, []) }
`
const DATEIEN = {
  [A]: REGELN_A,
  [B]: REGELN_B,
  'tools/daten-detektiv/laden.ts': "export function ausserhalb() { return regel('DD-81', 'n', 'f', 1, []) }\n",
  'tools/daten-detektiv/sub/regeln-c.ts': "export function unterordner() { return regel('DD-82', 'n', 'f', 1, []) }\n",
  // Name im Code: aName und aName2 (Nenner zählt nur ganze Wörter, daher auch Teilwort-Köder).
  'tools/daten-detektiv-regeln-a.test.mjs': "import { aName, aName2 } from './daten-detektiv/regeln-a.ts'\naName(); aName2()\nbOffenX(); xbOffen2(); bOffen_3()\n",
  // Kennung im Code: DD-93 und DD-94; Köder DD-950 (nicht DD-95), DD-96x, XDD-96 und DD-6 greifen nicht.
  'pipeline/check-detektiv-x.ts': "gleich('DD-93', 1)\ngleich(\"DD-94\", 2)\nconst k = ['DD-950', 'DD-96x', 'XDD-96', 'DD-9', 'A-DD-95', 'DD-95-x']\n",
  // Nur Kommentare: Name und Kennung zählen nicht.
  'tools/y.test.mjs': "// bKomm DD-98\n/* bKomm2 DD-97 */\nconsole.log(1)\n",
  // Keine Testdatei: nennt bOffen und DD-95, zählt nicht.
  'tools/hilfe.mjs': "bOffen(); bOffen2(); 'DD-95'; 'DD-96'\n",
}

// Erkennung der Regelfunktionen: Formen, Kennung, Ausschlüsse.
assert.deepEqual(regelFunktionen(A, REGELN_A), [
  { name: 'aName', id: 'DD-91' },
  { name: 'aName2', id: 'DD-92' },
  { name: 'aKennung', id: 'DD-93' },
  { name: 'aKennung2', id: 'DD-94' },
])
assert.deepEqual(regelFunktionen(B, REGELN_B).map((r) => `${r.name} ${r.id}`), ['bOffen DD-95', 'bOffen2 DD-96', 'bKomm DD-97', 'bKomm2 DD-98'])
for (const p of [A, B, 'tools/daten-detektiv/regeln-zeug.ts']) assert.equal(istRegelDatei(p), true, p)
for (const p of ['tools/daten-detektiv/regeln-a.tsx', 'x/tools/daten-detektiv/regeln-a.ts', 'tools/daten-detektiv/regeln-s/c.ts', 'tools/daten-detektiv/laden.ts', 'tools/daten-detektiv/sub/regeln-c.ts', 'tools/daten-detektiv/regeln-a.test.ts', 'shared/regeln-a.ts', 'tools/daten-detektiv/regeln-a.mjs']) assert.equal(istRegelDatei(p), false, p)
// Sonderformen: Funktionsausdruck zählt, mehrere regel()-Aufrufe: der erste gilt; Überladung ohne Rumpf, Wert ohne Initialisierer, fremde und unvollständige Kennungen zählen nicht.
assert.deepEqual(
  regelFunktionen(A, "export const fe = function (b) { return regel('DD-91', 'n', 'f', 1, []) }\nexport function zwei(b) { if (b) return regel('DD-92', 'n', 'f', 1, []); return regel('DD-93', 'n', 'f', 1, []) }\n"),
  [{ name: 'fe', id: 'DD-91' }, { name: 'zwei', id: 'DD-92' }],
)
assert.deepEqual(
  regelFunktionen(A, "export function ueber(b: number): Regel\nexport function ueber(b: string): Regel\nexport function ueber(b: any): Regel { return regel('DD-91', 'n', 'f', 1, []) }\nexport let leer: Regel\nexport const nurWert = regel('DD-92', 'n', 'f', 1, [])\n"),
  [{ name: 'ueber', id: 'DD-91' }],
)
assert.deepEqual(regelFunktionen(A, "export function x1(b) { return regel('XDD-91', 'n', 'f', 1, []) }\nexport function x2(b) { return regel('DD-91x', 'n', 'f', 1, []) }\nexport function x3(b) { return regel('dd-91', 'n', 'f', 1, []) }\nexport function x4(b) { return regel(kennung, 'n', 'f', 1, []) }\nexport function x5(b) { return andere('DD-91', 'n', 'f', 1, []) }\nexport function x6(b) { return regel() }\nexport default function (b) { return regel('DD-92', 'n', 'f', 1, []) }\nconst innen = (b) => regel('DD-93', 'n', 'f', 1, [])\nasync function innenAsync(b) { return regel('DD-94', 'n', 'f', 1, []) }\nexport const keinePfeilRegel = (b) => []\n"), [])
assert.deepEqual(regelFunktionen(A, 'export function vorlage(b) { return regel(`DD-94`, "n", "f", 1, []) }\n'), [{ name: 'vorlage', id: 'DD-94' }], 'Zeichenkette ohne Platzhalter in Backticks zählt')
console.log('  ✓ Erkennung')

// Bewertung je Regel: Name (zwei), Kennung (zwei), offen (zwei), Kommentar (zwei).
{
  const zeilen = bewerte(karte(DATEIEN))
  assert.deepEqual(
    zeilen.map((z) => `${z.id} ${z.name} ${z.art}`),
    ['DD-91 aName getestet', 'DD-92 aName2 getestet', 'DD-93 aKennung getestet', 'DD-94 aKennung2 getestet', 'DD-95 bOffen ungetestet', 'DD-96 bOffen2 ungetestet', 'DD-97 bKomm ungetestet', 'DD-98 bKomm2 ungetestet'],
  )
  assert.deepEqual(zeilen[0].tests, ['tools/daten-detektiv-regeln-a.test.mjs'], 'nach Name')
  assert.deepEqual(zeilen[2].tests, ['pipeline/check-detektiv-x.ts'], 'nach Kennung')
  assert.deepEqual(zeilen[4].tests, [])
  const s = messe(karte(DATEIEN))
  assert.equal(s.regeln, 8)
  assert.equal(s.gesamt, 4)
  assert.deepEqual(s.ungetestet, [
    { modul: B, name: 'bOffen', id: 'DD-95' },
    { modul: B, name: 'bOffen2', id: 'DD-96' },
    { modul: B, name: 'bKomm', id: 'DD-97' },
    { modul: B, name: 'bKomm2', id: 'DD-98' },
  ])
  // Name allein oder Kennung allein genügt, auch in „pipeline/check-*.mjs“ und unter web/src (zwei Glieder je Weg).
  const nur = messe(karte({ ...DATEIEN, 'pipeline/check-q.mjs': 'bOffen()\n', 'web/src/q.test.ts': "'DD-96'\n" }))
  assert.deepEqual(nur.ungetestet.map((u) => u.name), ['bKomm', 'bKomm2'])
  console.log('  ✓ Bewertung')
}

// --woher: Zeilen mit Testdateien (höchstens drei, dazu die Gesamtzahl), Filter nach Modul, Name oder Kennung.
{
  const viele = { ...DATEIEN, 'tools/p1.test.mjs': 'aName()\n', 'tools/p2.test.mjs': 'aName()\n', 'tools/p3.test.mjs': 'aName2()\n' }
  const zeilen = bewerte(karte(viele))
  const soll = woherZeilen(zeilen)
  assert.equal(soll[0], `${A} aName DD-91 getestet 3 Testdateien: tools/daten-detektiv-regeln-a.test.mjs, tools/p1.test.mjs, tools/p2.test.mjs`)
  assert.equal(soll[1], `${A} aName2 DD-92 getestet 2 Testdateien: tools/daten-detektiv-regeln-a.test.mjs, tools/p3.test.mjs`)
  const vier = woherZeilen(bewerte(karte({ ...viele, 'tools/p4.test.mjs': 'aName()\n' })))
  assert.equal(vier[0], `${A} aName DD-91 getestet 4 Testdateien: tools/daten-detektiv-regeln-a.test.mjs, tools/p1.test.mjs, tools/p2.test.mjs, … (+1)`)
  assert.equal(soll[2], `${A} aKennung DD-93 getestet 1 Testdateien: pipeline/check-detektiv-x.ts`)
  assert.equal(soll[4], `${B} bOffen DD-95 ungetestet`)
  assert.equal(soll.length, 8)
  assert.deepEqual(woherZeilen(zeilen, B), soll.slice(4), 'Modulfilter')
  assert.deepEqual(woherZeilen(zeilen, 'aKennung2'), [soll[3]], 'Namensfilter')
  assert.deepEqual(woherZeilen(zeilen, 'DD-97'), [soll[6]], 'Kennungsfilter')
  assert.deepEqual(woherZeilen(zeilen, 'DD-9'), [], 'Kennung nur ganz')
  assert.deepEqual(woherZeilen(zeilen, 'gibtsnicht'), [])
  console.log('  ✓ --woher')
}

// Ratsche: gegen die Grenzdatei und gegen die Basis.
{
  const stand = { regeln: 25, gesamt: 5 }
  assert.equal(gegenGrenze(stand, { gesamt: 5 }).fehler.length, 0, 'gleich ist grün')
  assert.equal(gegenGrenze(stand, { gesamt: 4 }).fehler.length, 1, 'um eins zu hoch')
  assert.match(gegenGrenze(stand, { gesamt: 4 }).fehler[0], /5 statt höchstens 4/)
  assert.deepEqual(gegenGrenze(stand, { gesamt: 9 }).neu, { gesamt: 5 }, 'gesunken wird übernommen')
  assert.deepEqual(gegenGrenze({ regeln: 25, gesamt: 9 }, { gesamt: 5 }).neu, { gesamt: 5 }, 'erhöht nie')
  assert.equal(gegenGrenze(stand, { gesamt: 5 }, { gesamt: 5 }).fehler.length, 0, 'Basis gleich')
  assert.equal(gegenGrenze(stand, { gesamt: 5 }, { gesamt: 6 }).fehler.length, 0, 'Basis höher')
  assert.equal(gegenGrenze(stand, { gesamt: 5 }, { gesamt: 4 }).fehler.length, 1, 'Grenze höher als Basis')
  assert.equal(gegenGrenze(stand, {}).fehler.length, 1, 'fehlende Grenze ist rot')
  assert.equal(gegenGrenze(stand, { gesamt: '5' }).fehler.length, 1, 'Text statt Zahl ist rot')
  console.log('  ✓ Ratsche')
}

// Prozess im Wegwerf-Repo: Exit-Code und Schlusszeile.
const wurzel = mkdtempSync(join(tmpdir(), 'detektiv-ungetestet-'))
const git = (...a) => execFileSync('git', a, { cwd: wurzel, windowsHide: true, timeout: 60000, stdio: 'ignore' })
const schreibe = (pfad, text) => {
  mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
  writeFileSync(join(wurzel, pfad), text)
}
const GRENZDATEI = 'tools/detektiv-ungetestet-grenze.json'
const lauf = (...a) => spawnSync(process.execPath, [WERKZEUG, wurzel, ...a], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: '' } })
const lesen = () => JSON.parse(readFileSync(join(wurzel, GRENZDATEI), 'utf8'))
try {
  git('init', '-q')
  for (const [pfad, text] of Object.entries(DATEIEN)) schreibe(pfad, text)
  schreibe(GRENZDATEI, '{"gesamt":3}\n')
  git('add', '-A')
  let r = lauf()
  assert.equal(r.status, 1, `vier ungetestete bei Grenze 3 muss rot sein: ${r.stdout}${r.stderr}`)
  assert.match(r.stderr, /4 statt höchstens 3/)
  schreibe(GRENZDATEI, '{"gesamt":4}\n')
  r = lauf()
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
  assert.equal(r.stdout, 'detektiv-ungetestet: 4 von 8 Detektiv-Regeln ohne Test, nur sinkend.\n')
  // Echter Test für bKomm statt Kommentar: 3 von 8, Grenze 4 ist gesunken (grün mit Hinweis), festschreiben senkt.
  schreibe('tools/z.test.mjs', 'bKomm()\n')
  git('add', '-A')
  r = lauf()
  assert.equal(r.status, 0, r.stderr)
  assert.match(r.stdout, /^detektiv-ungetestet: 3 von 8 Detektiv-Regeln ohne Test, nur sinkend\. Gesunken: /)
  r = lauf('--festschreiben')
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(lesen(), { gesamt: 3 })
  // Festschreiben fragt die Basis nicht: auch im PR-Ereignis ohne Merge-Commit grün (der Bestandsbau läuft nie im PR).
  schreibe(GRENZDATEI, '{"gesamt":9}\n')
  r = spawnSync(process.execPath, [WERKZEUG, wurzel, '--festschreiben'], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: 'pull_request' } })
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
  assert.deepEqual(lesen(), { gesamt: 3 })
  schreibe('tools/z.test.mjs', '1\n')
  r = lauf('--festschreiben')
  assert.equal(r.status, 1, 'Festschreiben erhöht nie')
  assert.deepEqual(lesen(), { gesamt: 3 })
  console.log('  ✓ Prozess')

  r = lauf('--liste')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout, `${B} bOffen DD-95\n${B} bOffen2 DD-96\n${B} bKomm DD-97\n${B} bKomm2 DD-98\n`)
  r = lauf('--woher', 'DD-95')
  assert.equal(r.stdout, `${B} bOffen DD-95 ungetestet\n`)
  r = lauf('--woher')
  assert.equal(r.stdout.trim().split('\n').length, 8, 'ohne Filter alle acht')
  // Filter vor der Wurzel: der Filter darf nicht als Wurzel gelten.
  r = spawnSync(process.execPath, [WERKZEUG, '--woher', B, wurzel], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: '' } })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(r.stdout.trim().split('\n').length, 4, 'Filter Modul, vier Regeln')
  r = lauf('--woher', 'gibtsnicht')
  assert.equal(r.status, 1, 'ohne Treffer Exit 1')
  assert.match(r.stderr, /keine Regel zu „gibtsnicht“/)
  console.log('  ✓ --liste, --woher als Prozess')

  // Ohne Regelfunktion ist der Wächter blind: Exit 1 mit Meldung.
  const leer = mkdtempSync(join(tmpdir(), 'detektiv-ungetestet-leer-'))
  try {
    execFileSync('git', ['init', '-q'], { cwd: leer, windowsHide: true, timeout: 60000, stdio: 'ignore' })
    writeFileSync(join(leer, 'README.md'), 'x\n')
    for (const schalter of [[], ['--liste']]) {
      r = spawnSync(process.execPath, [WERKZEUG, leer, ...schalter], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: '' } })
      assert.equal(r.status, 1, `blinder Wächter muss rot sein: ${r.stdout}${r.stderr}`)
      assert.match(r.stderr, /0 Regelfunktionen in tools\/daten-detektiv\/regeln-\*\.ts gefunden/)
    }
  } finally {
    rmSync(leer, { recursive: true, force: true })
  }

  // PR-Ereignis: Basis ist HEAD^1 des Merge-Commits; eine höhere Grenze als dort ist rot, eine gleiche oder niedrigere grün,
  // fehlt die Datei auf der Basis, gilt nur die Grenzdatei; ohne Merge-Commit ist kein Urteil möglich (rot).
  const ID = ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid']
  const mitWurzel = (w) => (...a) => execFileSync('git', a, { cwd: w, windowsHide: true, timeout: 60000, stdio: 'ignore' })
  const prLauf = (w, ereignis) => spawnSync(process.execPath, [WERKZEUG, w], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: ereignis, GITHUB_BASE_REF: '' } })
  /** Wegwerf-Repo mit Basis (Grenze `basisText`, null = keine Datei), Seitenzweig (Grenze `seiteText`) und Merge-Commit; `merge: false` lässt es bei der Basis. */
  function prRepo(basisText, seiteText, merge = true) {
    const w = mkdtempSync(join(tmpdir(), 'detektiv-ungetestet-pr-'))
    const g = mitWurzel(w)
    const s = (pfad, text) => {
      mkdirSync(dirname(join(w, pfad)), { recursive: true })
      writeFileSync(join(w, pfad), text)
    }
    g('init', '-q')
    for (const [pfad, text] of Object.entries(DATEIEN)) s(pfad, text)
    s('tools/z.test.mjs', 'bKomm(); bKomm2(); bOffen(); bOffen2()\n')
    if (basisText !== null) s(GRENZDATEI, basisText)
    g('add', '-A')
    g(...ID, 'commit', '-q', '-m', 'basis')
    if (!merge) return w
    g('checkout', '-q', '-b', 'seite')
    s(GRENZDATEI, seiteText)
    g('add', '-A')
    g(...ID, 'commit', '-q', '--allow-empty', '-m', 'seite')
    g('checkout', '-q', '-')
    s('README.md', 'x\n')
    g('add', '-A')
    g(...ID, 'commit', '-q', '-m', 'main weiter')
    g(...ID, 'merge', '-q', '--no-ff', '-m', 'merge', 'seite')
    return w
  }
  const prFall = (basisText, seiteText, merge) => {
    const w = prRepo(basisText, seiteText, merge)
    try {
      return { pr: prLauf(w, 'pull_request'), ohne: prLauf(w, '') }
    } finally {
      rmSync(w, { recursive: true, force: true })
    }
  }
  let f = prFall('{"gesamt":0}\n', '{"gesamt":5}\n')
  assert.equal(f.pr.status, 1, `höhere Grenze als auf der Basis muss rot sein: ${f.pr.stdout}${f.pr.stderr}`)
  assert.match(f.pr.stderr, /höher als auf der Basis \(0\)/)
  assert.equal(f.ohne.status, 0, 'ohne PR-Ereignis gilt nur die Grenzdatei')
  f = prFall('{"gesamt":5}\n', '{"gesamt":5}\n')
  assert.equal(f.pr.status, 0, `gleiche Grenze wie auf der Basis ist grün: ${f.pr.stdout}${f.pr.stderr}`)
  f = prFall('{"gesamt":7}\n', '{"gesamt":5}\n')
  assert.equal(f.pr.status, 0, `niedrigere Grenze als auf der Basis ist grün: ${f.pr.stdout}${f.pr.stderr}`)
  f = prFall(null, '{"gesamt":5}\n')
  assert.equal(f.pr.status, 0, `neue Grenzdatei (auf der Basis nicht vorhanden) ist grün: ${f.pr.stdout}${f.pr.stderr}`)
  f = prFall('{"gesamt":5}\n', '{"gesamt":5}\n', false)
  assert.equal(f.pr.status, 1, `ohne Merge-Commit ist kein Urteil möglich: ${f.pr.stdout}${f.pr.stderr}`)
  assert.match(f.pr.stderr, /Basis nicht lesbar/)
  console.log('  ✓ Basis im PR-Ereignis')

  // PR nach zug (tools/ratsche-main.mjs, Fahrt 6293): Basis und eigene Datei erlauben 5, origin/main wurde auf 0 gesenkt → rot.
  {
    const w = prRepo('{"gesamt":5}\n', '{"gesamt":5}\n')
    try {
      const g = mitWurzel(w)
      g('checkout', '-q', '-b', 'main-gesenkt')
      writeFileSync(join(w, GRENZDATEI), '{"gesamt":0}\n')
      g(...ID, 'commit', '-q', '-am', 'festschreiben')
      g('update-ref', 'refs/remotes/origin/main', 'HEAD')
      g('checkout', '-q', '-')
      rmSync(join(w, 'tools/z.test.mjs')) // ohne diesen Test sind Regeln ungetestet (Stand > 0, ≤ 5)
      const zug = spawnSync(process.execPath, [WERKZEUG, w], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug' } })
      assert.equal(zug.status, 1, `Basis zug, main erlaubt 0: rot: ${zug.stdout}${zug.stderr}`)
      assert.match(zug.stderr, /Detektiv-Regeln ohne Test: \d+ statt höchstens 0/)
      assert.equal(prLauf(w, 'pull_request').status, 0, 'PR nach main (ohne GITHUB_BASE_REF zug): nur eigene Datei und Basis')
      // Netz: origin/main fehlt und der Remote ist nicht erreichbar (kein origin) → Exit 3 mit Zeile „Netz: …“, kein Verstoß (Exit 1).
      g('update-ref', '-d', 'refs/remotes/origin/main')
      const netz = spawnSync(process.execPath, [WERKZEUG, w], { encoding: 'utf8', timeout: 60000, windowsHide: true, env: { ...process.env, GITHUB_EVENT_NAME: 'pull_request', GITHUB_BASE_REF: 'zug' } })
      assert.equal(netz.status, 3, `Basis zug, main nicht holbar: Exit 3: ${netz.stdout}${netz.stderr}`)
      assert.match(netz.stderr, /^Netz: origin\/main fehlt und ließ sich nicht holen/m)
    } finally {
      rmSync(w, { recursive: true, force: true })
    }
    console.log('  ✓ PR nach zug misst auch gegen main')
  }
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('detektiv-ungetestet.test: ok')
