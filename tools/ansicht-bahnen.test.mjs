/**
 * Test zu tools/ansicht-bahnen.mjs (zwei Bahnen, `allein`, rote und abgebrochene Prüfungen) und zur Aufgabenliste von tools/ansicht-bild.mjs:
 * Jede Prüfung, die vor den Bahnen lief, steht noch darin. Ohne Browser.
 * Aufruf: node tools/ansicht-bahnen.test.mjs
 */
import assert from 'node:assert/strict'
import { fahreBahnen } from './ansicht-bahnen.mjs'
import { laufe, rechnerAufgaben } from './ansicht-bild.mjs'

/** Aufgaben, die erst auf Zuruf enden; `verlauf` hält Start und Ende fest. */
function attrappe(liste) {
  const verlauf = []
  const enden = new Map()
  const aufgaben = liste.map(({ name, allein }) => ({
    name,
    allein,
    lauf: () => {
      verlauf.push(`+${name}`)
      return new Promise((fertig, scheitert) => enden.set(name, { fertig, scheitert }))
    },
  }))
  const beende = async (name, urteil = false) => {
    verlauf.push(`-${name}`)
    if (urteil instanceof Error) enden.get(name).scheitert(urteil)
    else enden.get(name).fertig(urteil)
    await new Promise((r) => setImmediate(r))
  }
  return { verlauf, aufgaben, beende }
}

// Höchstens zwei zugleich, die freie Bahn nimmt die nächste; `allein` erst nach beiden Bahnen und je einzeln, gleich wo es in der Liste steht.
{
  const { verlauf, aufgaben, beende } = attrappe([{ name: 'a' }, { name: 'x', allein: true }, { name: 'b' }, { name: 'c' }, { name: 'd' }, { name: 'y', allein: true }])
  const zeilen = []
  let zeit = 0
  const lauf = fahreBahnen(aufgaben, { log: (z) => zeilen.push(z), uhr: () => (zeit += 1000) })
  assert.deepEqual(verlauf, ['+a', '+b'])
  await beende('b', true)
  assert.deepEqual(verlauf.slice(2), ['-b', '+c'], 'eine rote Prüfung hält die Bahn nicht auf')
  await beende('c', new Error('Browser weg'))
  assert.deepEqual(verlauf.slice(4), ['-c', '+d'], 'eine abgebrochene ebenso')
  await beende('d')
  assert.deepEqual(verlauf.slice(6), ['-d'], 'x wartet auf die Bahn mit a')
  await beende('a')
  assert.deepEqual(verlauf.slice(7), ['-a', '+x'], 'y wartet auf x')
  await beende('x', true)
  assert.deepEqual(verlauf.slice(9), ['-x', '+y'])
  await beende('y')
  const { rot, fehler } = await lauf
  assert.deepEqual(rot, ['b', 'c', 'x'])
  assert.deepEqual(fehler.map((e) => e.message), ['Browser weg'])
  assert.deepEqual(zeilen.slice(0, 2), ['▶ a', '▶ b'])
  assert.ok(zeilen.includes('✗ b (1 s)'), zeilen.join('|'))
  assert.ok(zeilen.includes('✓ y (1 s)'))
  assert.ok(zeilen.some((z) => z.startsWith('  ✕ c: abgebrochen — Error: Browser weg\n')), 'die Meldung nennt Prüfung und Stapel')
}
// Kein Urteil ist rot, nicht grün.
for (const urteil of [undefined, null, 0, 'ok']) {
  const r = await fahreBahnen([{ name: 'a', lauf: async () => urteil }], { log: () => {} })
  assert.deepEqual([r.rot, r.fehler.length], [['a'], 1], String(urteil))
}
assert.deepEqual(await fahreBahnen([{ name: 'a', lauf: async () => false }], { log: () => {} }), { rot: [], fehler: [] })

