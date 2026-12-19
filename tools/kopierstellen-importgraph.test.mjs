/**
 * Kopierstellen in Tests gegen den Importgraph (N-782): Tests, die Werkzeuge einzeln oder in einer Schleife in ein Wegwerf-Repo kopieren
 * (kein `const KOPIEN|DATEIEN|KOPIE_MUSTER`, das prüft tools/kopierlisten-importgraph.test.mjs), müssen auch die relativen Importe der kopierten
 * Dateien transitiv mitkopieren. Fehlt eine, meldet dieser Test `Test:Zeile`, den fehlenden Import und den Importeur, Exit 1.
 * Altfälle stehen in tools/kopierstellen-bekannt.json und dürfen nur sinken: jede neue Lücke ist rot, ein Eintrag ohne Lücke auch (streichen).
 * Aufruf: `node tools/kopierstellen-importgraph.test.mjs`
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { kopierstellen, kopierstellenLuecken, ohneKommentar } from './kopierstellen-erkennen.mjs'

const WURZEL = resolve(import.meta.dirname, '..')

// pr-bestand-vergleich.test.mjs berechnet die Kopierliste selbst aus den Importen von check-logic-alle.mjs (`zuKopieren`, Schleife über `importiert()`).
const GANZ_AUSGENOMMEN = ['tools/pr-bestand-vergleich.test.mjs']

/** Fixture-Werkzeuge: a.mjs importiert b.mjs, b.mjs importiert c.mjs; d.mjs und e.mjs stehen allein. */
const FIXTURE_WERKZEUGE = { 'a.mjs': "import './b.mjs'\n", 'b.mjs': "import './c.mjs'\n", 'c.mjs': 'export {}\n', 'd.mjs': 'export {}\n', 'e.mjs': 'export {}\n' }

/** `[Rolle, Testtext, erwartete Lücken (Dateinamen, Reihenfolge der Suche), Zeile der ersten Kopierstelle]`; Rolle `rot` = Lücke, `gruen` = keine. */
const FAELLE = [
  ['rot', "copyFileSync(join(t, 'a.mjs'), join(k, 'tools', 'a.mjs'))\n", ['b.mjs', 'c.mjs'], 1, 'einzelne copyFileSync-Zeile'],
  ['rot', "x()\nfor (const f of ['a.mjs', 'd.mjs']) copyFileSync(join(t, f), join(k, 'tools', f))\n", ['b.mjs', 'c.mjs'], 2, 'for-of mit Inline-Array'],
  ['rot', "const WERKZEUGE = ['a.mjs',\n  'd.mjs']\nfor (const f of WERKZEUGE) {\n  cpSync(join(t, f), join(k, f))\n}\n", ['b.mjs', 'c.mjs'], 4, 'for-of über benannte Konstante (nicht KOPIEN/DATEIEN)'],
  ['rot', "fs.copyFileSync(new URL('./a.mjs', import.meta.url), p)\ncopyFileSync(join(t, 'b.mjs'), q)\n", ['c.mjs'], 1, 'URL-Form, b.mjs kopiert, c.mjs fehlt (transitiv)'],
  ['gruen', "copyFileSync(join(t, 'a.mjs'), p)\ncopyFileSync(join(t, 'b.mjs'), p)\ncopyFileSync(join(t, 'c.mjs'), p)\n", [], 0, 'vollständig kopiert'],
  ['gruen', "copyFileSync(join(t, 'a.mjs'), p)\nwriteFileSync(join(k, 'tools/b.mjs'), 'export {}')\n", [], 0, 'Attrappe für b.mjs: ihr Import c.mjs wird nicht verlangt'],
  ['gruen', "copyFileSync(join(t, 'd.mjs'), p)\n// copyFileSync(join(t, 'a.mjs'), p)\n", [], 0, 'Zeilenkommentar zählt nicht'],
  ['gruen', "copyFileSync(join(t, 'e.mjs'), p)\n/* copyFileSync(join(t, 'a.mjs'), p) */\n", [], 0, 'Blockkommentar zählt nicht'],
  ['gruen', "const KOPIEN = ['a.mjs']\ncopyFileSync(join(t, 'a.mjs'), p)\n", [], 0, 'Konvention KOPIEN: prüft kopierlisten-importgraph.test, nicht dieser Test'],
  ['gruen', "const x = 'a.mjs'\nspawnSync('node', ['a.mjs'])\n", [], 0, 'Werkzeug nur genannt, nicht kopiert'],
]

