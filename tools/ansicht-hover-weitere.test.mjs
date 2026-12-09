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
import { pathToFileURL } from 'node:url'

const ORT = new URL('.', import.meta.url).pathname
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

/**
 * Attrappe. `saison`: Karten-Modelle der Zeilen auf der Saison-Seite; `panels`: id → Modelle der Kacheln im Panel (fehlt = kein Panel);
 * `verdeckt`: Zeilen (Name:Index), deren Zeigerpunkt der Kopf verdeckt.
 */
function baueSeite({ saison = [], panels = {}, verdeckt = [] }) {
  const protokoll = []
  let ort = ''
  let stufe = 'weg'
  let aktiv = null // Modell der Zeile unter dem Zeiger
  let liste = []
  let verlassen = null // Modell der Zeile, die der Zeiger zuletzt verlassen hat
  const zeilenVon = () => (ort === 'saison' ? saison : (panels[ort.replace('datenbank?t=', '')] ?? []))
  const zeile = (i) => ({
    boundingBox: async () => ({ x: 10, y: 100 + i * 50, width: 200, height: 40 }),
    evaluate: async (fn, p) => {
      if ('ruhe' in p) return undefined
      return !verdeckt.includes(`${ort}:${i}`)
    },
  })
  const seite = {
    goto: async (url, opt) => {
      if (url === 'about:blank') return
      ort = url.replace('http://ak.test/#/', '')
      protokoll.push(`goto ${ort} ${opt?.waitUntil}`)
    },
    waitForTimeout: async (ms) => {
      if (ms === 40) stufe = 'frueh'
    },
    mouse: {
      move: async (x, y) => {
        if (x === 2) {
          verlassen = aktiv
          aktiv = null
          stufe = 'weg'
          return
        }
        const i = Math.round((y - 120) / 50)
        liste = zeilenVon()
        aktiv = liste[i]
        protokoll.push(`zeiger ${ort} zeile ${i} bei ${x},${y}`)
        stufe = 'drauf'
      },
    },
    locator: (wahl) => {
      if (wahl === KARTE) {
        return {
          count: async () => (stufe === 'frueh' ? Number(aktiv.zuFrueh) : stufe === 'weg' ? Number(Boolean(verlassen?.bleibt)) : 0),
          first: () => ({
            waitFor: async (o) => {
              assert.deepEqual(o, { state: 'visible', timeout: 600 }, 'Frist 600 ms')
              if (!aktiv.steht) throw new Error('Timeout')
            },
          }),
        }
      }
      if (wahl === SAISON || wahl === PANEL_ZEILEN) {
        return { count: async () => zeilenVon().length, nth: (i) => zeile(i), first: () => ({ waitFor: async () => {} }) }
      }
      if (wahl === '[data-panel]') {
        return {
          count: async () => (panels[ort.replace('datenbank?t=', '')] ? 1 : 0),
          getByText: () => ({ first: () => ({ scrollIntoViewIfNeeded: async () => {} }) }),
          locator: (s) => {
            assert.equal(s, 'button[data-hover-zeile]')
            return { count: async () => zeilenVon().length }
          },
        }
      }
      throw new Error(`unerwartete Wahl ${wahl}`)
    },
  }
  return { seite, protokoll }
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
  assert.deepEqual(heil.protokoll.filter((z) => z.startsWith('goto')), ['goto saison networkidle', 'goto datenbank?t=2 networkidle', 'goto datenbank?t=3 networkidle'], 'Titel ohne Cover entfallen, bei der ersten Kachel-Seite ist Schluss')
  assert.ok(heil.protokoll.includes('zeiger saison zeile 0 bei 50,120'), 'Zeiger 40 px in die Zeile (Mitte, höchstens 40), mittig in der Höhe')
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

  // Eine vom Kopf verdeckte Zeile bricht ab (Fehler, kein stilles Grün).
  woche(3)
  const kopf = baueSeite({ saison: nZeilen(2, { 0: gut, 1: gut }), verdeckt: ['saison:0'] })
  await assert.rejects(messeWeitere(kopf.seite), /Zeile vom Kopf verdeckt \(Punkt 50,120 trifft eine andere Fläche\)/)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('ansicht-hover-weitere.test: ok')
