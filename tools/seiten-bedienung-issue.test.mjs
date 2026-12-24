/** Test für die Funde der Seiten-Bedienung im Sammel-Issue: bündeln, „neu seit dem letzten Lauf“, fehlender und unvollständiger Lauf. Kein Netz. */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { ergebnisDatei, sammler } from './seiten-bedienung.mjs'
import { JE_ISSUE, abschnitt, alterStand, buendle } from './seiten-bedienung/issue.mjs'
import { issueAbgleichen, main, ISSUE_TITEL } from './seiten-detektiv-melden.mjs'

const JETZT = new Date('2026-12-23T12:00:00Z')
const tipp = (name, gruppe = 'button.chip') => ({ art: 'Tippziel', text: `button „${name}“ nur 28×28 px`, gruppe, wo: ['Abo 390'] })
const lauf = (...funde) => ({ funde, ausgelassen: 0, offen: [] })

const g = buendle([tipp('A'), tipp('B'), tipp('C', 'a.nav'), { art: 'ohne Wirkung', text: 'button „X“', wo: ['News 390'] }, { art: 'ohne Wirkung', text: 'button „Y“', wo: ['News 390'] }])
assert.deepEqual(g.map((x) => x.anzahl), [2, 1, 2], 'gleiche Klasse bzw. gleicher Wortlaut ohne Namen ist eine Zeile')

const erster = abschnitt(lauf(tipp('A'), tipp('B')), 'Text ohne Marke')
assert.equal(erster.offen, true)
assert.match(erster.text, /Erster Lauf/)
assert.match(erster.text, /button „A“ nur 28×28 px \(2 ×, z\. B\. Abo 390\)/)

/* Anderer Name, gleiche Klasse: nicht neu. Neue Klasse: neu und oben. Fehlende Klasse: verschwunden. */
const zweiter = abschnitt(lauf(tipp('Z'), tipp('N', 'a.neu')), erster.text)
assert.match(zweiter.text, /\+1 −0\./)
assert.match(zweiter.text.split('\n- ')[1], /^\*\*neu\*\* Tippziel: button „N“/)
assert.match(abschnitt(lauf(tipp('N', 'a.neu')), zweiter.text).text, /\+0 −1\./)

const ohne = abschnitt(undefined, zweiter.text)
assert.match(ohne.text, /nicht geprüft/)
assert.deepEqual(alterStand(ohne.text), alterStand(zweiter.text), 'alter Stand bleibt')
assert.equal(ohne.offen, true)

const halb = abschnitt({ ...lauf(), ausgelassen: 3 }, zweiter.text)
assert.match(halb.text, /\+0 −0\. Lauf unvollständig/)
assert.deepEqual(alterStand(halb.text), alterStand(zweiter.text), 'unvollständig: nichts gilt als verschwunden')
assert.equal(abschnitt(lauf(), zweiter.text).offen, false)
assert.match(abschnitt({ ...lauf(), ausgelassen: 2, ausgelassenWas: 'Titelpanel 390 ×2' }, '').text, /\nHeute nicht begonnen: Titelpanel 390 ×2\.\n/)
assert.doesNotMatch(halb.text, /Heute nicht begonnen/)

const viele = abschnitt(lauf(...Array.from({ length: JE_ISSUE + 3 }, (_, i) => tipp('x', `k${i}`))), '')
assert.match(viele.text, /… und 3 weitere Arten/)
assert.equal(viele.text.split("\n").filter((z) => z.startsWith("- Tippziel")).length, JE_ISSUE)

/* Im Issue: Funde nur der Bedienung halten es offen. */
const gerufen = []
const gh = (args, eingabe) => (eingabe ? gerufen.push(eingabe) : [{ number: 1, title: ISSUE_TITEL, body: erster.text }])
const ergebnis = { stand: '2026-12-23T00:00:00Z', datensatz: '2026-12-23T00:00:00Z', regeln: [] }
issueAbgleichen(ergebnis, { gh, repo: 'x/y', bedienung: lauf(tipp('A')) })
assert.equal(gerufen[0].state, 'open')
assert.match(gerufen[0].body, /### Seite bedienen\n1 Art/)
issueAbgleichen(ergebnis, { gh, repo: 'x/y', bedienung: lauf() })
assert.equal(gerufen[1].state, 'closed')

/* Unvollständig und ohne Funde: offen bleibt offen. */
assert.equal(abschnitt({ ...lauf(), ausgelassen: 3 }, zweiter.text).offen, true)
assert.equal(abschnitt({ ...lauf(), offen: ['Abo 390: 2 Elemente'] }, zweiter.text).offen, true)
assert.equal(abschnitt({ ...lauf(), ausgelassen: 3 }, '').offen, false)

/* Die Datei des echten Erzeugers: Sammler → Ergebnisdatei → JSON → Abschnitt. */
const s = sammler()
s.melde('Abo', 390, [{ art: 'Tippziel', text: 'button „A“ nur 28×28 px', gruppe: 'button.chip' }])
s.melde('Abo', 820, [{ art: 'Tippziel', text: 'button „A“ nur 28×28 px', gruppe: 'button.chip' }])
const datei = JSON.parse(JSON.stringify(ergebnisDatei(s, { titel: [], ausgelassen: [], offen: [], sekunden: 1 })))
assert.deepEqual(datei.funde[0].wo, ['Abo 390', 'Abo 820'])
assert.match(abschnitt(datei, '').text, /\(1 ×, z\. B\. Abo 390\)/)
assert.doesNotMatch(abschnitt(datei, '').text, /unvollständig/)

/* `main`: das dritte Argument wird gelesen und steht im Issue. */
const ordner = mkdtempSync(join(tmpdir(), 'ak-bedienung-issue-'))
try {
  writeFileSync(join(ordner, 'e.json'), JSON.stringify(ergebnis))
  writeFileSync(join(ordner, 'b.json'), JSON.stringify(datei))
  const rufe = []
  const attrappe = (args, eingabe) => (eingabe ? rufe.push(eingabe) : [])
  assert.equal(main(['issue', join(ordner, 'e.json'), join(ordner, 'b.json')], JETZT, { gh: attrappe, repo: 'x/y' }), 0)
  assert.match(rufe[0].body, /button „A“ nur 28×28 px/)
  assert.equal(main(['issue', join(ordner, 'e.json'), join(ordner, 'fehlt.json')], JETZT, { gh: attrappe, repo: 'x/y' }), 0)
  assert.equal(rufe.length, 1, 'ohne Datei und ohne Funde entsteht kein Issue')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}

console.log('ok seiten-bedienung-issue')
