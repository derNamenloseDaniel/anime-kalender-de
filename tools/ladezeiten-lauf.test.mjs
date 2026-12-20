/**
 * Test für tools/ladezeiten-lauf.mjs (Messlauf der Ladezeiten-Überwachung): `messlauf` läuft echt (headless Pixel 7) gegen eine
 * Fixture-Kalenderseite als `dist`-Ordner, ausgeliefert unter der Live-Adresse über Playwright-Routen, ohne Netz.
 * Soll: je Ladung ein Wert „Kalender sichtbar“, je Wiederholung ein Wert für jede der acht Aktionen, in fester Reihenfolge;
 * die Wartezeit der Seite (600 ms) steckt im Ladewert; die CPU-Drosselung streckt feste Rechenarbeit der Seite.
 * Ohne Playwright-Browser „übersprungen“ (browser-weiche).
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { browserDa } from './browser-weiche.mjs'
import { messlauf } from './ladezeiten-lauf.mjs'
import { kalenderSeite, raeumeAuf, schreibe, wegwerfWurzel } from './werkzeug-lauf-hilfe.mjs'
import { join } from 'node:path'

if (!browserDa('ladezeiten-lauf.test', chromium)) process.exit()

const NAMEN = ['Kalender sichtbar', 'Woche → Monat', 'Monat → Woche', 'Woche vor', 'Woche zurück', 'Filter auf', 'Filter zu', 'Panel auf', 'Panel zu']
const wurzel = wegwerfWurzel('ladezeiten-lauf-test')
try {
  const dist = join(wurzel, 'dist')

  // Form: zwei Ladungen, zwei Wiederholungen.
  schreibe(wurzel, 'dist/index.html', kalenderSeite({ verzoegerungMs: 600, aenderungMs: 200 }))
  const werte = await messlauf({ dist, drossel: 1, ladungen: 2, wiederholungen: 2 })
  assert.deepEqual([...werte.keys()], NAMEN)
  assert.equal(werte.get('Kalender sichtbar').length, 2)
  for (const name of NAMEN.slice(1)) assert.equal(werte.get(name).length, 2, name)
  for (const [name, w] of werte) for (const x of w) assert.ok(Number.isFinite(x) && x > 0 && x < 5000, `${name}: ${x}`)
  // Jede Bedienung ändert die Seite erst nach 200 ms: der Wert ist die Zeit bis zur Ruhe („stabil“), nicht die Dauer des Ereignisses.
  for (const name of NAMEN.slice(1)) for (const x of werte.get(name)) assert.ok(x >= 200 && x < 2000, `${name}: ${x}`)
  // Der Termin erscheint erst nach 600 ms: der Ladewert liegt darüber (und weit unter einer Hängerfrist).
  for (const x of werte.get('Kalender sichtbar')) assert.ok(x >= 600 && x < 4000, `Kalender sichtbar ${x}`)

  // Fremde Hosts: Bild bekommt ein Pixel, anderer Abruf wird abgebrochen, Fenster ist 412 px breit (Pixel 7): der Termin erscheint früh.
  schreibe(wurzel, 'dist/index.html', kalenderSeite({ fremd: true }))
  const fremd = await messlauf({ dist, drossel: 1, ladungen: 1, wiederholungen: 0 })
  assert.ok(fremd.get('Kalender sichtbar')[0] < 3000, `Kalender sichtbar ${fremd.get('Kalender sichtbar')[0]} (Rückfallzeit der Seite 4000)`)

  // Drosselung: dieselbe feste Rechenarbeit braucht mit sechsfacher Drosselung deutlich länger bis zum sichtbaren Termin.
  schreibe(wurzel, 'dist/index.html', kalenderSeite({ arbeit: 6e7 }))
  // Je Seite drei Ladungen, der kleinste Wert zählt: ein Ausreißer durch einen ausgelasteten Runner (N-825: ungedrosselt 2005 ms statt unter 500)
  // stört den Vergleich nicht mehr; eine wirkungslose Drosselung bleibt beim Verhältnis um 1 und damit rot.
  const kleinster = async (drossel) => Math.min(...(await messlauf({ dist, drossel, ladungen: 3, wiederholungen: 0 })).get('Kalender sichtbar'))
  const frei = await kleinster(1)
  const gedrosselt = await kleinster(6)
  assert.ok(gedrosselt > 2 * frei, `gedrosselt ${gedrosselt} ms gegen ungedrosselt ${frei} ms`)
} finally {
  raeumeAuf(wurzel)
}
console.log('ladezeiten-lauf.test: ok')
