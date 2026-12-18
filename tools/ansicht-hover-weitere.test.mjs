/**
 * Test für tools/ansicht-hover-weitere.mjs (Cover-Vorschau an Saison-Karte und „Ähnliche Titel“): `messeWeitere` läuft gegen eine Seiten-Attrappe ohne
 * Browser. Das Werkzeug liest `../dist/data/woche.json` relativ zu seinem Ort: es wird samt `zeile-mittig.mjs` in eine Wegwerf-Wurzel kopiert, dort
 * liegt eine Fixture-`woche.json`. Die Attrappe führt je Zeile ein Modell (steht die Karte nach 40 ms schon, nach der Frist, nach dem Verlassen noch)
 * und beantwortet Zählungen nach Stufe des Ablaufs (Zeiger drauf, Frist, Zeiger weg).
 */
import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL, fileURLToPath } from 'node:url'

const ORT = fileURLToPath(new URL('.', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'hover-weitere-'))
mkdirSync(join(wurzel, 'tools'))
mkdirSync(join(wurzel, 'dist', 'data'), { recursive: true })
for (const d of ['ansicht-hover-weitere.mjs', 'zeile-mittig.mjs']) copyFileSync(join(ORT, d), join(wurzel, 'tools', d))
const { messeWeitere } = await import(pathToFileURL(join(wurzel, 'tools', 'ansicht-hover-weitere.mjs')).href)

const KARTE = '[data-hover-cover]'
const SAISON = 'li > button[data-hover-zeile]'
const PANEL_ZEILEN = '[data-panel] button[data-hover-zeile]'
const ohne = { steht: false, zuFrueh: false, bleibt: false }
const gut = { steht: true, zuFrueh: false, bleibt: false }
const nZeilen = (n, ab = {}) => Array.from({ length: n }, (_, i) => ab[i] ?? ohne)

/** Die Orte der Attrappe: Zeigerzustand (`z.stufe`: drauf, frueh, weg), Zeile unter und zuletzt verlassen vom Zeiger, Modelle je Seite. */
function baueZeile(z, i) {
  return {
    boundingBox: async () => ({ x: 10, y: 100 + i * 50, width: 200, height: 40 }),
    evaluate: async (fn, p) => {
      if ('ruhe' in p) return undefined
      z.protokoll.push(`prüfe ${z.ort} ${i} ${p.x},${p.y}`)
      return !z.verdeckt.includes(`${z.ort}:${i}`)
    },
  }
}

const warteMitTimeout = (z, text) => async (o) => {
  z.protokoll.push(`${text} ${JSON.stringify(o)}`)
  if (z.timeoutsFehlen) throw new Error('Timeout')
}

/** `seite.locator(wahl)` der Attrappe: Karte, Zeilenlisten (Saison, Panel) und das Panel. */
function baueLocator(z, wahl) {
  if (wahl === KARTE) {
    return {
      count: async () => (z.stufe === 'frueh' ? Number(z.aktiv.zuFrueh) : z.stufe === 'weg' ? Number(Boolean(z.verlassen?.bleibt)) : 0),
      first: () => ({
        waitFor: async (o) => {
          assert.deepEqual(o, { state: 'visible', timeout: 600 }, 'Frist 600 ms')
          if (!z.aktiv.steht) throw new Error('Timeout')
        },
      }),
    }
  }
  if (wahl === SAISON || wahl === PANEL_ZEILEN) {
    return {
      count: async () => z.zeilenVon().length,
      nth: (i) => baueZeile(z, i),
      first: () => ({ waitFor: warteMitTimeout(z, 'warte auf Kachel') }),
    }
  }
  if (wahl === '[data-panel]') {
    return {
      count: async () => (z.panels[z.ort.replace('datenbank?t=', '')] ? 1 : 0),
      getByText: () => ({ first: () => ({ scrollIntoViewIfNeeded: warteMitTimeout(z, `scroll ${z.ort}`) }) }),
      locator: (s) => {
        assert.equal(s, 'button[data-hover-zeile]')
        return { count: async () => z.zeilenVon().length }
      },
    }
  }
  throw new Error(`unerwartete Wahl ${wahl}`)
}

/**
 * Attrappe. `saison`: Karten-Modelle der Zeilen auf der Saison-Seite; `panels`: id → Modelle der Kacheln im Panel (fehlt = kein Panel);
 * `verdeckt`: Zeilen (Name:Index), deren Zeigerpunkt der Kopf verdeckt; `timeoutsFehlen`: Scrollen und Warten auf Kacheln laufen in ein Timeout.
 */
