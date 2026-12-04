/**
 * Gegenprobe zu tools/design-klassen.mjs: Eine zusätzliche alte Farbklasse macht den Wächter rot, ohne sie bleibt er grün,
 * `--festschreiben` senkt und erhöht nie, und die Ausnahmen für Hex-Werte greifen. Außerdem hängt der Bestandsbau
 * (tools/commit-data.sh) wirklich daran und die Grenzdatei deckt den echten Bestand.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const tools = dirname(fileURLToPath(import.meta.url))
const werkzeug = join(tools, 'design-klassen.mjs')
const ordner = mkdtempSync(join(tmpdir(), 'design-klassen-'))

function lauf(quelle, grenzen, ...optionen) {
  return spawnSync(process.execPath, [werkzeug, '--quelle', quelle, '--grenzen', grenzen, ...optionen], { encoding: 'utf8' })
}

/** Baut einen Quellbaum aus `{ 'a/b.tsx': 'text' }`. */
function baum(name, dateien) {
  const wurzel = join(ordner, name)
  for (const [pfad, text] of Object.entries(dateien)) {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), text)
  }
  return wurzel
}

try {
  const grundlage = { 'Knopf.tsx': '<button className="px-2 text-ak-text">x</button>\n' }
  const quelle = baum('quelle', grundlage)
  const grenzen = join(ordner, 'grenzen.json')

  // Neue Datei: --festschreiben legt die Startwerte an (alles 0).
  assert.equal(lauf(quelle, grenzen, '--festschreiben').status, 0)
  assert.equal(lauf(quelle, grenzen).status, 0, 'ohne alte Klasse grün')

  // Gegenprobe: ein zusätzliches text-slate-500 (auch in einer .ts und .css) macht rot.
  for (const [datei, zusatz] of [
    ['Knopf.tsx', '<b className="text-slate-500">y</b>\n'],
    ['lib/x.ts', "export const k = 'dark:bg-black'\n"],
    ['styles.css', '.a { color: var(--c); } /* ring-sky-400 */\n'],
  ]) {
    const mit = baum('mit', { ...grundlage, [datei]: (grundlage[datei] ?? '') + zusatz })
    const r = lauf(mit, grenzen)
    assert.equal(r.status, 1, `${datei} mit alter Klasse rot`)
    rmSync(mit, { recursive: true })
  }

  // Hex nur in .tsx und nicht in den Ausnahmen; „#12369“ ist keine Farbe.
  const hexAus = baum('hex-aus', {
    ...grundlage,
    'styles.css': ':root { --a: #ff5a36; }\n',
    'components/detail/pillen.tsx': 'const c = "#34d399"\n',
    'components/filter/Flagge.tsx': 'const c = "#fff"\n',
    'components/de-flagge.tsx': 'const c = "#000000"\n',
    'components/Datenschutz.tsx': 'IP-Management #12369, Hamburg\n',
  })
  assert.equal(lauf(hexAus, grenzen).status, 0, 'Ausnahmen und Nicht-Farben zählen nicht')
  const hexMit = baum('hex-mit', { ...grundlage, 'components/Neu.tsx': 'const c = "#0d0f14"\n' })
  assert.equal(lauf(hexMit, grenzen).status, 1, 'neuer Hex in .tsx rot')

  // Hex je Dateiart: jede Art schlägt über ihren eigenen Schlüssel an, nicht über .tsx.
  for (const [datei, schluessel] of [
    ['lib/farbe.ts', 'Hex in .ts'],
    ['patchnotes.css', 'Hex in .css'],
  ]) {
    const r = lauf(baum(`hex-${schluessel.slice(-3)}`, { ...grundlage, [datei]: 'a { color: #10b981 }\n' }), grenzen)
    assert.equal(r.status, 1, `${datei} mit Hex rot`)
    assert.match(r.stderr, new RegExp(`${schluessel}: 1 statt`), `${datei} zählt unter ${schluessel}`)
    assert.doesNotMatch(r.stderr, /Hex in \.tsx/, `${datei} zählt nicht als .tsx`)
  }

  // Bezeichner mit Farbnamen sind keine Klassen: Anbieter-Slug, Schreibweise mit Leerzeichen, Token-Definition, Prosa.
  const bezeichner = baum('bezeichner', {
    ...grundlage,
    'lib/anbieter.tsx': "const m = { 'sky store': 'sky-store', x: 'amber-hotel', y: 'fade-to-sky-high', z: 'my_text-slate-club' }\n",
    'styles.css': ':root { --color-sky-50: #fff; --color-slate-400: #fff; }\n',
  })
  const rb = lauf(bezeichner, grenzen)
  assert.equal(rb.status, 0, `Slug, Leerzeichen-Name und Token-Definition zählen nicht:\n${rb.stderr}`)
  assert.doesNotMatch(lauf(bezeichner, grenzen, '--liste').stdout, /anbieter|styles/, 'auch --liste nennt sie nicht')

  // Echte Klassen zählen, auch hinter Variante und Schrägstrich: je Glied ein eigener Treffer, rot nennt genau diese Zahl.
  for (const [text, muster] of [
    ['<i className="text-sky-400">y</i>', 'sky-'],
    ['<i className="hover:bg-slate-100/50">y</i>', 'slate-'],
    ['<i className="border-t-amber-300">y</i>', 'amber-'],
    ['<i className="ring-sky-300">y</i>', 'ring-sky'],
  ]) {
    const r = lauf(baum('klasse', { ...grundlage, 'Neu.tsx': text }), grenzen)
    assert.equal(r.status, 1, `${text} ist rot`)
    assert.match(r.stderr, new RegExp(`${muster}: 1 statt`), `${text} zählt unter ${muster}`)
  }

  // Hex im Kommentar ist keine Farbe („#842“ = Issue-Nummer): Zeilen-, Block-, JSX- und mehrzeiliger Kommentar zählen nicht, auch nicht in .ts und .css.
  const kommentar = baum('hex-kommentar', {
    ...grundlage,
    'components/A.tsx': '// siehe #842\nconst a = 1 // Fehler #abc\n',
    'components/B.tsx': 'const b = <i>{/* Prime-Zeile (#842). */}x</i>\n/* a\n #123456 */\n',
    'lib/c.ts': '/* Issue #842 */\n// #fff\n',
    'patchnotes.css': '/* Farbe #ff5a36 war falsch */\n.a { color: var(--c); }\n',
    // Apostroph im JSX-Text und maskiertes Anführungszeichen dürfen den Kommentar dahinter nicht verstecken.
    'components/D.tsx': "const d = <i>don't</i>\n// #842\nconst e = <b>it's</b>\n{/* #abc */}\n",
    'components/E.tsx': 'const s = "a\\"b" // #842\nconst t = \'x\\\'y\' // #abc\n',
  })
  const rk = lauf(kommentar, grenzen)
  assert.equal(rk.status, 0, `Hex in Kommentaren zählt nicht:\n${rk.stderr}`)
  assert.doesNotMatch(lauf(kommentar, grenzen, '--liste').stdout, /[A-E]\.tsx|c\.ts|patchnotes/, '--liste nennt Kommentar-Hex nicht')

  // Echter Hex bleibt: neben einem Kommentar, nach einer URL mit „//“ im String, hinter einem Blockkommentar; Zeile stimmt nach mehrzeiligem Kommentar.
  for (const [text, zeile] of [
    ['const a = "#0d0f14" // Farbe\n', 1],
    ['const u = "https://a.de"; const c = "#0d0f14"\n', 1],
    ['/* x */ const c = "#0d0f14"\n', 1],
    ['/* a\nb */\n// c\nconst c = "#0d0f14"\n', 4],
  ]) {
    const r = lauf(baum('hex-code', { ...grundlage, 'components/N.tsx': text }), grenzen)
    assert.equal(r.status, 1, `${JSON.stringify(text)} ist rot`)
    assert.match(r.stderr, /Hex in \.tsx: 1 statt/, `${JSON.stringify(text)} zählt einmal`)
    const l = lauf(baum('hex-code', { ...grundlage, 'components/N.tsx': text }), grenzen, '--liste').stdout
    assert.match(l, new RegExp(`N\\.tsx:${zeile}\\b`), `${JSON.stringify(text)} meldet Zeile ${zeile}`)
  }

  // CSS kennt keine Zeilenkommentare: „//“ in url(…) darf den echten Hex dahinter nicht verstecken.
  const css = baum('hex-css', { ...grundlage, 'patchnotes.css': '.a { background: url(//cdn.de/a.png); color: #ff5a36 }\n' })
  assert.match(lauf(css, grenzen).stderr, /Hex in \.css: 1 statt/, 'Hex hinter // in .css zählt')

  // Unlesbare Grenzdatei: Festschreiben bricht ab und lässt sie unverändert (kein Neuschreiben ohne Sperre); fehlende Datei legt neu an.
  for (const [name, inhalt] of [
    ['kaputt', '{ "vorkommen": { "slate-": 3,\n'],
    ['ohne-feld', '{ "_hinweis": "x" }\n'],
  ]) {
    const datei = join(ordner, `${name}.json`)
    writeFileSync(datei, inhalt)
    const r = lauf(quelle, datei, '--festschreiben')
    assert.equal(r.status, 1, `${name}: Festschreiben bricht ab`)
    assert.match(r.stderr, /unlesbar/, `${name}: Meldung nennt den Grund`)
    assert.equal(readFileSync(datei, 'utf8'), inhalt, `${name}: Datei unverändert`)
    assert.equal(lauf(quelle, datei).status, 1, `${name}: auch die Prüfung ist rot`)
  }

  // --festschreiben übernimmt gesunkene Werte, erhöht nie.
  const alt = baum('alt', { 'A.tsx': '<i className="text-slate-500 dark:text-white">a</i>\n' })
  const altGrenzen = join(ordner, 'alt.json')
  assert.equal(lauf(alt, altGrenzen, '--festschreiben').status, 0)
  assert.equal(JSON.parse(readFileSync(altGrenzen, 'utf8')).vorkommen['slate-'], 1)
  assert.equal(lauf(quelle, altGrenzen).status, 0)
  assert.match(lauf(quelle, altGrenzen).stdout, /Gesunken/, 'Senkung wird gemeldet')
  assert.equal(lauf(quelle, altGrenzen, '--festschreiben').status, 0)
  assert.equal(JSON.parse(readFileSync(altGrenzen, 'utf8')).vorkommen['slate-'], 0, 'gesunkener Wert übernommen')
  const vorher = readFileSync(grenzen, 'utf8')
  assert.equal(lauf(baum('plus', { 'A.tsx': 'text-sky-400\n' }), grenzen, '--festschreiben').status, 1, 'Festschreiben erhöht nie')
  assert.equal(readFileSync(grenzen, 'utf8'), vorher, 'Grenzdatei unverändert')

  // Aufrufer: die echte Grenzdatei deckt den echten Bestand, der Bestandsbau schreibt sie fest.
  const echt = spawnSync(process.execPath, [werkzeug], { encoding: 'utf8' })
  assert.equal(echt.status, 0, `web/src liegt über tools/design-klassen-grenzen.json:\n${echt.stderr}`)
  const bestandsbau = readFileSync(join(tools, 'commit-data.sh'), 'utf8')
  assert.match(bestandsbau, /node tools\/design-klassen\.mjs --festschreiben/, 'commit-data.sh ruft --festschreiben auf')
  assert.match(bestandsbau, /hinzu tools\/design-klassen-grenzen\.json/, 'commit-data.sh stagt die Grenzdatei')
  const liste = readFileSync(join(tools, 'check-logic-liste.txt'), 'utf8')
  assert.match(liste, /^tools\/design-klassen\.mjs$/m, 'der Wächter steht in check:logic')

  console.log('design-klassen.test: ok')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