// Aufgabenliste: die Prüfungen des Jobs 161124563125 (27.12.2026, vor den Bahnen). Nur mit Absicht kürzen.
const VORHER = [
  'Cover-Vorschau', 'Entdecken', 'Escape-Stapel', 'Filter-Knopf', 'Filterfenster am Rechner', 'Klick neben das Filterfeld', 'Kopfleiste in Entdecken',
  'Such-Icon per Tastatur', 'Such-Icon-Fokus',
]
const namen = (liste) => liste.map((a) => a.name).sort()
const ALLE = ['woche', 'monat', 'datenbank', 'news', 'entdecken']
const alle = rechnerAufgaben(ALLE)
assert.deepEqual(namen(alle), VORHER)
assert.deepEqual(namen(alle.filter((a) => a.allein)), ['Cover-Vorschau', 'Such-Icon-Fokus'], 'CPU-Drossel und Zeitmessung laufen ohne Nebenlast')
assert.equal(new Set(alle.map((a) => a.lauf)).size, VORHER.length, 'jede Aufgabe hat ihre eigene Prüfung')
assert.deepEqual(namen(rechnerAufgaben(['woche'])), ['Cover-Vorschau', 'Klick neben das Filterfeld'])
assert.deepEqual(namen(rechnerAufgaben(['datenbank'])), ['Escape-Stapel', 'Filter-Knopf', 'Such-Icon per Tastatur', 'Such-Icon-Fokus'])
assert.deepEqual(namen(rechnerAufgaben(['entdecken'])), ['Entdecken', 'Kopfleiste in Entdecken'])
assert.deepEqual(rechnerAufgaben(['news']), [])

// Der Lauf: welche Aufgaben er übergibt und welchen Exit-Code er aus dem Ergebnis macht (ohne Browser, `fahre` ist eingespeist).
async function lauf(argv, ergebnis = { rot: [], fehler: [] }) {
  const prozess = { exitCode: undefined, beendet: [], exit: (code) => prozess.beendet.push(code) }
  const zeilen = []
  let aufgaben
  await laufe(argv, { fahre: async (a) => { aufgaben = a; return ergebnis }, prozess, log: (z) => zeilen.push(z) })
  return { namen: aufgaben.map((a) => a.name), exitCode: prozess.exitCode, beendet: prozess.beendet, text: zeilen.join('\n') }
}
const gruen = await lauf([])
assert.equal(gruen.namen[0], 'Ansichten')
assert.deepEqual(gruen.namen.slice(1).sort(), VORHER, 'ohne Angabe laufen alle Ansichten und alle Prüfungen')
assert.deepEqual([gruen.exitCode, gruen.beendet, gruen.text], [undefined, [], '\n  ok  keine Überbreite, keine Fehler'])
const rot = await lauf([], { rot: ['Entdecken', 'Filter-Knopf'], fehler: [] })
assert.deepEqual([rot.exitCode, rot.beendet, rot.text], [1, [], '\n  ✕ etwas stimmt nicht — siehe oben: Entdecken, Filter-Knopf'], 'rot: Exit 1')
const abbruch = await lauf([], { rot: ['Entdecken'], fehler: [new Error('x')] })
assert.deepEqual([abbruch.exitCode, abbruch.beendet], [1, [1]], 'abgebrochen: der Prozess endet trotz offenem Browser')
assert.deepEqual((await lauf(['--handy', 'woche', 'monat', 'datenbank'])).namen, ['Ansichten'], 'am Handy keine Rechner-Prüfungen')
assert.deepEqual((await lauf(['--docs', 'entdecken'])).namen, ['Ansichten', 'Entdecken', 'Kopfleiste in Entdecken'], 'gewählte Ansicht, Schalter zählen nicht als Ansicht')

// Zwei Jobs der Kette: `--bahnen` und `--allein` ergeben zusammen genau den ganzen Lauf, keine Prüfung doppelt oder verloren.
{
  const [bahnen, allein] = [(await lauf(['--bahnen'])).namen, (await lauf(['--allein'])).namen]
  assert.deepEqual(allein, ['Such-Icon-Fokus', 'Cover-Vorschau'])
  assert.deepEqual([...bahnen, ...allein].sort(), [...gruen.namen].sort())
  await assert.rejects(lauf(['--allein', 'news']), /Keine Prüfung gewählt: --allein news/, 'ein leerer Lauf ist nicht grün')
  await assert.rejects(lauf(['--allein', '--handy']), /Keine Prüfung gewählt/)
}

console.log(`ansicht-bahnen.test: ok (zwei Bahnen, allein, rot, abgebrochen, ohne Urteil, Exit-Code; ${VORHER.length} Prüfungen am Rechner)`)