function baueSeite({ saison = [], panels = {}, verdeckt = [], timeoutsFehlen = false }) {
  const z = { protokoll: [], ort: '', stufe: 'weg', aktiv: null, verlassen: null, panels, verdeckt, timeoutsFehlen }
  z.zeilenVon = () => (z.ort === 'saison' ? saison : (panels[z.ort.replace('datenbank?t=', '')] ?? []))
  const seite = {
    goto: async (url, opt) => {
      if (url === 'about:blank') return void z.protokoll.push('goto about:blank')
      z.ort = url.replace('http://ak.test/#/', '')
      z.protokoll.push(`goto ${z.ort} ${opt?.waitUntil}`)
    },
    waitForTimeout: async (ms) => {
      z.protokoll.push(`warte ${ms}`)
      if (ms === 40) z.stufe = 'frueh'
    },
    mouse: {
      move: async (x, y) => {
        z.protokoll.push(`maus ${x},${y}`)
        if (x === 2) {
          z.verlassen = z.aktiv
          z.aktiv = null
          z.stufe = 'weg'
          return
        }
        const i = Math.round((y - 120) / 50)
        z.aktiv = z.zeilenVon()[i]
        z.protokoll.push(`zeiger ${z.ort} zeile ${i} bei ${x},${y}`)
        z.stufe = 'drauf'
      },
    },
    locator: (wahl) => baueLocator(z, wahl),
  }
  return { seite, protokoll: z.protokoll }
}

const woche = (...ids) => writeFileSync(join(wurzel, 'dist', 'data', 'woche.json'), JSON.stringify({ titles: ids.map((id) => (typeof id === 'object' ? id : { id, coverImage: 'c.jpg' })) }))
const lauf = (opt, ...ids) => {
  woche(...ids)
  const s = baueSeite(opt)
  return messeWeitere(s.seite).then((befunde) => ({ befunde, protokoll: s.protokoll }))
}

