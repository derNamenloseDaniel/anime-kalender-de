/** Test zu `tools/amazon-kennungen-messen.js` (Konsolenskript): Aufruf `node tools/amazon-kennungen-messen.test.mjs`. Läuft in `node:vm` mit festen Attrappen für Seite und Zwischenablage; kein Netz, kein Browser. */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const QUELLE = readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'amazon-kennungen-messen.js'), 'utf8')
const GTI = (x) => `amzn1.dv.gti.${x}`
// Zeile 1, 3 und 9 der Gegenprobe-Liste im Skript (Zeile = Stelle in ERWARTET, ab 1).
const ZEILE1 = GTI('f094ed7f-41c0-4692-99d8-ae469c2ad935')
const ZEILE3 = GTI('e4aad14d-365a-1308-5e8d-51d225df7177')
const ZEILE9 = GTI('ca1b18e0-a3bf-477f-8e67-ecfe82f1a871')

/** Eine Seite wie Amazon sie liefert: JSON-Block mit `headerDetail`, darin der eigene Kopf unter `pageTitleId`. */
const block = (kopfInhalt, pageTitleId = '0TESTID', ort = 'headerDetail') => JSON.stringify({ props: { seite: { pageTitleId, detail: { headerDetail: {}, [ort]: { [pageTitleId]: kopfInhalt } } } } })

/** Führt das Skript aus; liefert Zwischenablage-Text und Konsolenzeilen. `kopie: false` = kein `copy()` (außerhalb der DevTools). */
function lauf({ scripts = [], titel = 'Prime Video', body = '', pfad = '/gp/video/detail/B0X', kopie = true }) {
  const kopiert = []
  const logs = []
  const sandbox = {
    console: { log: (...a) => logs.push(a.map(String).join(' ')) },
    location: { pathname: pfad },
    document: {
      title: titel,
      body: { innerText: body },
      querySelectorAll: (auswahl) => {
        kopiert.auswahl = auswahl
        return scripts.map((textContent) => ({ textContent }))
      },
    },
  }
  if (kopie) sandbox.copy = (t) => kopiert.push(t)
  vm.createContext(sandbox)
  vm.runInContext(QUELLE, sandbox, { filename: 'amazon-kennungen-messen.js' })
  return { kopiert, logs }
}
const zeile = (opt) => lauf(opt).kopiert[0]
let faelle = 0
const ok = (name) => {
  faelle += 1
  console.log(`  ✓ ${name}`)
}

// Treffer: die Kennung steht in der Liste, die Zeilennummer zählt ab 1.
const pfad = '/gp/video/detail/B0X'
assert.equal(zeile({ scripts: [block({ title: 'Film', catalogId: ZEILE3 })] }), `[gti-poc] ${pfad} | pageTitleId 0TESTID | catalogId ${ZEILE3} | = JustWatch-gti aus Zeile 3`)
assert.equal(zeile({ scripts: [block({ catalogId: ZEILE1 })] }), `[gti-poc] ${pfad} | pageTitleId 0TESTID | catalogId ${ZEILE1} | = JustWatch-gti aus Zeile 1`)
assert.equal(zeile({ scripts: [block({ catalogId: ZEILE9 })] }), `[gti-poc] ${pfad} | pageTitleId 0TESTID | catalogId ${ZEILE9} | = JustWatch-gti aus Zeile 9`)
ok('Kennung aus der Liste: Zeile 1, 3 und 9')
const FREMD = GTI('00000000-0000-0000-0000-000000000000')
assert.equal(zeile({ scripts: [block({ catalogId: FREMD })] }), `[gti-poc] ${pfad} | pageTitleId 0TESTID | catalogId ${FREMD} | keine gti der Liste`)
assert.equal(zeile({ scripts: [block({ title: 'ohne Kennung' })] }), `[gti-poc] ${pfad} | pageTitleId 0TESTID | catalogId – | keine gti der Liste`)
assert.equal(zeile({ scripts: [block({ catalogId: 42 })] }), `[gti-poc] ${pfad} | pageTitleId 0TESTID | catalogId – | keine gti der Liste`, 'nur Zeichenketten zählen')
assert.equal(zeile({ scripts: [block({ catalog: { catalogId: ZEILE3 } })] }), `[gti-poc] ${pfad} | pageTitleId 0TESTID | catalogId – | keine gti der Liste`, 'nur das Feld des eigenen Kopfs, nicht tiefer')
assert.equal(zeile({ scripts: [block({ CATALOGID: ZEILE3 })] }), `[gti-poc] ${pfad} | pageTitleId 0TESTID | catalogId – | keine gti der Liste`, 'Feldname genau catalogId')
ok('fremde oder fehlende Kennung: „keine gti der Liste“, Strich')

