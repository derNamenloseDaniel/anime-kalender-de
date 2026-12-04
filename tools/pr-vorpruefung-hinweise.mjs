/**
 * Lokale Hinweise der Vorprüfung (14.11.2026), die die Kette sonst erst rot meldet: neue Mutanten ohne `tests`
 * (Ratsche tools/mutationsanker-ohne-tests.test.mjs) und umgeschriebene Patch-Notes-Texte bei altem Stempel
 * (pipeline/check-patchnotes-stempel-regel.ts, dort gilt der jüngste umgeschriebene Tag, hier schärfer: heute).
 */
import { listenImDiff, ohneTestsEintrag } from './mutationsanker.mjs'

const STEMPEL_PFAD = 'data/patchnotes/_ueberarbeitet-bis.txt'
const EINTRAG = /^data\/patchnotes\/[^/]+\.yaml$/

/** Hinweise zu Mutanten ohne `tests`, die der Diff gegenüber der Basis neu hat; `lies`/`liesBasis` liefern den Listentext oder null. */
export function mutantenOhneTestsHinweise(dateien, lies, liesBasis) {
  return listenImDiff(dateien).flatMap((liste) => {
    const text = lies(liste)
    if (text === null) return []
    const alt = new Set(ohneTestsEintrag(liesBasis(liste) ?? '[]'))
    return ohneTestsEintrag(text)
      .filter((name) => !alt.has(name))
      .map((name) => `${liste}: neuer Mutant „${name}“ ohne Feld tests (die Kette lehnt ihn ab).`)
  })
}

// Hook-Tests unter .claude/hooks heißen `<name>-test.mjs` (18 Dateien, 23.11.2026) und fielen am `.test.`-Muster vorbei.
const NEUER_TEST = /^(?!tools\/testdaten\/)(?:.*\.test\.(mjs|cjs|js|ts|tsx)|\.claude\/hooks\/[^/]+-test\.mjs)$/
// Beleg: „rot“ und „Basis“ in einer Zeile (Lehre 152; die rote Ausgabe selbst steht darunter)
const BASIS_ROT = /Basis[^\n]{0,80}\brot\b|\brot\b[^\n]{0,80}Basis/i

// Mutantenbeleg (Q7c): „Mutant“ und „rot“/„gefangen“ in einer Zeile (Mutationsprobe-Ausgabe bzw. ihre Tabelle im PR-Text)
const MUTANT_BELEG = /Mutant[^\n]{0,80}\b(?:rot|gefangen)\b|\b(?:rot|gefangen)\b[^\n]{0,80}Mutant/i
const IMPORT_REL = /(?:from\s+|import\s*\(\s*|require\(\s*)['"](\.{1,2}\/[^'"]+)['"]/g
const PFAD_TEXT = /['"`]((?:tools|pipeline|shared|worker|web\/src|extension|\.claude)\/[^'"`\s]+\.(?:mjs|cjs|js|ts|tsx))['"`]/g

/** Pfade der Prüflinge eines Tests: relative Importe (aufgelöst) und ausdrücklich genannte Repo-Pfade; ohne die Testdatei selbst. */
export function pruefling(testPfad, quelle) {
  const teile = testPfad.split('/').slice(0, -1)
  const aufgeloest = (spez) => {
    const t = [...teile]
    for (const s of spez.split('/')) {
      if (s === '..') t.pop()
      else if (s !== '.') t.push(s)
    }
    return t.join('/')
  }
  const rel = [...quelle.matchAll(IMPORT_REL)].map((m) => aufgeloest(m[1]))
  const abs = [...quelle.matchAll(PFAD_TEXT)].map((m) => m[1])
  return [...new Set([...rel, ...abs])].filter((p) => p !== testPfad)
}

// Endungen gelten nicht als Unterschied (`x.js` zeigt auf `x.ts`, ein Import ohne Endung auf jede)
const ohneEndung = (p) => p.replace(/\.(?:mjs|cjs|js|ts|tsx)$/, '')
const gleicherPfad = (ziel, datei) => ohneEndung(ziel) === ohneEndung(datei)

/** Prüfling unverändert: der Test nennt mindestens einen Prüfling, und keiner davon steht im Diff (`geaendert`). */
function prueflingUnveraendert(testPfad, quelle, geaendert) {
  if (quelle === null) return false
  const ziele = pruefling(testPfad, quelle)
  return ziele.length > 0 && !ziele.some((z) => geaendert.some((d) => gleicherPfad(z, d)))
}

/**
 * Hinweis, wenn der Diff neue Testdateien (`A`) bringt, der PR-Text aber keinen Beleg „rot an der Basis“ nennt (Lehre 152, 21.11.2026).
 * Ausnahme (Q7c): Ist der Prüfling unverändert (die Funktion war schon richtig, „rot an der Basis“ also unmöglich) und
 * nennt der Text einen Mutantenbeleg, genügt dieser. `liesTest(pfad)` liefert den Quelltext des neuen Tests oder null.
 */
export function neuerTestBasisHinweise(nameStatus, text, liesTest = () => null) {
  const zeilen = nameStatus.split('\n').map((z) => z.split('\t')).filter(([s, p]) => s && p)
  const neu = zeilen.filter(([s, p]) => s === 'A' && NEUER_TEST.test(p)).map(([, p]) => p)
  if (!neu.length || BASIS_ROT.test(text)) return []
  if (MUTANT_BELEG.test(text)) {
    const geaendert = zeilen.map(([, p]) => p).filter((d) => !neu.includes(d))
    if (neu.every((t) => prueflingUnveraendert(t, liesTest(t), geaendert))) return []
  }
  return [`Neuer Test ${neu.join(', ')}: kein Beleg „rot an der Basis“ im PR-Text (Lehre 152); mindestens ein Fall muss gegen die main-Fassung des Prüflings rot sein, die rote Ausgabe gehört in Beschreibung oder Nachtrag. Ist der Prüfling unverändert und schon richtig, genügt ein Mutantenbeleg (Zeile mit „Mutant“ und „rot“).`]
}

/** Hinweis, wenn der Diff bestehende Patch-Notes-Einträge umschreibt (`M`), der Stempel aber nicht auf `heute` steht. */
export function stempelHinweise(nameStatus, stempelText, heute) {
  const umgeschrieben = nameStatus.split('\n').map((z) => z.split('\t')).filter(([s, p]) => s === 'M' && EINTRAG.test(p ?? ''))
  if (!umgeschrieben.length) return []
  const stempel = stempelText?.trim()
  if (stempel === heute) return []
  return [`Patch-Notes-Texte umgeschrieben, ${STEMPEL_PFAD} steht auf ${stempel || 'nichts'} statt ${heute}; die Kette verlangt mindestens den jüngsten umgeschriebenen Tag.`]
}
