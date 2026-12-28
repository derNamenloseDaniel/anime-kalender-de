/** Tests für den Namensteil von tools/mutationsanker-ankern.mjs (N-525): `--ankern` zieht `datei:zeile` im Mutantennamen mit, wenn der Anker von alt nach neu wandert. */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ankereAlle, ankereListeText, ziehNamenMit, ziehNamenNach } from './mutationsanker-ankern.mjs'

// `--umschreiben`: jede Nummer nachziehen. Was die Kommandozeile ohne den Schalter anfasst, steht in mutationsanker-zeilentext.test.mjs.
const verankere = (text, lies, nurDatei = null, bezug = null) => ankereListeText(text, lies, nurDatei, process.cwd(), bezug, true)

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

// a.mjs: Zeile 1 kopf, 2 alpha, 3 beta, 4 gamma, 5 delta, 6 epsilon. Die Anker unten stehen alle 3 Zeilen zu hoch oder zu tief (Ist-Zeile + Differenz).
const A = 'kopf\nalpha\nbeta\ngamma\ndelta\nepsilon\n'
const rahmen = (text) => `[\n ${text}\n]\n`
const lies = (p) => ({ 'a.mjs': A, 'b.mjs': A, 'daten-detektiv/regeln-a.ts': A, 'daten-detektiv/regeln-b.ts': A, 'daten-detektiv/regeln-a.test.mjs': A })[p.replace(/^\.\//, '').replace(/^tools\//, '')] ?? null
const flach = (name, datei, suche, zeile) => `{"name": ${JSON.stringify(name)}, "datei": "${datei}", "suche": "${suche}", "ersetze": "X", "zeile": ${zeile}}`
const mutant = (name, anker) => `{"name": ${JSON.stringify(name)}, "aenderungen": [${anker.map(([d, s, z]) => `{"datei": "${d}", "suche": "${s}", "ersetze": "Y", "zeile": ${z}}`).join(', ')}]}`
const lauf = (text, nurDatei = null) => {
  const roh = rahmen(text)
  const z = verankere(roh, lies, nurDatei)
  return { ...z, ...ziehNamenNach(roh, z.text) }
}


// ziehNamenMit: reine Funktion auf dem Rohtext des Namens.
const v = (datei, alt, neu) => [{ datei, alt, neu }]
pruefe('ziehNamenMit: Name mit a.mjs:5 und Anker a.mjs 5 -> 2 wird a.mjs:2', ziehNamenMit('"a.mjs:5 Bedingung"', v('tools/a.mjs', 5, 2)) === '"a.mjs:2 Bedingung"')
pruefe('ziehNamenMit: Bereich a.mjs:4-6 enthält alt 5, beide Zahlen um +3 (neu 8)', ziehNamenMit('"a.mjs:4-6 Schleife"', v('a.mjs', 5, 8)) === '"a.mjs:7-9 Schleife"')
pruefe('ziehNamenMit: Bereich mit Gedankenstrich (–) wird mit gleichem Strich geschrieben', ziehNamenMit('"a.mjs:4–6 x"', v('a.mjs', 4, 5)) === '"a.mjs:5–7 x"')
pruefe('ziehNamenMit: Name ohne Muster bleibt', ziehNamenMit('"Bedingung weg"', v('a.mjs', 5, 2)) === '"Bedingung weg"')
pruefe('ziehNamenMit: andere Datei im Namen (b.mjs:5) bleibt', ziehNamenMit('"b.mjs:5 x"', v('a.mjs', 5, 2)) === '"b.mjs:5 x"')
pruefe('ziehNamenMit: Zahl ungleich alt (a.mjs:6, alt 5) und Bereich ohne alt (a.mjs:6-8) bleiben', ziehNamenMit('"a.mjs:6 x"', v('a.mjs', 5, 2)) === '"a.mjs:6 x"' && ziehNamenMit('"a.mjs:6-8 x"', v('a.mjs', 5, 2)) === '"a.mjs:6-8 x"')
pruefe('ziehNamenMit: zwei Nennungen, nur die zum Anker passende wandert (a.mjs:5 und b.mjs:5 -> a.mjs:9)', ziehNamenMit('"a.mjs:5 statt b.mjs:5"', v('a.mjs', 5, 9)) === '"a.mjs:9 statt b.mjs:5"')
pruefe('ziehNamenMit: Ergebnis unter Zeile 1 wird nie geschrieben', ziehNamenMit('"a.mjs:2 x"', v('a.mjs', 2, -3)) === '"a.mjs:2 x"')
pruefe('ziehNamenMit: Dateiname mit Punkten und Bindestrich (mutationsanker-ankern.test.mjs:12)', ziehNamenMit('"mutationsanker-ankern.test.mjs:12 x"', v('tools/mutationsanker-ankern.test.mjs', 12, 20)) === '"mutationsanker-ankern.test.mjs:20 x"')

// Namen „Regel:Zeile“ (N-574): wandert ein Anker in tools/daten-detektiv/regeln-*.ts, zieht die Zahl nach; Anker anderer Dateien zählen dafür nicht.
const RA = 'tools/daten-detektiv/regeln-a.ts'
pruefe('ziehNamenMit Regel: DD-15:88 mit Anker regeln-a.ts 88 -> 56 wird DD-15:56', ziehNamenMit('"DD-15:88 Grenze"', v(RA, 88, 56)) === '"DD-15:56 Grenze"')
pruefe('ziehNamenMit Regel: Bereich DD-25:10-12 mit alt 11 (neu 21) wird DD-25:20-22', ziehNamenMit('"DD-25:10-12 Block"', v(RA, 11, 21)) === '"DD-25:20-22 Block"')
pruefe('ziehNamenMit Regel: Anker in anderer Datei (a.mjs, wache-a.ts) lässt DD-15:88 stehen', ziehNamenMit('"DD-15:88 x"', v('tools/a.mjs', 88, 56)) === '"DD-15:88 x"' && ziehNamenMit('"DD-15:88 x"', v('tools/daten-detektiv/wache-a.ts', 88, 56)) === '"DD-15:88 x"')
pruefe('ziehNamenMit Regel: Zahl ungleich alt und Ergebnis unter Zeile 1 bleiben', ziehNamenMit('"DD-15:87 x"', v(RA, 88, 56)) === '"DD-15:87 x"' && ziehNamenMit('"DD-15:2 x"', v(RA, 2, -3)) === '"DD-15:2 x"')
pruefe('ziehNamenMit Regel und Datei zugleich: beide Nennungen folgen ihrem Anker', ziehNamenMit('"DD-15:88 und a.mjs:5"', [{ datei: RA, alt: 88, neu: 56 }, { datei: 'tools/a.mjs', alt: 5, neu: 2 }]) === '"DD-15:56 und a.mjs:2"')
pruefe('ziehNamenMit Regel: Bereich mit Gedankenstrich DD-25:10–12 bleibt mit Gedankenstrich (alt 10, neu 20)', ziehNamenMit('"DD-25:10–12 Block"', v(RA, 10, 20)) === '"DD-25:20–22 Block"')
const r1 = lauf(mutant('DD-15:9 beta weg', [[RA, 'beta', 9]]))
pruefe('ziehNamenNach Regel (aenderungen): zeile und Name DD-15:9 -> 3', r1.text === rahmen(mutant('DD-15:3 beta weg', [[RA, 'beta', 3]])) && r1.namenMit === 1)
const r2 = lauf(flach('DD-08:9 delta', 'tools/daten-detektiv/regeln-b.ts', 'delta', 9))
pruefe('ziehNamenNach Regel (flach): zeile und Name DD-08:9 -> 5', r2.text === rahmen(flach('DD-08:5 delta', 'tools/daten-detektiv/regeln-b.ts', 'delta', 5)) && r2.namenMit === 1)
const r3 = lauf(mutant('DD-15:9 beta in Testdatei', [['tools/daten-detektiv/regeln-a.test.mjs', 'beta', 9]]))
pruefe('ziehNamenNach Regel: Anker in anderer Datei (keine Regel-Datei): Name bleibt, namenOhne 1', r3.text === rahmen(mutant('DD-15:9 beta in Testdatei', [['tools/daten-detektiv/regeln-a.test.mjs', 'beta', 3]])) && r3.namenMit === 0 && r3.namenOhne === 1)

pruefe('ziehNamenNach: Texte mit verschiedener Objektzahl bleiben unverändert (kein Wurf)', ziehNamenNach('[{"datei": "a.mjs", "zeile": 1, "name": "a.mjs:1"}]', '[]').text === '[]' && ziehNamenNach('[]', '[{"name": "a.mjs:1", "datei": "a.mjs", "zeile": 2}]').namenMit === 0)

// Flaches Format: Anker im Mutanten, Name im selben Objekt.
const f1 = lauf(flach('a.mjs:9 beta-Bedingung', 'tools/a.mjs', 'beta', 9))
pruefe('flach, Name passt (a.mjs:9, zeile 9, Ist 3): zeile 3 UND Name a.mjs:3, ein Name mitgezogen', f1.text === rahmen(flach('a.mjs:3 beta-Bedingung', 'tools/a.mjs', 'beta', 3)) && f1.namenMit === 1 && f1.namenOhne === 0 && f1.geaendert === 1)
const f2 = lauf(flach('beta-Bedingung ohne Zahl', 'tools/a.mjs', 'beta', 9))
pruefe('flach, Name ohne Muster: nur zeile ändert sich, Name byte-gleich, namenOhne 1', f2.text === rahmen(flach('beta-Bedingung ohne Zahl', 'tools/a.mjs', 'beta', 3)) && f2.namenMit === 0 && f2.namenOhne === 1)
const f3 = lauf(flach('b.mjs:9 andere Datei', 'tools/a.mjs', 'beta', 9))
pruefe('flach, Name nennt andere Datei: Name bleibt, zeile wandert', f3.text === rahmen(flach('b.mjs:9 andere Datei', 'tools/a.mjs', 'beta', 3)) && f3.namenMit === 0 && f3.namenOhne === 1)
const f4 = lauf(flach('a.mjs:7 falsche Zahl', 'tools/a.mjs', 'beta', 9))
pruefe('flach, Name mit Zahl ungleich alt (7, zeile 9): Name bleibt, zeile wandert', f4.text === rahmen(flach('a.mjs:7 falsche Zahl', 'tools/a.mjs', 'beta', 3)) && f4.namenMit === 0 && f4.namenOhne === 1)
const f5 = lauf(flach('a.mjs:6-10 Bereich', 'tools/a.mjs', 'beta', 9))
pruefe('flach, Bereich a.mjs:6-10 enthält alt 9 (Differenz -6): a.mjs:0-4 wäre ungültig -> Name bleibt', f5.text === rahmen(flach('a.mjs:6-10 Bereich', 'tools/a.mjs', 'beta', 3)) && f5.namenMit === 0)
const f6 = lauf(flach('a.mjs:8-12 Bereich', 'tools/a.mjs', 'beta', 9))
pruefe('flach, Bereich a.mjs:8-12 enthält alt 9 (Differenz -6): beide Zahlen um -6 -> a.mjs:2-6', f6.text === rahmen(flach('a.mjs:2-6 Bereich', 'tools/a.mjs', 'beta', 3)) && f6.namenMit === 1)
const f7 = lauf(flach('a.mjs:3 steht schon', 'tools/a.mjs', 'beta', 3))
pruefe('flach, Anker steht schon richtig: nichts wird angefasst (Text gleich, 0/0)', f7.text === rahmen(flach('a.mjs:3 steht schon', 'tools/a.mjs', 'beta', 3)) && f7.namenMit === 0 && f7.namenOhne === 0 && f7.geaendert === 0)
const f8 = lauf(flach('a.mjs:9 mit Umlaut ä und \\ Anführung', 'tools/a.mjs', 'beta', 9).replace('\\u00e4', 'ä'))
pruefe('flach, Name mit Umlaut und maskierten Zeichen: Rest des Namens byte-gleich', f8.text.includes('"name": "a.mjs:3 mit Umlaut ä und \\\\ Anführung"') && f8.namenMit === 1)

// Format mit aenderungen: Name im äußeren Objekt, Anker innen.
const m1 = lauf(mutant('a.mjs:9 beta weg', [['tools/a.mjs', 'beta', 9]]))
pruefe('aenderungen, Name passt: zeile und Name ziehen mit', m1.text === rahmen(mutant('a.mjs:3 beta weg', [['tools/a.mjs', 'beta', 3]])) && m1.namenMit === 1)
const m2 = lauf(mutant('a.mjs:9 beta und b.mjs:8 delta', [['tools/a.mjs', 'beta', 9], ['tools/b.mjs', 'delta', 8]]))
pruefe('aenderungen, zwei Dateien: jede Nennung folgt dem Anker ihrer Datei (a.mjs:9 -> 3, b.mjs:8 -> 5), ein Name', m2.text === rahmen(mutant('a.mjs:3 beta und b.mjs:5 delta', [['tools/a.mjs', 'beta', 3], ['tools/b.mjs', 'delta', 5]])) && m2.namenMit === 1 && m2.geaendert === 2)
const m3 = lauf(mutant('a.mjs:9 zwei Anker derselben Zeile', [['tools/a.mjs', 'beta', 9], ['tools/a.mjs', 'beta', 9]]))
pruefe('aenderungen, zwei Anker mit gleicher alter Zeile: Name wandert einmal (nicht doppelt)', m3.text === rahmen(mutant('a.mjs:3 zwei Anker derselben Zeile', [['tools/a.mjs', 'beta', 3], ['tools/a.mjs', 'beta', 3]])) && m3.namenMit === 1)
const m4 = lauf(mutant('keine Zahl', [['tools/a.mjs', 'beta', 9]]))
pruefe('aenderungen, Name ohne Muster: nur zeile, namenOhne 1', m4.text === rahmen(mutant('keine Zahl', [['tools/a.mjs', 'beta', 3]])) && m4.namenOhne === 1)
const m5 = lauf(`${mutant('a.mjs:9 beta', [['tools/a.mjs', 'beta', 9]])},\n ${mutant('a.mjs:9 anderer Mutant', [['tools/a.mjs', 'delta', 9]])}`)
pruefe('zwei Mutanten hintereinander: jeder Name folgt seinem Anker (beta 3, delta 5)', m5.text === rahmen(`${mutant('a.mjs:3 beta', [['tools/a.mjs', 'beta', 3]])},\n ${mutant('a.mjs:5 anderer Mutant', [['tools/a.mjs', 'delta', 5]])}`) && m5.namenMit === 2)
const m6 = lauf(mutant('a.mjs:9 beta', [['tools/a.mjs', 'beta', 9]]), 'b.mjs')
pruefe('mit <datei> b.mjs: Anker in a.mjs bleiben samt Name', m6.text === rahmen(mutant('a.mjs:9 beta', [['tools/a.mjs', 'beta', 9]])) && m6.namenMit === 0)
const m7 = lauf('{"name": "a.mjs:9 ohne zeile", "aenderungen": [{"datei": "tools/a.mjs", "suche": "beta", "ersetze": "Y"}]}')
pruefe('Anker ohne zeile: kein Name wird gezogen', m7.namenMit === 0 && m7.geaendert === 0)

// ankereAlle summiert über Listen.
const geschrieben = {}
const alle = ankereAlle(['l1.json', 'l2.json'], (p) => ({ 'l1.json': rahmen(flach('a.mjs:9 x', 'tools/a.mjs', 'beta', 9)), 'l2.json': rahmen(flach('ohne', 'tools/a.mjs', 'delta', 1)) })[p] ?? lies(p), (n, t) => { geschrieben[n] = t }, new Set(), null, null, true)
pruefe('ankereAlle: Summe namenMit 1, namenOhne 1 über zwei Listen', alle.namenMit === 1 && alle.namenOhne === 1 && alle.geaendert === 2 && geschrieben['l1.json'].includes('a.mjs:3 x'))

// Prozess: Wegwerf-Ordner, Ausgabe nennt die Namenszahlen, Exit 0.
const skript = fileURLToPath(new URL('./mutationsanker.mjs', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'mutankern-namen-'))
try {
  mkdirSync(join(wurzel, 'tools', 'mutationen'), { recursive: true })
  writeFileSync(join(wurzel, 'tools', 'a.mjs'), A)
  const datei = join(wurzel, 'tools', 'mutationen', 'x.json')
  writeFileSync(datei, rahmen(flach('a.mjs:9 beta', 'tools/a.mjs', 'beta', 9)))
  const p = spawnSync(process.execPath, [skript, '--ankern', '--umschreiben'], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
  pruefe('Prozess --ankern: Exit 0, Name und zeile auf 3, Ausgabe „1 Namen mit datei:zeile mitgezogen, 0 Mutanten“', p.status === 0 && readFileSync(datei, 'utf8') === rahmen(flach('a.mjs:3 beta', 'tools/a.mjs', 'beta', 3)) && /1 Namen mit datei:zeile mitgezogen, 0 Mutanten mit verschobenem Anker/.test(p.stdout))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`✗ mutationsanker-ankern-namen: ${fehler.length} Fälle rot`)
  process.exit(1)
}
console.log('✓ mutationsanker-ankern-namen: alle Fälle grün')
