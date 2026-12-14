// Test für tools/wissensbaum-pruefen.mjs: je Prüfung ein roter Fall in einer Wegwerf-Wurzel (Größe von Kern, Blatt und
// Index; toter Pfad und Link; Waise; Verweis ohne Auslöser), der grüne Grundfall, Exit-Codes als Prozess, und der echte
// Baum dieses Repos grün gegen die Grenzen aus dem Test (nicht aus der Datei).
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { groesse, indexZiele, pruefeBaum } from './wissensbaum-pruefen.mjs'

const REPO = join(import.meta.dirname, '..')
const WERKZEUG = join(import.meta.dirname, 'wissensbaum-pruefen.mjs')
const GRENZEN = { kerne: { '.claude/agents/bauer.md': 400 }, blatt: 300, index: 200 }
const KERN = [
  'Kern. Ordner `.claude/baum/bauen/` (B).',
  'Blätter: B eins (vor dem ersten Edit), B zwei (beim Push).',
  '',
].join('\n')

/** Wegwerf-Wurzel mit Kern, zwei Blättern und optionalen Änderungen `{ pfad: text | null }`. */
function baue(aenderungen = {}) {
  const w = mkdtempSync(join(tmpdir(), 'wb-pruefen-'))
  const dateien = {
    '.claude/agents/bauer.md': KERN,
    '.claude/baum/bauen/eins.md': '# Eins\nText.\n',
    '.claude/baum/bauen/zwei.md': '# Zwei\nText.\n',
    'tools/wissensbaum/grenzen.json': JSON.stringify(GRENZEN),
    ...aenderungen,
  }
  for (const [pfad, text] of Object.entries(dateien)) {
    if (text === null) continue
    mkdirSync(dirname(join(w, pfad)), { recursive: true })
    writeFileSync(join(w, pfad), text)
  }
  return w
}