function prueffaelle() {
  const ordner = mkdtempSync(join(tmpdir(), 'kopierstellen-'))
  try {
    mkdirSync(join(ordner, 'tools'))
    for (const [name, text] of Object.entries(FIXTURE_WERKZEUGE)) writeFileSync(join(ordner, 'tools', name), text)
    for (const [rolle, text, erwartet, zeile, was] of FAELLE) {
      writeFileSync(join(ordner, 'tools', 'k.test.mjs'), text)
      const treffer = kopierstellenLuecken(ordner).find((e) => e.test === 'tools/k.test.mjs')
      assert.deepEqual(treffer?.fehlt.map((f) => f.datei).sort() ?? [], [...erwartet].sort(), `${rolle}: ${was}`)
      if (rolle === 'rot') assert.equal(treffer.zeile, zeile, `Zeile der Kopierstelle: ${was}`)
    }
    writeFileSync(join(ordner, 'tools', 'k.test.mjs'), "copyFileSync(join(t, 'a.mjs'), p)\n")
    assert.deepEqual(kopierstellenLuecken(ordner, { ausnahmen: { 'tools/k.test.mjs': ['b.mjs', 'c.mjs'] } }), [], 'Ausnahme gilt je Test und überspringt auch Folgeimporte nicht verlangter Dateien')
    assert.deepEqual(kopierstellenLuecken(ordner, { ganzAusgenommen: ['tools/k.test.mjs'] }), [], 'ganz ausgenommener Test')
    const von = kopierstellenLuecken(ordner)[0].fehlt
    assert.deepEqual(von, [{ datei: 'b.mjs', von: 'a.mjs' }, { datei: 'c.mjs', von: 'b.mjs' }], 'jede Lücke nennt den Importeur')
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
  assert.equal(ohneKommentar("a // b\n/* c\nd */\ne").split('\n').length, 4, 'Kommentare ändern die Zeilenzahl nicht')
  assert.equal(kopierstellen("const x = 'a.mjs'\n", new Set(['a.mjs'])), null, 'ohne Kopieraufruf keine Kopierstelle')
}

prueffaelle()
const bekannt = JSON.parse(readFileSync(join(WURZEL, 'tools/kopierstellen-bekannt.json'), 'utf8'))
const luecken = kopierstellenLuecken(WURZEL, { ganzAusgenommen: GANZ_AUSGENOMMEN })
assert.ok(luecken.length >= 5, `Erkennung findet nur ${luecken.length} Tests mit Lücke (Bestand kennt ${Object.keys(bekannt).length}); Kopierform nicht mehr erkannt?`)
const neu = []
for (const { test, zeile, fehlt } of luecken) {
  for (const { datei, von } of fehlt) if (!(bekannt[test] ?? []).includes(datei)) neu.push(`${test}:${zeile}: ${datei} fehlt in der Kopie (importiert von ${von})`)
}
const ist = Object.fromEntries(luecken.map((l) => [l.test, l.fehlt.map((f) => f.datei)]))
const veraltet = []
for (const [test, dateien] of Object.entries(bekannt)) {
  for (const datei of dateien) if (!(ist[test] ?? []).includes(datei)) veraltet.push(`${test}: ${datei}`)
}
assert.deepEqual(neu, [], 'Kopierstelle ohne importiertes Werkzeug: Datei mitkopieren (oder, nur mit Begründung, als Attrappe schreiben)')
assert.deepEqual(veraltet, [], 'tools/kopierstellen-bekannt.json: diese Einträge sind keine Lücke mehr, streichen (die Liste darf nur sinken)')
console.log(`kopierstellen-importgraph.test: ok (${FAELLE.length} Fixtures; ${luecken.length} Tests mit Altlücke, ${Object.values(bekannt).flat().length} Einträge im Bestand)`)
