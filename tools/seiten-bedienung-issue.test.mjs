/** Test für die Funde der Seiten-Bedienung im Sammel-Issue: bündeln, „neu seit dem letzten Lauf“, fehlender und unvollständiger Lauf. Kein Netz. */
import assert from 'node:assert/strict'
import { JE_ISSUE, abschnitt, alterStand, buendle } from './seiten-bedienung/issue.mjs'
import { issueAbgleichen, ISSUE_TITEL } from './seiten-detektiv-melden.mjs'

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

const viele = abschnitt(lauf(...Array.from({ length: JE_ISSUE + 3 }, (_, i) => tipp('x', `k${i}`))), '')
assert.match(viele.text, /… und 3 weitere Arten/)

/* Im Issue: Funde nur der Bedienung halten es offen. */
const gerufen = []
const gh = (args, eingabe) => (eingabe ? gerufen.push(eingabe) : [{ number: 1, title: ISSUE_TITEL, body: erster.text }])
const ergebnis = { stand: '2026-12-23T00:00:00Z', datensatz: '2026-12-23T00:00:00Z', regeln: [] }
issueAbgleichen(ergebnis, { gh, repo: 'x/y', bedienung: lauf(tipp('A')) })
assert.equal(gerufen[0].state, 'open')
assert.match(gerufen[0].body, /### Seite bedienen\n1 Art/)
issueAbgleichen(ergebnis, { gh, repo: 'x/y', bedienung: lauf() })
assert.equal(gerufen[1].state, 'closed')

console.log('ok seiten-bedienung-issue')
