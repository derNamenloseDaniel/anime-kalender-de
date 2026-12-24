/**
 * Test für `tools/bestand-marken.mjs` (Ratsche gegen Wächter, die den ganzen Bestandsbau sperren, 26.10.2026): die Erkennung von
 * Titelmarken im Syntaxbaum mit festen Quelltexten, und die Liste `tools/bestand-ohne-marke.json` gegen die echten Wächter —
 * ein neuer Wächter ohne Marke und ohne Eintrag ist rot, ein Eintrag, der keinen Grund mehr hat, auch.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { hatMarke, ohneMarke, schwacheGruende } from './bestand-marken.mjs'

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..')

// Erkennung: Aufruf irgendwo in der Datei zählt, auch verschachtelt; nur der Import, eine Zeichenkette, ein Kommentar oder ein
// Methodenaufruf zählen nicht.
assert.equal(hatMarke("import { melde } from './lib/quarantaene.ts'\nmelde(1, 'a', 'b')"), true)
assert.equal(hatMarke("for (const t of liste) { if (t.x) { meldeVerletzte(liste, 'a', 'b', (v) => v.x) } }"), true)
assert.equal(hatMarke("const f = () => { melde(2, 'a', 'b') }"), true)
for (const helfer of ['meldeTitel', 'meldeNeueTreffer', 'markenZeile']) assert.equal(hatMarke(`aus.push(${helfer}(ids, 'a', 'b'))`), true, helfer)
assert.equal(hatMarke("meldeIrgendwas([1], 'a', 'b')"), false, 'nur die bekannten Helfer drucken die Marke')
assert.equal(hatMarke("import { melde } from './lib/quarantaene.ts'\nprocess.exit(1)"), false)
assert.equal(hatMarke("console.log('melde(1)')"), false)
assert.equal(hatMarke('// melde(1)\nprocess.exit(1)'), false)
assert.equal(hatMarke('x.melde(1)'), false)
assert.equal(hatMarke('melde'), false)
assert.equal(hatMarke(''), false)

// Kulisse: nur der Wächter mit möglichem Fehlerausgang und ohne Aufruf von melde steht in der Antwort (Marke, stumme Prüfung und Kommentarzeile nicht).
{
  const wo = mkdtempSync(join(tmpdir(), 'bestand-marken-'))
  try {
    mkdirSync(join(wo, 'tools'), { recursive: true })
    mkdirSync(join(wo, 'pipeline'), { recursive: true })
    const liste = ['# Kopf', 'pipeline/a-marke.ts', 'pipeline/b-ohne.ts', '', 'pipeline/c-stumm.ts', 'pipeline/d-ohne.ts']
    writeFileSync(join(wo, 'tools/check-bestand-liste.txt'), liste.join('\n'))
    writeFileSync(join(wo, 'pipeline/a-marke.ts'), ["melde(1, 'a', 'b')", 'process.exit(1)'].join('\n'))
    writeFileSync(join(wo, 'pipeline/b-ohne.ts'), ["console.error('x')", 'process.exit(1)'].join('\n'))
    writeFileSync(join(wo, 'pipeline/c-stumm.ts'), "console.log('nur Warnung')")
    writeFileSync(join(wo, 'pipeline/d-ohne.ts'), ['// melde(2)', 'process.exitCode = 2'].join('\n'))
    assert.deepEqual(ohneMarke(wo), ['pipeline/b-ohne.ts', 'pipeline/d-ohne.ts'])
  } finally {
    rmSync(wo, { recursive: true, force: true })
  }
}

// Gründe: ein eigener Satz je Eintrag; fehlend, zu kurz, bei zweien gleich oder die alte Vorlage fällt auf.
{
  const satz = (n) => `Prüft die Datei Nummer ${n} auf ihre Größe, keinen Titel.`
  const liste = [
    { datei: 'gut-1', grund: satz(1) },
    { datei: 'fehlt' },
    { datei: 'kurz', grund: 'k'.repeat(39) },
    { datei: 'lang-genug', grund: 'g'.repeat(40) },
    { datei: 'gleich-1', grund: satz(2) },
    { datei: 'gut-2', grund: satz(3) },
    { datei: 'gleich-2', grund: satz(2) },
    { datei: 'vorlage', grund: 'Stand 26.10.2026: keine Titelmarke; sperrt den Bestandsbau ganz. Streichen, sobald der Wächter Titel meldet.' },
  ]
  assert.deepEqual(schwacheGruende(liste), ['fehlt', 'kurz', 'gleich-1', 'gleich-2', 'vorlage'])
}

// Die Liste gegen die echten Wächter, mit festen Zählern als Gegenprobe zur Datei selbst.
const eintraege = JSON.parse(readFileSync(join(WURZEL, 'tools/bestand-ohne-marke.json'), 'utf8'))
const stehen = eintraege.map((e) => e.datei)
const echt = ohneMarke(WURZEL)
assert.deepEqual(
  echt.filter((d) => !stehen.includes(d)),
  [],
  'Wächter in check-bestand-liste.txt ohne Titelmarke und ohne Eintrag in tools/bestand-ohne-marke.json: erst `melde`/`meldeVerletzte`/`meldeTitel` (pipeline/lib/quarantaene.ts), sonst mit Grund eintragen',
)
assert.deepEqual(
  stehen.filter((d) => !echt.includes(d)),
  [],
  'Eintrag in tools/bestand-ohne-marke.json ohne Grund: der Wächter meldet Titel oder kann nicht mehr rot enden, Eintrag streichen',
)
// Obergrenze fest eingetragen: sie darf nur sinken (24.12.2026: 29, davor 54; dann 30 mit der Wiedervorlagen-Prüfung, die bis dahin außerhalb dieser Liste den Bau sperrte). Wer einen Wächter ohne Marke einträgt, hebt sie an und muss das im PR begründen.
assert.ok(stehen.length <= 30, `Liste hat ${stehen.length} Einträge, erlaubt sind höchstens 30`)
assert.equal(new Set(stehen).size, stehen.length, 'Eintrag doppelt')
// Bis 24.12.2026 trugen 49 von 54 Einträgen denselben Satz („keine Titelmarke; sperrt den Bestandsbau ganz“); so fiel nicht auf, dass 24 davon ihre Titel nennen können (PR 7850).
assert.deepEqual(schwacheGruende(eintraege), [], 'jeder Eintrag sagt mit eigenem Satz, warum an diesem Wächter kein Titel hängt')
assert.deepEqual([...stehen].sort(), stehen, 'Liste alphabetisch')

// Die Wächter, die zu Titelmarken oder Warnungen wurden, stehen nicht in der Liste (die letzten zwei: Anlass PR 7850 und 7380).
for (const d of ['pipeline/check-cr-ja-deckung-bestand.ts', 'pipeline/check-tmdb-hauptserie-bestand.ts', 'pipeline/check-handlung-eigen-bestand.ts', 'pipeline/check-cartoon-wege-falten-bestand.ts', 'pipeline/check-angebot-bestand.ts']) {
  assert.ok(!stehen.includes(d), `${d} gehört nicht in die Liste`)
}

console.log(`bestand-marken: ok (${stehen.length} Wächter ohne Titelmarke, Stand 24.12.2026)`)