// Kopf: detail.detail und detail.headerDetail werden vereinigt, headerDetail gewinnt.
assert.equal(zeile({ scripts: [block({ catalogId: ZEILE3 }, 'ABC', 'detail')] }).split(' | ')[1], 'pageTitleId ABC')
assert.equal(zeile({ scripts: [block({ catalogId: ZEILE3 }, 'ABC', 'detail')] }).split(' | ')[2], `catalogId ${ZEILE3}`, 'Kopf aus detail.detail')
{
  const beide = JSON.stringify({ x: { pageTitleId: 'P', detail: { detail: { P: { catalogId: ZEILE1 } }, headerDetail: { P: { catalogId: ZEILE9 } } } } })
  assert.equal(zeile({ scripts: [beide] }).split(' | ')[2], `catalogId ${ZEILE9}`)
  const nurAlt = JSON.stringify({ x: { pageTitleId: 'P', detail: { headerDetail: { Q: {} }, detail: { P: { catalogId: ZEILE1 } } } } })
  assert.equal(zeile({ scripts: [nurAlt] }).split(' | ')[2], `catalogId ${ZEILE1}`, 'beide Quellen werden vereinigt')
  const fremdeId = JSON.stringify({ x: { pageTitleId: 'P', detail: { headerDetail: { Q: { catalogId: ZEILE1 } } } } })
  assert.equal(zeile({ scripts: [fremdeId] }), `[gti-poc] ${pfad} | pageTitleId P | catalogId – | keine gti der Liste`, 'Kopf einer anderen Seite zählt nicht')
}
ok('Kopf: detail und headerDetail vereinigt, headerDetail gewinnt, nur die eigene pageTitleId')

// Blockwahl: nur Blöcke mit „headerDetail“; kaputtes JSON und Blöcke ohne Treffer werden übersprungen; der erste Treffer gewinnt.
const gut = (id, gti) => block({ catalogId: gti }, id)
assert.equal(zeile({ scripts: [gut('A', ZEILE1), gut('B', ZEILE3)] }).split(' | ')[1], 'pageTitleId A')
assert.equal(zeile({ scripts: [null, '', '{"x":1}', '{ headerDetail kaputt', gut('B', ZEILE3)] }).split(' | ')[1], 'pageTitleId B')
assert.equal(zeile({ scripts: [JSON.stringify({ headerDetail: { a: 1 }, pageTitleId: 'ohne-detail' }), gut('B', ZEILE3)] }).split(' | ')[1], 'pageTitleId B', 'Block ohne passendes Objekt wird übersprungen')
assert.equal(zeile({ scripts: [JSON.stringify({ pageTitleId: 'P', detail: null, headerDetail: 1 }), gut('B', ZEILE3)] }).split(' | ')[1], 'pageTitleId B', 'detail muss gesetzt sein')
assert.equal(zeile({ scripts: [JSON.stringify({ detail: { headerDetail: {} } }), gut('B', ZEILE3)] }).split(' | ')[1], 'pageTitleId B', 'pageTitleId muss gesetzt sein')
const ohneWort = JSON.stringify({ x: { pageTitleId: 'N', detail: { detail: { N: { catalogId: ZEILE1 } } } } })
assert.equal(zeile({ scripts: [ohneWort, gut('B', ZEILE3)] }).split(' | ')[1], 'pageTitleId B', 'Block ohne das Wort headerDetail wird nicht gelesen')
assert.equal(lauf({ scripts: [gut('A', ZEILE1)] }).kopiert.auswahl, 'script[type="application/json"], script:not([src])')
ok('Blockwahl: erster Treffer, kaputtes JSON und Blöcke ohne Treffer übersprungen')

