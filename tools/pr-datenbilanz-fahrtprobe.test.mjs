/**
 * Fahrt-Probe der PR-Datenbilanz (Zug-Halt 20.12.2026): was die PR-Sicht erklärt, muss auch die Fahrt-Sicht erklären (der PR als einzige Fracht, ohne PR-Text).
 * Anlass: Nachtrag-Kommentare „295“ und „294“ bei 295 Titeln: PR-Sicht grün (eine Zeile passt), Fahrt-Sicht Summe 589, rot.
 * Aufruf: node tools/pr-datenbilanz-fahrtprobe.test.mjs
 */
import assert from 'node:assert/strict'
import { erklaere, fahrtProbe } from './pr-datenbilanz-erklaeren.mjs'
import { probeFuerPr, sammleText } from './pr-datenbilanz.mjs'

const rec = (id, art, r = '+') => ({ id, slug: `titel-${id}x`, namen: [], arten: { [art]: { richtung: r } } })
const sprache295 = () => Array.from({ length: 295 }, (_, i) => rec(2000 + i, 'sprache'))
const ZEILE295 = 'Bilanz: 295 Titel ändern Sprache'
const ZEILE294 = 'Bilanz: 294 Titel ändern Sprache'
const kommentar = (body, login = 'autor') => ({ body, user: { login } })
const lauf = (recs, { body = '', kommentare = [], handzeilen = [] }) => {
  const text = sammleText(body, kommentare, 'autor')
  const u = erklaere(recs, { text, handzeilen })
  return { u, probe: fahrtProbe(u.zeilen, { nr: 1, text, beschreibung: body, handzeilen }) }
}

// 1. Das 589-Beispiel: Beschreibung ohne Zeile, zwei Nachtrag-Kommentare → PR grün, Fahrt rot
const a = lauf(sprache295(), { body: 'Nur Text.', kommentare: [kommentar(ZEILE295), kommentar(ZEILE294)] })
assert.equal(a.u.rest, 0, 'PR-Sicht: eine Zeile passt')
assert.equal(a.probe.titel, 295, 'Fahrt-Sicht: 295 Titel offen')
assert.deepEqual(a.probe.luecken.map((l) => [l.art, l.summe, l.gemessen, l.titel]), [['sprache', 589, 295, 295]])
assert.ok(a.probe.zeilen[0].includes('295 Titel würde die Fahrt nicht erklären') && a.probe.zeilen[0].includes('Sammelzeilen zusammen 589, gemessen 295') && a.probe.zeilen[0].includes('Art sprache'), a.probe.zeilen[0])

// 2. Beschreibung mit gültiger Zeile plus alte Kommentare → grün (Beschreibung gilt)
const b = lauf(sprache295(), { body: ZEILE295, kommentare: [kommentar(ZEILE294), kommentar(ZEILE295)] })
assert.equal(b.u.rest, 0)
assert.equal(b.probe.titel, 0, 'Beschreibung gilt vor Kommentaren')
assert.match(b.probe.zeilen[0], /bestanden/)

// 3. Kennung nur im PR-Text, ohne Sammelzeile → grün: die Fahrt liest sie über f.text (legitimer Fall, nicht strenger)
const c = lauf(sprache295().slice(0, 3), { body: 'Geändert: titel-2000x, titel-2001x und titel-2002x.' })
assert.equal(c.u.rest, 0)
assert.equal(c.probe.titel, 0, 'Fahrt nennt dieselben Titel über den PR-Text')
const c2 = lauf(sprache295().slice(0, 3), { body: 'Kennungen: 2000, 2001, 2002' })
assert.equal(c2.u.rest, 0, 'Kennungen aus der Liste: PR-Sicht grün')
assert.equal(c2.probe.titel, 0, 'und die Fahrt-Sicht auch')

// 4. PR ohne Datenänderung → grün
const d = lauf([], { body: 'Nur Code.' })
assert.equal(d.probe.titel, 0)
assert.match(d.probe.zeilen[0], /bestanden/)

// 5. Handzeilen erklären: die Fahrt-Sicht sieht dieselben Handzeilen
const e = lauf(sprache295().slice(0, 2), { body: 'Handpflege.', handzeilen: ['  slug: titel-2000x', '  slug: titel-2001x'] })
assert.equal(e.u.rest, 0)
assert.equal(e.probe.titel, 0)

// 6. Einer im Text genannt, Rest über zwei Nachtrag-Kommentare (294 + 295 = 589 ≠ 295 offen... PR-Sicht: 294 passt zu offen): 294 hängen an der falschen Summe
const f = lauf(sprache295(), { body: 'titel-2000x.', kommentare: [kommentar(ZEILE294), kommentar(ZEILE295)] })
assert.equal(f.u.rest, 0)
assert.equal(f.probe.titel, 294, 'einer ist über den Text erklärt, 294 hängen an der Summe 589')
assert.deepEqual(f.probe.luecken.map((l) => [l.titel, l.gemessen]), [[294, 295]], 'Lücke 294 von 295 gemessenen')

// 7. Kommentar eines Fremden zählt nicht: PR-Sicht schon rot, kein zusätzlicher Probe-Befund
const g = lauf(sprache295(), { body: 'Nur Text.', kommentare: [kommentar(ZEILE295, 'fremd')] })
assert.equal(g.u.rest, 295)
assert.equal(g.probe.titel, 0, 'was die PR-Sicht schon offen lässt, ist kein Probe-Befund')

// probeFuerPr: Fälle, in denen die Probe nicht läuft, tragen eine Zeile (nie still)
const ereignis = { number: 7, body: 'Nur Text.', user: { login: 'autor' }, head: { ref: 'fix/x' } }
const kom = [kommentar(ZEILE295), kommentar(ZEILE294)]
const uPr = erklaere(sprache295(), { text: sammleText(ereignis.body, kom, 'autor') })
assert.deepEqual(probeFuerPr({ ereignis: {}, kommentare: [], u: uPr, handzeilen: [], ohnePrText: false }), { zeilen: ['Fahrt-Probe: nicht gelaufen (kein PR-Ereignis).'], befund: 0 })
assert.match(probeFuerPr({ ereignis, kommentare: kom, u: uPr, handzeilen: [], ohnePrText: true }).zeilen[0], /nicht gelaufen \(PR-Text von Hand/)
assert.match(probeFuerPr({ ereignis: { ...ereignis, head: { ref: 'zug-fahrt' } }, kommentare: kom, u: uPr, handzeilen: [], ohnePrText: false }).zeilen[0], /entfällt \(Fahrt-PR/)
assert.equal(probeFuerPr({ ereignis, kommentare: kom, u: uPr, handzeilen: [], ohnePrText: false }).befund, 295, 'PR-Ereignis, Zeilen nur in Kommentaren: Befund')
const uGut = erklaere(sprache295(), { text: sammleText(ZEILE295, kom, 'autor') })
assert.equal(probeFuerPr({ ereignis: { ...ereignis, body: ZEILE295 }, kommentare: kom, u: uGut, handzeilen: [], ohnePrText: false }).befund, 0)

console.log('pr-datenbilanz-fahrtprobe.test.mjs: ok')
