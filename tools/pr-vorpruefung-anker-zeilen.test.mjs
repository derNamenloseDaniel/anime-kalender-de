/**
 * Tests: tools/pr-vorpruefung-anker-zeilen.mjs (Vorprüfung rechnet „verrutschte Anker nur sinkend“ nur bei berührter angekerter Datei nach).
 * Die Verdrahtung in main von pr-vorpruefung.mjs samt echtem git prüft pr-vorpruefung-lauf.test.mjs.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { angekerteDateien, zeilenAnkerMeldung, zeilenAnkerNoetig, zeilenAnkerRot } from './pr-vorpruefung-anker-zeilen.mjs'
import { VERRUTSCHT_PFAD } from './mutationsanker-zeilen.mjs'

const anker = (datei, suche, zeile) => ({ name: `m-${suche}`, datei, suche, ersetze: 'X', zeile })
const text = (l) => JSON.stringify(l)

// angekerteDateien: Dateien aus beiden Listenformen; Paar-Listen und kaputtes JSON zählen nichts und werfen nicht.
const angekert = angekerteDateien({
  'a.json': text([anker('q.ts', 'drei', 3)]),
  'b.json': text([{ name: 'm', aenderungen: [{ datei: 'r.ts', suche: 'x', ersetze: 'y' }, { datei: 's.ts', suche: 'x', ersetze: 'y' }] }]),
  'paar.json': text([['a', 'b']]),
  'kaputt.json': '{ kaputt',
})
assert.deepEqual([...angekert].sort(), ['q.ts', 'r.ts', 's.ts'], 'beide Listenformen, Paar-Liste und kaputtes JSON ohne Beitrag')

// zeilenAnkerNoetig: angekerte Datei, Liste, Bekannt-Datei = ja; andere und leerer Diff = nein; Gegenfälle knapp daneben.
const JA = ['q.ts', 'tools/mutationen/neu.json', VERRUTSCHT_PFAD]
const NEIN = ['README.md', 'q.tsx', 'tools/mutationen/notiz.md', 'tools/mutationen', 'andere/tools/mutationen/x.json', 'tools/mutationsanker-verrutscht-bekannt.json.bak']
for (const d of JA) assert.equal(zeilenAnkerNoetig(['README.md', d], new Set(['q.ts'])), true, `${d} löst die Prüfung aus`)
for (const d of NEIN) assert.equal(zeilenAnkerNoetig([d], new Set(['q.ts'])), false, `${d} löst die Prüfung nicht aus`)
assert.equal(zeilenAnkerNoetig([], new Set(['q.ts'])), false, 'leerer Diff')

// zeilenAnkerRot im Wegwerf-Ordner mit Attrappe für den Bestand (Zählung und Basiswahl prüft mutationsanker-zeilen.test.mjs).
const wurzel = mkdtempSync(join(tmpdir(), 'anker-zeilen-'))
try {
  const schreibe = (pfad, inhalt) => {
    mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
    writeFileSync(join(wurzel, pfad), inhalt)
  }
  const leer = mkdtempSync(join(tmpdir(), 'anker-zeilen-leer-'))
  try {
    assert.deepEqual(zeilenAnkerRot(['q.ts'], { wurzel: leer, basisRef: 'origin/main', bestand: () => assert.fail('ohne Listenordner nicht gefahren') }), [], 'Repo ohne tools/mutationen: nichts zu prüfen')
  } finally {
    rmSync(leer, { recursive: true, force: true })
  }
  schreibe('q.ts', 'neu\neins\nzwei\ndrei\n') // eine Zeile eingefügt: „drei“ steht auf 4, die Liste sagt 3
  schreibe('tools/mutationen/l.json', text([anker('q.ts', 'drei', 3)]))
  let aufrufe = []
  const bestand = (rot) => (w, env, optionen) => (aufrufe.push({ w, env, optionen }), { rot })
  const rotZeile = 'l.json: 1 verrutschte Anker, erlaubt 0'

  assert.deepEqual(zeilenAnkerRot(['README.md'], { wurzel, basisRef: 'origin/main', bestand: bestand([rotZeile]) }), [], 'unberührt: kein Befund')
  assert.equal(aufrufe.length, 0, 'unberührt: Bestand nicht gefahren')

  const rot = zeilenAnkerRot(['q.ts'], { wurzel, basisRef: 'origin/zug', bestand: bestand([rotZeile]) })
  assert.equal(rot.length, 1, 'berührte angekerte Datei, Bestand rot: ein Befund')
  assert.equal(aufrufe.length, 1, 'Bestand genau einmal gefahren')
  assert.equal(aufrufe[0].w, wurzel, 'im Repo-Ordner')
  assert.deepEqual(aufrufe[0].optionen, { argument: 'origin/zug' }, 'Basis ist das Ref der Vorprüfung (Sammelzug: origin/zug)')
  assert.deepEqual(aufrufe[0].env, {}, 'nie der Merge-Commit des Ereignisses, nur die Basis')
  assert.match(rot[0], /Basis origin\/zug/, 'Befund nennt die Basis')
  assert.match(rot[0], /l\.json: 1 verrutschte Anker, erlaubt 0/, 'Befund nennt die rote Zeile der Ratsche')
  assert.match(rot[0], /l\.json: „m-drei“: q\.ts: zeile 3, Anker steht auf 4/, 'Befund nennt Liste, Mutant, Datei, Soll und Ist')
  assert.match(rot[0], /node tools\/mutationsanker\.mjs --schieben q\.ts <ab> <n>/, 'Rezept nennt die angekerte Datei')

  aufrufe = []
  assert.deepEqual(zeilenAnkerRot(['q.ts'], { wurzel, basisRef: 'origin/main', bestand: bestand([]) }), [], 'Bestand grün: kein Befund')
  assert.equal(aufrufe.length, 1, 'bei grünem Bestand wurde gefahren')
  assert.equal(zeilenAnkerRot(['tools/mutationen/l.json'], { wurzel, basisRef: 'origin/main', bestand: bestand([rotZeile]) }).length, 1, 'berührte Liste löst ebenfalls aus')

  const wirft = zeilenAnkerRot(['q.ts'], { wurzel, basisRef: 'origin/main', bestand: () => { throw new Error('kaputt') } })
  assert.match(wirft[0], /nicht lesbar \(kaputt\)/, 'Fehler beim Lesen ist ein Befund, nie still grün')

  // Meldung: mehr als 20 Fundstellen werden gekürzt, ohne Fundstelle bleibt das allgemeine Rezept.
  const viele = text(Array.from({ length: 25 }, (_, i) => anker('q.ts', 'drei', 3)))
  schreibe('tools/mutationen/viele.json', viele)
  const lang = zeilenAnkerMeldung(['viele.json: 25 verrutschte Anker, erlaubt 0'], (p) => (p === 'tools/mutationen/viele.json' ? viele : 'neu\neins\nzwei\ndrei\n'), 'origin/main')
  assert.match(lang, /… und 5 weitere/, 'Fundstellen über 20 werden gekürzt')
  assert.equal(lang.split('\n').filter((z) => z.includes('„m-drei“')).length, 20, 'genau 20 Fundstellen stehen in der Meldung')
  assert.match(zeilenAnkerMeldung(['x.json: Datei hebt auf 2, main erlaubt 0'], () => null, 'origin/main'), /--schieben <pfad> <ab> <n>/, 'ohne Fundstelle das allgemeine Rezept')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('pr-vorpruefung-anker-zeilen.test: ok (Auslöser, Basis ans Bestandswerkzeug, Meldung mit Rezept, Fehler laut)')