// Suchtiefe: das Objekt darf bis zur 12. Ebene unter der Wurzel liegen.
const alsJson = (n) => {
  let o = { pageTitleId: 'TIEF', detail: { headerDetail: { TIEF: { catalogId: ZEILE3 } } } }
  for (let i = 0; i < n; i++) o = { k: o }
  return JSON.stringify(o)
}
assert.equal(zeile({ scripts: [alsJson(12)] }).split(' | ')[1], 'pageTitleId TIEF', '12 Ebenen tief: gefunden')
assert.equal(zeile({ scripts: [alsJson(13)] }).split(' | ')[1], 'pageTitleId –', '13 Ebenen tief: nicht mehr gefunden')
ok('Suchtiefe 12')

// „Nicht gefunden“: nur ohne Treffer-Block, erkannt am Wortlaut in Titel oder den ersten 2000 Zeichen des Textes.
const nf = (opt) => zeile({ pfad: '/gp/video/detail/B0Y', ...opt })
const NICHT = '[gti-poc] /gp/video/detail/B0Y | pageTitleId – | catalogId – | Seite nicht gefunden'
const SONST = '[gti-poc] /gp/video/detail/B0Y | pageTitleId – | catalogId – | keine gti der Liste'
assert.equal(nf({ titel: 'Seite nicht gefunden' }), NICHT)
assert.equal(nf({ titel: 'Seite NICHT GEFUNDEN' }), NICHT, 'Groß-/Kleinschreibung egal')
assert.equal(nf({ body: 'Error 404: Page Not Found' }), NICHT, 'englischer Wortlaut im Text')
assert.equal(nf({ titel: 'nicht', body: 'gefunden' }), NICHT, 'Titel und Text sind durch ein Leerzeichen getrennt')
assert.equal(nf({ body: 'x'.repeat(1991) + 'not found' }), NICHT, 'Fundstelle endet bei Zeichen 2000: gezählt')
assert.equal(nf({ body: 'x'.repeat(1992) + 'not found' }), SONST, 'Fundstelle ragt über Zeichen 2000: nicht gezählt')
assert.equal(nf({ titel: 'Cowboy Bebop' }), SONST)
assert.equal(nf({ titel: 'nicht gefunden', scripts: [block({ catalogId: FREMD })] }).split(' | ')[3], 'keine gti der Liste', 'mit Treffer-Block gibt es keine Fehlerseite')
ok('Fehlerseite: Wortlaut deutsch/englisch, 2000 Zeichen, nur ohne Treffer-Block')

// Ausgabe: Zwischenablage oder Konsole.
{
  const a = lauf({ scripts: [gut('A', ZEILE3)] })
  assert.deepEqual(a.logs, ['[gti-poc] in der Zwischenablage — einfach einfügen'])
  assert.equal(a.kopiert.length, 1)
  const b = lauf({ scripts: [gut('A', ZEILE3)], kopie: false })
  assert.equal(b.logs.length, 1)
  assert.match(b.logs[0], /^\[gti-poc\] \/gp\/video\/detail\/B0X \| pageTitleId A \| catalogId amzn1\.dv\.gti\./)
  assert.equal(b.kopiert.length, 0)
}
ok('Zwischenablage mit Hinweiszeile, sonst die Zeile in der Konsole')

console.log(`amazon-kennungen-messen.test: ${faelle} Gruppen ok`)
