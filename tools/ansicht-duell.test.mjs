/**
 * Test für tools/ansicht-duell.mjs (Pixelmessung der Duell-Karte A): der Ablauf läuft gegen eine Seiten-Attrappe ohne Browser. Die Attrappe führt die
 * echten Funktionen des Werkzeugs auf einem Element aus, das Klassen merkt; das „Bild“ trägt den Klassenzustand zum Zeitpunkt der Aufnahme, die
 * Pixel-Attrappe liefert daraus feste Farben. Die Regel selbst (`duellFehler`) testet duell-urteil.test.mjs; hier zählt der Ablauf: Reihenfolge der
 * drei Zustände, Wartezeit, Messpunkte aus der echten Kartenlage, Klassen zum Schluss wieder frei.
 */
import assert from 'node:assert/strict'
import { messeDuell } from './ansicht-duell.mjs'

const KARTE = '.empf-duell [data-seite="a"].empf-kandidat'
const GRUND = [10, 11, 68]
const GRUEN = [30, 160, 90]
const ROT = [200, 50, 60]
const RECHTECK = { x: 20, y: 100.3, width: 300, height: 80.4 }

/** Seiten-Attrappe; `farben(zustand)` liefert die fünf Pixel, `rechteck(zustand)` die Lage der Karte. */
function baueSeite({ farben, rechteck = () => RECHTECK }) {
  const protokoll = []
  const klassen = new Set()
  const zustand = () => [...klassen].sort().join('+') || 'ohne'
  const element = {
    classList: {
      remove: (...k) => {
        protokoll.push(`remove ${k.join(',')}`)
        for (const x of k) klassen.delete(x)
      },
      add: (k) => {
        protokoll.push(`add ${k}`)
        klassen.add(k)
      },
    },
    getBoundingClientRect: () => rechteck(zustand()),
  }
  const seite = {
    locator: (wahl) => {
      assert.equal(wahl, KARTE, 'immer dieselbe Karte')
      return { waitFor: async (o) => protokoll.push(`waitFor ${JSON.stringify(o)}`), evaluate: async (fn, arg) => fn(element, arg) }
    },
    mouse: { move: async (x, y) => protokoll.push(`maus ${x},${y}`) },
    waitForTimeout: async (ms) => protokoll.push(`warte ${ms}`),
    screenshot: async () => {
      protokoll.push(`bild ${zustand()}`)
      return Buffer.from(zustand())
    },
    evaluate: async (fn, arg) => fn(arg),
  }
  const lesePixel = ({ png, punkte }) => {
    protokoll.push(`pixel ${JSON.stringify(punkte)}`)
    return farben(Buffer.from(png, 'base64').toString())
  }
  return { seite, lesePixel, protokoll, klassen }
}

const gut = (z) => [GRUND, GRUND, GRUND, GRUND, { ohne: GRUND, gewinnt: GRUEN, verliert: ROT }[z]]

// Heil: keine Fehler; Ablauf in fester Reihenfolge, je Zustand dieselbe Messung.
const heil = baueSeite({ farben: gut })
assert.deepEqual(await messeDuell(heil.seite, heil.lesePixel), [], 'heile Karte: keine Fehler')
const PUNKTE = 'pixel [[20,100],[19,99],[319,180],[320,181],[170,182]]' // aus x 20, y 100,3, 300 × 80,4: erstes Pixel innerhalb, Pixel schräg außen, Mitte 2 px unter der Kante
const je = (z) => [`remove gewinnt,verliert`, ...(z === 'ohne' ? [] : [`add ${z}`]), 'maus 1,1', 'warte 300', `bild ${z}`, PUNKTE]
assert.deepEqual(
  heil.protokoll,
  ['waitFor {"timeout":10000}', ...je('ohne'), ...je('gewinnt'), ...je('verliert'), 'remove gewinnt,verliert'],
  'Ablauf: warten, ohne Wahl, Sieger, Verlierer, Klassen wieder frei',
)
assert.equal(heil.klassen.size, 0, 'am Ende trägt die Karte keine Klasse')

// Nur der Zustand „gewinnt“ hat eine eckige Ecke: der Fehler trägt genau diesen Namen (Zustände nicht vertauscht).
const eckig = baueSeite({ farben: (z) => (z === 'gewinnt' ? [GRUEN, GRUND, GRUND, GRUND, GRUEN] : gut(z)) })
assert.deepEqual(await messeDuell(eckig.seite, eckig.lesePixel), ['gewinnt: obere linke Ecke ist nicht rund (Pixel zeigt nicht den Hintergrund)'])
const eckigV = baueSeite({ farben: (z) => (z === 'verliert' ? [GRUND, GRUND, ROT, GRUND, ROT] : gut(z)) })
assert.deepEqual(await messeDuell(eckigV.seite, eckigV.lesePixel), ['verliert: untere rechte Ecke ist nicht rund'])
const eckigO = baueSeite({ farben: (z) => (z === 'ohne' ? [GRUND, GRUND, GRUND, [99, 99, 99], GRUND] : gut(z)) })
assert.deepEqual(await messeDuell(eckigO.seite, eckigO.lesePixel), ['ohne: untere rechte Ecke ist nicht rund'])

// Die Unterkante kommt aus der gemessenen Karte (gerundet): im Zustand „verliert“ 1 px tiefer → 181 → 182, Verschiebung gemeldet.
const verschoben = baueSeite({ farben: gut, rechteck: (z) => (z === 'verliert' ? { ...RECHTECK, height: 81.4 } : RECHTECK) })
assert.deepEqual(await messeDuell(verschoben.seite, verschoben.lesePixel), ['verliert: Unterkante der Karte verschiebt sich (181 → 182)'])

// Gerundet wird zur nächsten ganzen Zahl, nicht nach unten oder oben: 180,3 → 180 und 181,3 → 181 (hier oben/unten wären 181 → 182), 180,7 → 181 steht oben.
const kante = { ...RECHTECK, height: 80 }
const verschoben2 = baueSeite({ farben: gut, rechteck: (z) => (z === 'verliert' ? { ...kante, height: 81 } : kante) })
assert.deepEqual(await messeDuell(verschoben2.seite, verschoben2.lesePixel), ['verliert: Unterkante der Karte verschiebt sich (180 → 181)'])

// Fehlt die Karte, wirft das Warten: der Fehler dringt durch (kein stilles „keine Fehler“).
const keine = baueSeite({ farben: gut })
keine.seite.locator = () => ({ waitFor: async () => Promise.reject(new Error('Timeout 10000ms')), evaluate: async () => {} })
await assert.rejects(messeDuell(keine.seite, keine.lesePixel), /Timeout 10000ms/)
console.log('ansicht-duell.test: ok')
