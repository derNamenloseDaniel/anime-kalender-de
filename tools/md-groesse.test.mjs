// Test: node tools/md-groesse.test.mjs
// Größenprüfung für Markdown (16.12.2026): Fixture-Repo mit kleinen und großen .md in Anweisungs- und sonstigen Ordnern.
// Fälle: Auflistung nur über 5 KB und nur in .claude/, docs/, Wurzel; Anweisungsklasse; Prüfung rot bei neuer Datei über 5 KB,
// bei Wachstum, bei Eintrag ohne Grund, bei veraltetem Eintrag; grün bei Bestand; sonstige Ordner (Berichte, Archiv) nie rot;
// nachziehen senkt und löscht, nimmt nie neu auf. Mutationsprobe: ohne Größenvergleich muss „neu über 5 KB“ unerkannt bleiben → Test rot.
// Prüft bewusst nicht den echten Repo-Stand: der Werkzeuglauf `--pruefen` ist (noch) nicht in der Kette.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = path.dirname(fileURLToPath(import.meta.url))
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'md-groesse-'))
const datei = (rel, bytes) => {
  const p = path.join(tmp, rel)
  fs.mkdirSync(path.dirname(p), { recursive: true })
  fs.writeFileSync(p, 'x'.repeat(bytes))
}
datei('.claude/skills/a/SKILL.md', 9000)
datei('.claude/skills/a/klein.md', 4000)
datei('.claude/baum/k/blatt.md', 5120) // genau an der Grenze: kein Fund
datei('.claude/baum/k/blatt2.md', 5121)
datei('docs/wissen/gross.md', 7000)
datei('docs/archiv/alt.md', 20000) // sonstige
datei('docs/bericht.md', 20000) // sonstige
datei('README.md', 6000) // Wurzel = Anweisung
datei('daniel-zum-abarbeiten/liste.md', 99999) // außerhalb der Suchorte
datei('node_modules/x/README.md', 99999)
datei('tools/unter/ordner.md', 99999) // nur .claude/, docs/, Wurzel

const GRUND = 'Test'
const eintrag = (bytes) => ({ bytes, grund: GRUND })

async function faelle(modul) {
  const { alleMd, istAnweisung, pruefe, hinweise, nachziehen, GRENZE } = modul
  assert.equal(GRENZE, 5120)
  const alle = alleMd(tmp)
  const gross = alle.filter((f) => f.bytes > GRENZE).map((f) => f.pfad).sort()
  assert.deepEqual(gross, ['.claude/baum/k/blatt2.md', '.claude/skills/a/SKILL.md', 'README.md', 'docs/archiv/alt.md', 'docs/bericht.md', 'docs/wissen/gross.md'], 'nur über 5 KB, nur in .claude/, docs/, Wurzel')
  assert.equal(istAnweisung('.claude/skills/a/SKILL.md'), true)
  assert.equal(istAnweisung('docs/wissen/gross.md'), true)
  assert.equal(istAnweisung('README.md'), true)
  assert.equal(istAnweisung('docs/archiv/alt.md'), false)
  assert.equal(istAnweisung('docs/bericht.md'), false)

  const bestand = {
    '.claude/baum/k/blatt2.md': eintrag(5121),
    '.claude/skills/a/SKILL.md': eintrag(9000),
    'README.md': eintrag(6000),
    'docs/wissen/gross.md': eintrag(7000),
  }
  const g = alle
  assert.deepEqual(pruefe(g, bestand), [], 'Bestand nicht gewachsen: grün (sonstige Ordner nie rot)')

  const ohneEintrag = { ...bestand }
  delete ohneEintrag['README.md']
  const neu = pruefe(g, ohneEintrag)
  assert.equal(neu.length, 1, 'neue Datei über 5 KB: ein Fund')
  assert.match(neu[0], /^README\.md: 6000 Bytes, neu über 5120/)

  assert.match(pruefe(g, { ...bestand, 'README.md': eintrag(5500) }).join('\n'), /README\.md: gewachsen von 5500 auf 6000/)
  assert.deepEqual(pruefe(g, { ...bestand, 'README.md': eintrag(7000) }), [], 'Eintrag über der Größe: kein Rot')
  assert.match(hinweise(g, { ...bestand, 'README.md': eintrag(7000) }).join('\n'), /README\.md: nur noch 6000 Bytes, Eintrag steht auf 7000/)
  assert.match(pruefe(g, { ...bestand, 'README.md': { bytes: 6000 } }).join('\n'), /README\.md: Bestandseintrag ohne Grund/)
  assert.deepEqual(pruefe(g, { ...bestand, 'weg.md': eintrag(9000) }), [], 'fehlende Datei: kein Rot')
  assert.match(hinweise(g, { ...bestand, 'weg.md': eintrag(9000) }).join('\n'), /weg\.md: .*Eintrag löschen/, 'fehlende Datei: Hinweis')
  assert.deepEqual(pruefe(g, { ...bestand, '.claude/skills/a/klein.md': eintrag(9000) }), [], 'Datei unter 5 KB: kein Rot')
  assert.match(hinweise(g, { ...bestand, '.claude/skills/a/klein.md': eintrag(9000) }).join('\n'), /klein\.md: nur noch 4000 Bytes/, 'Datei unter 5 KB: Hinweis')
  assert.deepEqual(hinweise(g, bestand), [], 'Bestand passt: keine Hinweise')
  assert.match(pruefe(g, { ...bestand, 'docs/bericht.md': eintrag(20000) }).join('\n'), /docs\/bericht\.md: gehört nicht zu den Anweisungs/)

  const nach = nachziehen(g, { ...bestand, 'README.md': eintrag(9999), 'weg.md': eintrag(1), '.claude/skills/a/klein.md': eintrag(9000), 'neu.md': eintrag(1) })
  assert.deepEqual(Object.keys(nach).sort(), Object.keys(bestand).sort(), 'erledigte Einträge weg')
  assert.equal(nach['README.md'].bytes, 6000, 'Größe gesenkt')
  assert.equal(nach['README.md'].grund, GRUND)
  const wachsen = nachziehen(g, { ...bestand, 'README.md': eintrag(5200) })
  assert.equal(wachsen['README.md'].bytes, 5200, 'nachziehen erhöht nie')
}

const echt = await import('./md-groesse.mjs')
await faelle(echt)

// Mutationsprobe: Größenvergleich entfernt (jede Datei gilt als klein) → „neu über 5 KB“ bleibt unerkannt → faelle() rot.
const quelle = fs.readFileSync(path.join(hier, 'md-groesse.mjs'), 'utf8')
const anker = 'if (!istAnweisung(f.pfad) || f.bytes <= grenze) continue'
assert.ok(quelle.includes(anker), 'Mutationsanker fehlt: Test anpassen')
const mutant = path.join(hier, `.md-groesse-mutant-${process.pid}.mjs`)
fs.writeFileSync(mutant, quelle.replace(anker, 'continue'))
try {
  await assert.rejects(async () => faelle(await import(`./${path.basename(mutant)}`)), /ein Fund|Fund/, 'Mutant ohne Schwelle muss rot werden')
} finally {
  fs.rmSync(mutant, { force: true })
  fs.rmSync(tmp, { recursive: true, force: true })
}
console.log('md-groesse.test: alles grün (Auflistung, Klassen, Prüfung rot/grün, Bestand, nachziehen, Mutationsprobe Schwelle entfernt → rot)')
