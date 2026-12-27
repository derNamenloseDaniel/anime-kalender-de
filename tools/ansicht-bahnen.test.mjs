/**
 * Test zu tools/ansicht-bahnen.mjs (zwei Bahnen, `allein`, rote und abgebrochene Prüfungen) und zur Aufgabenliste von tools/ansicht-bild.mjs:
 * Jede Prüfung, die vor den Bahnen lief, steht noch darin. Ohne Browser.
 * Aufruf: node tools/ansicht-bahnen.test.mjs
 */
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fahreBahnen, fahreWerkzeug } from './ansicht-bahnen.mjs'
import { rechnerAufgaben } from './ansicht-bild.mjs'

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

// Werkzeug als Prozess: Urteil aus dem Exit-Code, Ausgabe beider Ströme in einem Stück.
{
  const ordner = mkdtempSync(join(tmpdir(), 'bahnen-'))
  try {
    const skript = join(ordner, 'w.mjs')
    writeFileSync(skript, "console.log('eins')\nconsole.error('zwei')\nprocess.exitCode = Number(process.argv[2])\n")
    for (const [code, rot] of [['0', false], ['1', true], ['3', true]]) {
      const zeilen = []
      assert.equal(await fahreWerkzeug([skript, code], (z) => zeilen.push(z)), rot, `Exit ${code}`)
      assert.equal(zeilen.length, 1)
      assert.deepEqual(zeilen[0].trim().split('\n').sort(), ['eins', 'zwei'])
    }
    assert.equal(await fahreWerkzeug([join(ordner, 'fehlt.mjs')], () => {}), true, 'fehlendes Werkzeug ist rot')
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
}

// Aufgabenliste: die Prüfungen des Jobs 161124563125 (27.12.2026, vor den Bahnen). Nur mit Absicht kürzen.
const VORHER = [
  'Cover-Vorschau', 'Entdecken', 'Escape-Stapel', 'Filter-Knopf', 'Filterfenster am Rechner', 'Kachel-Ecken', 'Klick neben das Filterfeld', 'Kopfleiste in Entdecken',
  'Such-Icon per Tastatur', 'Such-Icon-Fokus',
]
const namen = (liste) => liste.map((a) => a.name).sort()
const ALLE = ['woche', 'monat', 'datenbank', 'news', 'entdecken']
const alle = rechnerAufgaben(ALLE, true)
assert.deepEqual(namen(alle), VORHER)
assert.deepEqual(namen(rechnerAufgaben(ALLE)), VORHER.filter((n) => n !== 'Kachel-Ecken'))
assert.deepEqual(namen(alle.filter((a) => a.allein)), ['Cover-Vorschau', 'Such-Icon-Fokus'], 'CPU-Drossel und Zeitmessung laufen ohne Nebenlast')
assert.equal(new Set(alle.map((a) => a.lauf)).size, VORHER.length, 'jede Aufgabe hat ihre eigene Prüfung')
assert.deepEqual(namen(rechnerAufgaben(['woche'])), ['Cover-Vorschau', 'Klick neben das Filterfeld'])
assert.deepEqual(namen(rechnerAufgaben(['datenbank'])), ['Escape-Stapel', 'Filter-Knopf', 'Such-Icon per Tastatur', 'Such-Icon-Fokus'])
assert.deepEqual(namen(rechnerAufgaben(['entdecken'])), ['Entdecken', 'Kopfleiste in Entdecken'])
assert.deepEqual(rechnerAufgaben(['news']), [])

console.log(`ansicht-bahnen.test: ok (zwei Bahnen, allein, rot, abgebrochen, ohne Urteil; ${VORHER.length} Prüfungen am Rechner)`)