/** Wurzel bauen, Wächter in-process fahren, Wurzel löschen. */
function fahre(aenderungen, grenzen = GRENZEN) {
  const w = baue(aenderungen)
  try {
    return pruefeBaum(w, grenzen)
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}

const rot = (e, muster, name) => assert.ok(e.fehler.some((f) => muster.test(f)), `${name}: ${e.fehler.join(' | ')}`)

function gruenFaelle() {
  const g = fahre({})
  assert.deepEqual(g.fehler, [])
  assert.equal(g.zaehler, 'Kerne bauer.md 99/400; Blätter 2 (längstes 13/300); Indizes 0; verwiesen 2/2')
  const index = '- `.claude/baum/bauen/eins.md` — vor dem ersten Edit\n- [zwei](zwei.md): beim Push\n'
  const mitIndex = fahre({ '.claude/agents/bauer.md': 'Kern ohne Verweiszeile.\n', '.claude/baum/bauen/INDEX.md': index })
  assert.deepEqual(mitIndex.fehler, [], 'Blatt über Indexzeile erreichbar, Kern ohne Verweise ist kein Fund')
  assert.match(mitIndex.zaehler, /Indizes 1; verwiesen 2\/2$/)
  const fach = fahre({ 'docs/wissen/x.md': 'x', '.claude/baum/bauen/INDEX.md': '- `docs/wissen/x.md` Fachnachschlag, wenn Details nötig\n- `.claude/baum/bauen/eins.md` a\n- `.claude/baum/bauen/zwei.md` b\n' })
  assert.deepEqual(fach.fehler, [], 'Index nennt Fachnachschlag außerhalb des Baums: kein Verweis-Fund')
  const fremd = fahre({ '.claude/baum/bauen/notiz.txt': 'x'.repeat(5000) })
  assert.deepEqual(fremd.fehler, [], 'Nicht-Markdown-Dateien sind keine Blätter')
  const archiv = fahre({ '.claude/baum/archiv/anlaesse.md': 'x'.repeat(5000) + ' `tools/gibt-es-nicht.mjs`' })
  assert.deepEqual(archiv.fehler, [], 'Archiv: keine Grenze, keine Waisenprüfung')
  assert.deepEqual(groesse('a', 'x'.repeat(10), 10), [], 'genau auf der Grenze ist grün')
  assert.equal(groesse('a', 'x'.repeat(11), 10).length, 1, 'ein Zeichen drüber ist rot')
}

function groessenFaelle() {
  const kern = fahre({ '.claude/agents/bauer.md': `${KERN}${'k'.repeat(401 - KERN.length)}` })
  rot(kern, /^Kern \.claude\/agents\/bauer\.md: 401 Zeichen über Grenze 400$/, 'Kern 401')
  const blatt = fahre({ '.claude/baum/bauen/zwei.md': 'b'.repeat(301) })
  rot(blatt, /^Blatt \.claude\/baum\/bauen\/zwei\.md: 301 Zeichen über Grenze 300$/, 'Blatt 301')
  assert.equal(blatt.fehler.length, 1, 'nur das zu große Blatt')
  const index = fahre({ '.claude/baum/bauen/INDEX.md': `- \`.claude/baum/bauen/eins.md\` wann\n- \`.claude/baum/bauen/zwei.md\` wann\n${'i'.repeat(200)}` })
  rot(index, /^Index \.claude\/baum\/bauen\/INDEX\.md: \d+ Zeichen über Grenze 200$/, 'Index zu groß')
  const knapp = fahre({ '.claude/baum/bauen/zwei.md': 'b'.repeat(300) })
  assert.deepEqual(knapp.fehler, [], 'Blatt mit 300 Zeichen ist grün')
}

function linkFaelle() {
  rot(fahre({ '.claude/baum/bauen/eins.md': 'Siehe `tools/gibt-es-nicht.mjs`.\n' }), /^\.claude\/baum\/bauen\/eins\.md: tools\/gibt-es-nicht\.mjs existiert nicht$/, 'toter Pfad im Blatt')
  rot(fahre({ '.claude/agents/bauer.md': `${KERN}Siehe \`docs/gibt-es-nicht.md\`.\n` }), /^\.claude\/agents\/bauer\.md: docs\/gibt-es-nicht\.md existiert nicht$/, 'toter Pfad im Kern')
  rot(fahre({ '.claude/baum/bauen/eins.md': 'Siehe [zwei](gibt-es-nicht.md).\n' }), /^\.claude\/baum\/bauen\/eins\.md: Link gibt-es-nicht\.md existiert nicht$/, 'toter Link im Blatt')
  assert.deepEqual(fahre({ '.claude/baum/bauen/eins.md': 'Siehe [zwei](zwei.md#a) und [Web](https://example.org/x.md).\n' }).fehler, [], 'lebender Link mit Anker und Webadresse')
  const index = '- `.claude/baum/bauen/eins.md` wann 1\n- `.claude/baum/bauen/zwei.md` wann 2\n- `.claude/baum/bauen/weg.md` wann 3\n'
  const e = fahre({ '.claude/baum/bauen/INDEX.md': index })
  rot(e, /^Verweis ohne Blatt: \.claude\/baum\/bauen\/weg\.md$/, 'Indexzeile auf fehlendes Blatt')
  rot(fahre({ '.claude/baum/bauen/INDEX.md': '- [x](weg.md) wann\n' }), /INDEX\.md: Link weg\.md existiert nicht$/, 'toter Link im Index')
}

function erreichbarkeitFaelle() {
  const waise = fahre({ '.claude/baum/bauen/drei.md': '# Drei\n' })
  rot(waise, /^Blatt ohne Verweis: \.claude\/baum\/bauen\/drei\.md$/, 'Waise')
  assert.equal(waise.fehler.length, 1, 'nur die Waise')
  const unter = fahre({ '.claude/baum/pruefen/testen/tief.md': '# Tief\n' })
  rot(unter, /^Blatt ohne Verweis: \.claude\/baum\/pruefen\/testen\/tief\.md$/, 'Waise in Unterordner')
  rot(fahre({ '.claude/agents/bauer.md': KERN.replace('B zwei (beim Push)', 'B zwei') }), /bauer\.md: Verweis ohne Auslöser: B zwei$/, 'Verweis ohne Auslöser')
  rot(fahre({ '.claude/agents/bauer.md': KERN.replace('B zwei (beim Push)', 'B zwei ()') }), /Verweis ohne Auslöser: B zwei$/, 'leerer Auslöser')
  rot(fahre({ '.claude/agents/bauer.md': KERN.replace('\nBlätter: ', '\nBlaetter: ') }), /^Blatt ohne Verweis: \.claude\/baum\/bauen\/eins\.md$/, 'Blätter-Zeile entfernt')
  rot(fahre({ '.claude/baum/bauen/INDEX.md': '- `.claude/baum/bauen/eins.md` -\n' }), /^\.claude\/baum\/bauen\/INDEX\.md: Indexzeile ohne Auslöser: \.claude\/baum\/bauen\/eins\.md$/, 'Indexzeile ohne Auslöser')
  rot(fahre({ '.claude/baum/bauen/zwei.md': null }), /^Verweis ohne Blatt: \.claude\/baum\/bauen\/zwei\.md$/, 'Blatt gelöscht')
  const z = indexZiele('/w', '.claude/baum/INDEX.md', '- [b](b.md) — wann\n')
  assert.equal(z.ziele.length, 1)
  assert.deepEqual(z.fehler, [])
}

function handgriffFaelle() {
  const H = '.claude/handgriffe'
  const gruen = { [`${H}/INDEX.md`]: '- [pr/INDEX.md](pr/INDEX.md) — PR\n', [`${H}/pr/INDEX.md`]: '- einreichen → [einreichen.md](einreichen.md)\n', [`${H}/pr/einreichen.md`]: '# Einreichen\n' }
  const g = fahre(gruen)
  assert.deepEqual(g.fehler, [], 'Handgriff-Baum grün')
  assert.match(g.zaehler, /; Handgriffe 1$/)
  assert.doesNotMatch(fahre({}).zaehler, /Handgriffe/, 'ohne Ordner kein Zähler')
  rot(fahre({ ...gruen, [`${H}/pr/mergen.md`]: '# Mergen\n' }), /^\.claude\/handgriffe\/pr\/mergen\.md: nicht im INDEX\.md des Ordners verlinkt$/, 'Rezept ohne Indexzeile')
  rot(fahre({ ...gruen, [`${H}/wecker/stellen.md`]: '# Wecker\n' }), /^\.claude\/handgriffe\/wecker\/stellen\.md: Ordner ohne INDEX\.md$/, 'Ordner ohne Index')
  rot(fahre({ ...gruen, [`${H}/wecker/INDEX.md`]: '- [s](stellen.md)\n', [`${H}/wecker/stellen.md`]: '# W\n' }), /^\.claude\/handgriffe\/wecker\/INDEX\.md: nicht im INDEX\.md darüber verlinkt$/, 'Unterindex ohne Zeile oben')
  rot(fahre({ ...gruen, [`${H}/pr/einreichen.md`]: 'e'.repeat(301) }), /^Handgriff \.claude\/handgriffe\/pr\/einreichen\.md: 301 Zeichen über Grenze 300$/, 'Rezept zu groß')
  rot(fahre({ ...gruen, [`${H}/pr/INDEX.md`]: `- [einreichen.md](einreichen.md)\n${'i'.repeat(200)}` }), /^Handgriff-Index \.claude\/handgriffe\/pr\/INDEX\.md: \d+ Zeichen über Grenze 200$/, 'Index zu groß')
  rot(fahre({ ...gruen, [`${H}/pr/einreichen.md`]: 'Siehe `tools/gibt-es-nicht.mjs`.\n' }), /^\.claude\/handgriffe\/pr\/einreichen\.md: tools\/gibt-es-nicht\.mjs existiert nicht$/, 'toter Pfad im Rezept')
}

function prozessFaelle() {
  const lauf = (w, ...a) => spawnSync(process.execPath, [WERKZEUG, ...a], { cwd: w, encoding: 'utf8', timeout: 30000 })
  const w = baue()
  try {
    const gruen = lauf(w)
    assert.equal(gruen.status, 0, gruen.stdout + gruen.stderr)
    assert.equal(gruen.stdout, 'Wissensbaum: Kerne bauer.md 99/400; Blätter 2 (längstes 13/300); Indizes 0; verwiesen 2/2; 0 Funde\n')
    writeFileSync(join(w, '.claude/baum/bauen/drei.md'), '# Drei\n')
    const rotLauf = lauf(w)
    assert.equal(rotLauf.status, 1)
    const rotZeilen = rotLauf.stdout.split('\n')
    assert.equal(rotZeilen[0], 'Blatt ohne Verweis: .claude/baum/bauen/drei.md')
    assert.equal(rotZeilen[1], 'Wissensbaum: Kerne bauer.md 99/400; Blätter 3 (längstes 13/300); Indizes 0; verwiesen 2/3; 1 Funde')
    writeFileSync(join(w, 'tools/wissensbaum/grenzen.json'), '{kaputt')
    const kaputt = lauf(w)
    assert.equal(kaputt.status, 2)
    assert.match(kaputt.stderr, /^wissensbaum-pruefen: /)
    rmSync(join(w, '.claude/agents/bauer.md'))
    writeFileSync(join(w, 'tools/wissensbaum/grenzen.json'), JSON.stringify(GRENZEN))
    assert.equal(lauf(w).status, 2, 'Kern fehlt: Aufruffehler, kein stilles Grün')
    writeFileSync(join(w, '.claude/agents/bauer.md'), KERN)
    rmSync(join(w, '.claude/baum'), { recursive: true })
    assert.equal(lauf(w).status, 2, 'Baum-Ordner fehlt: Aufruffehler, nicht „0 Blätter, grün“')
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}

// Echter Baum: Grenzen als Zahlen aus dem Test; die Datei darf sie nur senken, nie anheben.
function echterBaum() {
  const grenzen = JSON.parse(readFileSync(join(REPO, 'tools/wissensbaum/grenzen.json'), 'utf8'))
  assert.deepEqual(grenzen, { kerne: { '.claude/agents/bauer.md': 6000, '.claude/agents/pruefer.md': 6000, '.claude/agents/analyst.md': 6000, '.claude/rules/00-wurzel.md': 4000 }, blatt: 3000, index: 1500 })
  const e = pruefeBaum(REPO, grenzen)
  assert.deepEqual(e.fehler, [], 'echter Baum grün')
  assert.match(e.zaehler, /; Blätter (\d+) \(.*; verwiesen \1\/\1(; Handgriffe \d+)?$/)
  assert.ok(Number(/Blätter (\d+)/.exec(e.zaehler)[1]) >= 30, 'Wächter liest die Blätter (nicht 0 gelesen)')
  const liste = readFileSync(join(REPO, 'tools/check-logic-liste.txt'), 'utf8').split('\n')
  assert.ok(liste.includes('tools/wissensbaum-pruefen.mjs'), 'Wächter steht in check:logic (tools/check-logic-liste.txt)')
  const prozess = spawnSync(process.execPath, [WERKZEUG], { cwd: REPO, encoding: 'utf8', timeout: 30000 })
  assert.equal(prozess.status, 0, prozess.stdout + prozess.stderr)
  return e.zaehler
}

gruenFaelle()
groessenFaelle()
linkFaelle()
erreichbarkeitFaelle()
handgriffFaelle()
prozessFaelle()
console.log(`wissensbaum-pruefen ok: ${echterBaum()}`)