try {
  // Heil: erste Zeile der Saison hat die Karte, Panel von Titel 3 zeigt Kacheln mit Karte → keine Befunde; Reihenfolge und Adressen.
  const heil = await lauf({ saison: nZeilen(3, { 0: gut }), panels: { 3: nZeilen(2, { 1: gut }) } }, { id: 1 }, 2, 3, 4)
  assert.deepEqual(heil.befunde, [])
  assert.deepEqual(heil.protokoll.filter((z) => z.startsWith('goto') && z !== 'goto about:blank'), ['goto saison networkidle', 'goto datenbank?t=2 networkidle', 'goto datenbank?t=3 networkidle'], 'Titel ohne Cover entfallen, bei der ersten Kachel-Seite ist Schluss')
  assert.deepEqual(
    heil.protokoll.slice(0, 10),
    [
      'goto about:blank',
      'goto saison networkidle',
      'warte 2500',
      'maus 2,2',
      'warte 200',
      'prüfe saison 0 50,120',
      'maus 50,120',
      'zeiger saison zeile 0 bei 50,120',
      'warte 40',
      'maus 2,2',
    ],
    'Ablauf an der ersten Saison-Zeile: 2,5 s Ruhe, Zeiger weg, 200 ms, Verdeckung am Zeigerpunkt prüfen, Zeiger drauf, 40 ms, Zeiger weg',
  )
  assert.equal(heil.protokoll[10], 'warte 200', 'nach dem Verlassen 200 ms')
  assert.deepEqual(
    heil.protokoll.filter((z) => z.startsWith('scroll') || z.startsWith('warte auf Kachel')),
    ['scroll datenbank?t=3 {"timeout":4000}', 'warte auf Kachel {"state":"attached","timeout":4000}'],
    'nur Panels bekommen Scroll und Warten (Titel 2 hat keins), mit 4 s',
  )
  assert.ok(heil.protokoll.includes('warte 800'), 'nach dem Öffnen eines Panels 800 ms')
  assert.ok(heil.protokoll.includes('zeiger datenbank?t=3 zeile 0 bei 50,120'), 'erste Panel-Zeile ohne Karte, zweite mit')
  assert.ok(heil.protokoll.includes('zeiger datenbank?t=3 zeile 1 bei 50,170'))

  // Saison: erste Zeile ohne Karte wird übersprungen, die zweite zählt; zu früh und Bleiben werden getrennt gemeldet.
  const frueh = await lauf({ saison: nZeilen(3, { 1: { steht: true, zuFrueh: true, bleibt: false } }), panels: { 3: nZeilen(1, { 0: gut }) } }, 3)
  assert.deepEqual(frueh.befunde, ['Saison-Karte: Karte schon nach 40 ms (Frist 100 ms)'])
  const bleibt = await lauf({ saison: nZeilen(2, { 0: { steht: true, zuFrueh: false, bleibt: true } }), panels: { 3: nZeilen(1, { 0: gut }) } }, 3)
  assert.deepEqual(bleibt.befunde, ['Saison-Karte: Karte bleibt nach dem Verlassen stehen'])
  const beides = await lauf({ saison: nZeilen(1, { 0: { steht: true, zuFrueh: true, bleibt: true } }), panels: { 3: nZeilen(1, { 0: gut }) } }, 3)
  assert.deepEqual(beides.befunde, ['Saison-Karte: Karte schon nach 40 ms (Frist 100 ms)', 'Saison-Karte: Karte bleibt nach dem Verlassen stehen'])

  // Keine Zeilen, keine Karte in den ersten 12 (die 13. hat eine: zählt nicht), Karte in der 12.
  const leer = await lauf({ saison: [], panels: { 3: nZeilen(1, { 0: gut }) } }, 3)
  assert.deepEqual(leer.befunde, ['Saison-Karte: keine Zeile mit Zeiger (data-hover-zeile)'])
  const dreizehn = await lauf({ saison: nZeilen(13, { 12: gut }), panels: { 3: nZeilen(1, { 0: gut }) } }, 3)
  assert.deepEqual(dreizehn.befunde, ['Saison-Karte: keine der ersten 12 Zeilen bekam bei Mausbewegung eine Karte'])
  assert.equal(dreizehn.protokoll.filter((z) => z.startsWith('zeiger saison')).length, 12, 'genau 12 Zeilen werden probiert')
  const zwoelf = await lauf({ saison: nZeilen(13, { 11: gut }), panels: { 3: nZeilen(1, { 0: gut }) } }, 3)
  assert.deepEqual(zwoelf.befunde, [])
  const wenige = await lauf({ saison: nZeilen(2), panels: { 3: nZeilen(1, { 0: gut }) } }, 3)
  assert.deepEqual(wenige.befunde, ['Saison-Karte: keine der ersten 2 Zeilen bekam bei Mausbewegung eine Karte'])

  // Ähnliche Titel: ohne Panel, ohne Kacheln, Kachel ohne Karte, doppelte Kennung, Obergrenze von 12 Titeln.
  const keinPanel = await lauf({ saison: nZeilen(1, { 0: gut }), panels: {} }, 1, 2)
  assert.deepEqual(keinPanel.befunde, ['Ähnliche Titel: kein Panel der Stichprobe zeigte Kacheln mit Cover'])
  const keineKacheln = await lauf({ saison: nZeilen(1, { 0: gut }), panels: { 1: [] } }, 1)
  assert.deepEqual(keineKacheln.befunde, ['Ähnliche Titel: kein Panel der Stichprobe zeigte Kacheln mit Cover'], 'Panel ohne Kacheln zählt nicht')
  const ohneKarte = await lauf({ saison: nZeilen(1, { 0: gut }), panels: { 1: nZeilen(2) } }, 1)
  assert.deepEqual(ohneKarte.befunde, ['Ähnliche Titel: keine der ersten 2 Zeilen bekam bei Mausbewegung eine Karte'])
  const dopplung = await lauf({ saison: nZeilen(1, { 0: gut }), panels: {} }, 5, 5, 6)
  assert.deepEqual(dopplung.protokoll.filter((z) => z.startsWith('goto datenbank')), ['goto datenbank?t=5 networkidle', 'goto datenbank?t=6 networkidle'], 'doppelte Kennung nur einmal')
  const ids = Array.from({ length: 14 }, (_, i) => i + 1)
  const dreizehnter = await lauf({ saison: nZeilen(1, { 0: gut }), panels: { 13: nZeilen(1, { 0: gut }) } }, ...ids)
  assert.equal(dreizehnter.protokoll.filter((z) => z.startsWith('goto datenbank')).length, 12, 'höchstens 12 Titel der Stichprobe')
  assert.deepEqual(dreizehnter.befunde, ['Ähnliche Titel: kein Panel der Stichprobe zeigte Kacheln mit Cover'])
  const zwoelfter = await lauf({ saison: nZeilen(1, { 0: gut }), panels: { 12: nZeilen(1, { 0: gut }) } }, ...ids)
  assert.deepEqual(zwoelfter.befunde, [], 'der zwölfte Titel zählt noch')

  // Laufen Scrollen und Warten auf Kacheln in ein Timeout, geht die Probe trotzdem weiter (die Zählung danach entscheidet).
  const egal = await lauf({ saison: nZeilen(1, { 0: gut }), panels: { 3: nZeilen(1, { 0: gut }) }, timeoutsFehlen: true }, 3)
  assert.deepEqual(egal.befunde, [])
  assert.equal(egal.protokoll.filter((z) => z.startsWith('scroll') || z.startsWith('warte auf Kachel')).length, 2, 'beide Timeouts wurden ausgelöst und abgefangen')

  // Beide Teilproben schlagen an: erst die Saison-Karte, dann „Ähnliche Titel“.
  const beide = await lauf({ saison: nZeilen(1), panels: {} }, 3)
  assert.deepEqual(beide.befunde, ['Saison-Karte: keine der ersten 1 Zeilen bekam bei Mausbewegung eine Karte', 'Ähnliche Titel: kein Panel der Stichprobe zeigte Kacheln mit Cover'])

  // Ein Titel ohne Panel bekommt weder Scroll noch Warten.
  assert.deepEqual(keinPanel.protokoll.filter((z) => z.startsWith('scroll') || z.startsWith('warte auf Kachel')), [], 'ohne Panel kein Scrollen')

  // Eine vom Kopf verdeckte Zeile bricht ab (Fehler, kein stilles Grün).
  woche(3)
  const kopf = baueSeite({ saison: nZeilen(2, { 0: gut, 1: gut }), verdeckt: ['saison:0'] })
  await assert.rejects(messeWeitere(kopf.seite), /Zeile vom Kopf verdeckt \(Punkt 50,120 trifft eine andere Fläche\)/)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('ansicht-hover-weitere.test: ok')
