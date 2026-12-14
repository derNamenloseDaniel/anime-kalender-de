/**
 * Tests zu tools/pr-leckschutz-privat.mjs (N-376): Kulisse eines privaten Ordners mit je zwei Dateien unter arbeit/ und dirigent/
 * (eine davon verschachtelt) plus einer Datei außerhalb, in einem Temp-Ordner im Klon; nie ein echter privater Ordner.
 * Fälle: Diff mit und ohne Treffer, PR-Text, Grenze 39/40 Zeichen, Trimmen, Zeilennummern, Abbruch ohne privaten Text, fehlender Ordner, großer Diff mit 5000 Zeilen.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { MIN_ZEICHEN, hinzugefuegteZeilen, leckRot, leckschutzRot, privatOrdnerFinden, privateZeilen } from './pr-leckschutz-privat.mjs'

const KLON = resolve(import.meta.dirname, '..')
const wurzel = mkdtempSync(join(KLON, '.leck-test-'))
const lang = (n, zeichen) => `${zeichen}`.repeat(Math.ceil(n / zeichen.length)).slice(0, n)
const A1 = `Geheimer Plan Alpha: ${lang(30, 'a')}`
const A2 = `Geheimer Plan Beta: ${lang(30, 'b')}`
const D1 = `Dirigent-Notiz Gamma: ${lang(30, 'c')}`
const D2 = `Dirigent-Notiz Delta: ${lang(30, 'd')}`
const GRENZE = lang(MIN_ZEICHEN, 'g')
const ZU_KURZ = lang(MIN_ZEICHEN - 1, 'k')
const AUSSEN = `Nur außerhalb von arbeit und dirigent: ${lang(30, 'x')}`

function schreibe(pfad, zeilen) {
  mkdirSync(join(pfad, '..'), { recursive: true })
  writeFileSync(join(pfad), zeilen.join('\n'))
}

try {
  const privat = join(wurzel, 'anime-kalender-privat')
  schreibe(join(privat, 'arbeit/eins.md'), [`  ${A1}  `, ZU_KURZ, 'kurz'])
  schreibe(join(privat, 'arbeit/zwei.md'), [A2, GRENZE])
  schreibe(join(privat, 'dirigent/drei.md'), [`\t${D1}`])
  schreibe(join(privat, 'dirigent/unter/vier.md'), [D2])
  schreibe(join(privat, 'notizen/fuenf.md'), [AUSSEN])
  const menge = privateZeilen(privat)
  assert.equal(menge.size, 5, 'vier Zeilen aus arbeit/ und dirigent/ plus die Zeile mit genau 40 Zeichen')
  assert.ok(menge.has(A1) && menge.has(A2) && menge.has(D1) && menge.has(D2), 'getrimmt, aus beiden Rollen, auch verschachtelt')
  assert.ok(menge.has(GRENZE), `genau ${MIN_ZEICHEN} Zeichen zählt`)
  assert.ok(!menge.has(ZU_KURZ), `${MIN_ZEICHEN - 1} Zeichen zählt nicht`)
  assert.ok(!menge.has(AUSSEN), 'Dateien außerhalb von arbeit/ und dirigent/ zählen nicht')
  assert.equal(GRENZE.length, 40, 'die Grenze ist 40 Zeichen')

  const diff = (datei, start, zeilen) => `diff --git a/${datei} b/${datei}\n--- a/${datei}\n+++ b/${datei}\n@@ -1,0 +${start},${zeilen.length} @@\n${zeilen.map((z) => `+${z}`).join('\n')}\n`
  const sauber = diff('web/src/a.ts', 3, ['const x = 1', ZU_KURZ, AUSSEN]) + diff('docs/b.md', 10, ['ganz harmlos'])
  assert.deepEqual(leckRot({ diff: sauber, text: 'Text ohne Treffer', privat: menge }), [], 'Diff und Text ohne Treffer: grün')

  assert.deepEqual(hinzugefuegteZeilen(diff('docs/b.md', 10, ['x', 'y'])).map((h) => `${h.datei}:${h.zeile}`), ['docs/b.md:10', 'docs/b.md:11'], 'Zeilennummern der neuen Datei')
  const leck = diff('web/src/a.ts', 3, ['const x = 1', `    ${A1}`, 'y']) + diff('docs/b.md', 20, [A2, 'z', D2])
  const rot = leckRot({ diff: leck, text: 'Text', privat: menge })
  assert.equal(rot.length, 1, 'ein Befund')
  assert.match(rot[0], /web\/src\/a\.ts:4, docs\/b\.md:20, docs\/b\.md:22/, 'Datei und Zeilennummer aller Treffer (Rand getrimmt)')
  for (const geheim of [A1, A2, D1, D2, 'Geheimer Plan']) assert.ok(!rot[0].includes(geheim), 'der private Text steht nicht in der Meldung')

  const grenzfall = leckRot({ diff: diff('a.md', 1, [GRENZE, ZU_KURZ]), text: '', privat: menge })
  assert.match(grenzfall[0], /a\.md:1(?!\d)/, '40 Zeichen: Treffer')
  assert.ok(!grenzfall[0].includes('a.md:2'), '39 Zeichen: kein Treffer')

  const imText = leckRot({ diff: sauber, text: `Kopf\n${D1}\nEnde ${A2}`, privat: menge })
  assert.match(imText[0], /PR-Text Zeile 2(?!\d)/, 'PR-Text: ganze Zeile aus dem Privaten')
  assert.ok(!imText[0].includes('Zeile 3'), 'nur ein Teilstück der Zeile im Text ist kein Treffer')
  const eingerueckt = leckRot({ diff: sauber, text: `Kopf\n\n  - ${A1.slice(0, 5)}\n   ${D2}  \t`, privat: menge })
  assert.match(eingerueckt[0], /PR-Text Zeile 4(?!\d)/, 'PR-Text: Leerraum am Rand der Zeile wird getrimmt')
  const entfernt = leckRot({ diff: `--- a/x.md\n+++ b/x.md\n@@ -1,1 +0,0 @@\n-${A1}\n`, text: '', privat: menge })
  assert.deepEqual(entfernt, [], 'gelöschte Zeilen sind kein Leck')
  assert.deepEqual(leckRot({ diff: leck, text: 'Text', privat: null }), [], 'ohne privaten Ordner (null) still durch')
  assert.deepEqual(leckRot({ diff: leck, text: 'Text', privat: new Set() }), [], 'leerer privater Ordner still durch')

  // Ort des Ordners: Umgebung gewinnt, fehlender Ordner = null
  assert.equal(privatOrdnerFinden(wurzel, { PR_PRIVAT_ORDNER: privat }), privat, 'PR_PRIVAT_ORDNER gewinnt')
  assert.equal(privatOrdnerFinden(wurzel, { PR_PRIVAT_ORDNER: join(wurzel, 'gibt-es-nicht') }), null, 'fehlender Ordner: null')
  assert.equal(privatOrdnerFinden(wurzel, { PR_PRIVAT_ORDNER: '' }, () => true), null, 'leere Umgebung: keiner, auch wenn es die festen Orte gäbe')
  assert.equal(privatOrdnerFinden(wurzel, { PR_PRIVAT_ORDNER: join(wurzel, 'x') }, () => false), null, 'Umgebung verweist ins Leere: null, kein Rückgriff auf die festen Orte')
  assert.equal(privatOrdnerFinden(join(wurzel, 'klon'), {}, (p) => p === resolve(wurzel, 'anime-kalender-privat')), resolve(wurzel, 'anime-kalender-privat'), 'neben dem Klon')
  assert.equal(privatOrdnerFinden(join(wurzel, 'klon'), {}, (p) => p === 'C:/code/ai/anime-kalender-privat'), 'C:/code/ai/anime-kalender-privat', 'Ort des Dirigenten')
  assert.equal(privatOrdnerFinden(join(wurzel, 'klon'), {}, () => false), null, 'nirgends: null')

  // Einstieg: Ordner suchen und prüfen
  const env = { PR_PRIVAT_ORDNER: privat }
  assert.equal(leckschutzRot({ diff: leck, text: 'T', wurzel, env }).length, 1, 'Einstieg mit Ordner: Treffer')
  assert.deepEqual(leckschutzRot({ diff: sauber, text: 'T', wurzel, env }), [], 'Einstieg mit Ordner: sauber')
  assert.deepEqual(leckschutzRot({ diff: leck, text: 'T', wurzel, env: { PR_PRIVAT_ORDNER: join(wurzel, 'fehlt') } }), [], 'Einstieg ohne Ordner: still')

  // Großer Diff: 5000 Diff-Zeilen gegen 5000 private Zeilen, Treffer ganz am Ende (Laufzeit: im PR gemessen, hier keine Zeitmessung)
  const viele = Array.from({ length: 5000 }, (_, i) => `private Zeile Nummer ${i} ${lang(30, 'p')}`)
  schreibe(join(privat, 'arbeit/viele.md'), viele)
  const grossDiff = diff('web/src/gross.ts', 1, Array.from({ length: 5000 }, (_, i) => `öffentliche Zeile Nummer ${i} ${lang(30, 'o')}`).concat([viele[4321]]))
  const gross = leckschutzRot({ diff: grossDiff, text: 'T', wurzel, env })
  assert.match(gross[0], /web\/src\/gross\.ts:5001(?!\d)/, 'Treffer am Ende des großen Diffs')
  console.log('pr-leckschutz-privat.test: ok (Mengen, Diff, Text, Grenze, Ordnerort, 5000 Zeilen)')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
