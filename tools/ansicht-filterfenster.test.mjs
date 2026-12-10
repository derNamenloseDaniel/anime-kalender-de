/**
 * Test für tools/ansicht-filterfenster.mjs (Zusicherungen für das offene Filterfenster am Handy): `pruefeFilterfenster` läuft gegen eine Seiten-Attrappe
 * ohne Browser. Die Attrappe beantwortet die vier Messungen im Browser (`messeFenster`, `messeKleben`, `messeS5`, `messeChips`) nach Funktionsname aus
 * festen Messwerten; geprüft wird die Auswertung im Werkzeug: Breiten × Routen, Schwellen (genau auf und knapp neben der Grenze), Texte, Reihenfolge,
 * Messungsliste. Die Regeln aus den Nachbarmodulen (Abstände, S5, Chipzeile) testen deren eigene Tests; hier zählt, dass sie angeschlossen sind.
 */
import assert from 'node:assert/strict'
import { pruefeFilterfenster } from './ansicht-filterfenster.mjs'

const BREITEN = [320, 375, 393, 440]
const VIELE = 'http://ak.test/#/datenbank?q=One%20Piece&p=crunchyroll&xp=tv,netflix&xrt=disc,ova&xg=Ecchi,Horror&xkw=Cartoon&st=airing'

const fenster = () => ({
  links: 0,
  rechts: 0,
  hoehe: 800,
  ueberbreite: 0,
  kasten: 0,
  scrollerUeberFuss: 0,
  scrollerUeberRand: 0,
  suche: 44,
  chipX: 12,
  chips: [{ text: 'Neu', h: 44, ok: true }],
  mehrHit: [44],
  fussUnten: 0,
})
const kleben = () => ({ fussUnten: 0.5 })
const s5 = () => ({ hintergruende: ['rgba(0, 0, 0, 0)'], grund: 'rgb(1, 1, 1)', datenbank: true, streambarDa: true, streambarHoehe: 44, plattformZahlSichtbar: true, plattformName: 'Crunchyroll 12 Titel', schalterImFenster: false })
const chips = () => ({ da: true, anzahl: 2, namen: ['Netflix ausgeschlossen, entfernen', 'Suche zurücksetzen'], flaeche: [44, 44], seitenUeberbreite: 0, reihen: 1, scrollbar: true, mobil: true })

/** Seiten-Attrappe; `werte({ breite, route })` darf `{ m, k, s5, chips }` teilweise überschreiben. */
function baueSeite(werte = () => ({})) {
  const protokoll = []
  let breite = 0
  let route = ''
  const seite = {
    setViewportSize: async (g) => {
      breite = g.width
      protokoll.push(`viewport ${g.width}x${g.height}`)
    },
    goto: async (url, opt) => {
      if (url === 'about:blank') return void protokoll.push('goto about:blank')
      route = url.startsWith('http://ak.test/#/woche') ? 'woche' : 'datenbank'
      protokoll.push(`goto ${url} ${opt?.waitUntil}`)
    },
    locator: (wahl) => ({
      first: () => ({ click: async () => protokoll.push(`klick ${wahl}`) }),
      waitFor: async (o) => protokoll.push(`warte auf ${wahl} ${o.state}`),
    }),
    waitForTimeout: async (ms) => protokoll.push(`warte ${ms}`),
    evaluate: async (fn, arg) => {
      const w = werte({ breite, route })
      protokoll.push(`messung ${fn.name} ${route} ${breite}${arg === undefined ? '' : ' arg=' + arg}`)
      if (fn.name === 'messeFenster') return { ...fenster(), ...w.m }
      if (fn.name === 'messeKleben') return { ...kleben(), ...w.k }
      if (fn.name === 'messeS5') return { ...s5(), datenbank: arg, ...w.s5 }
      if (fn.name === 'messeChips') return { ...chips(), ...w.chips }
      throw new Error(`unbekannte Messung ${fn.name}`)
    },
  }
  return { seite, protokoll }
}

// Heil.
const heil = baueSeite()
const r = await pruefeFilterfenster(heil.seite)
assert.deepEqual(r.abweichungen, [], 'heil: keine Abweichung')
assert.equal(r.messungen.length, 8, '4 Breiten × 2 Routen')
assert.deepEqual(r.messungen.map((m) => `${m.breite} ${m.route}`), BREITEN.flatMap((b) => [`${b} woche`, `${b} datenbank`]))
assert.equal(r.messungen[0].hoehe, 800, 'Messung enthält die Fensterwerte')
assert.equal(r.messungen[0].fussUnten, 0.5, 'und den Kleben-Wert (überschreibt den Fensterwert 0)')
assert.deepEqual(heil.protokoll.filter((z) => z.startsWith('viewport')), BREITEN.map((b) => `viewport ${b}x800`))
assert.deepEqual(
  heil.protokoll.slice(0, 18),
  [
    'viewport 320x800',
    'goto about:blank',
    'goto http://ak.test/#/woche networkidle',
    'klick button[aria-controls="ak-filter"]',
    'warte auf #ak-filter visible',
    'warte 1500',
    'messung messeFenster woche 320',
    'messung messeKleben woche 320',
    'messung messeS5 woche 320 arg=false',
    'goto about:blank',
    'goto http://ak.test/#/datenbank networkidle',
    'klick button[aria-controls="ak-filter"]',
    'warte auf #ak-filter visible',
    'warte 1500',
    'messung messeFenster datenbank 320',
    'messung messeKleben datenbank 320',
    'messung messeS5 datenbank 320 arg=true',
    'goto about:blank',
  ],
  'Reihenfolge je Route; S5 bekommt „Datenbank?“',
)
assert.ok(heil.protokoll.includes('messung messeS5 datenbank 320 arg=true'))
assert.equal(heil.protokoll.filter((z) => z === `goto ${VIELE} networkidle`).length, 4, 'zehn Filter auf einmal: je Breite einmal, mit genau dieser Adresse')
assert.deepEqual(heil.protokoll.slice(18, 22), [`goto ${VIELE} networkidle`, 'warte 1500', 'messung messeChips datenbank 320', 'viewport 375x800'], 'danach die Chipzeile mit zehn Filtern, dann die nächste Breite')
assert.equal(heil.protokoll.filter((z) => z.startsWith('messung messeChips')).length, 4)

// Jede Zusicherung einzeln, an der Grenze und knapp darüber; je Aufruf nur eine Breite/Route weicht ab.
const einzeln = async (m, k, s5w, chipsW) => {
  const s = baueSeite(({ breite, route }) => (breite === 375 && route === 'datenbank' ? { m, k, s5: s5w, chips: chipsW } : {}))
  return (await pruefeFilterfenster(s.seite)).abweichungen
}
const WO = 'datenbank 375 px'
assert.deepEqual(await einzeln({ links: 0.5, rechts: -0.5 }), [], 'bündig bis 0,5 px')
assert.deepEqual(await einzeln({ links: -0.6 }), [`${WO}: Fenster nicht bündig (links -0.6, rechts 0)`], 'links zählt im Betrag')
assert.deepEqual(await einzeln({ links: 0.6 }), [`${WO}: Fenster nicht bündig (links 0.6, rechts 0)`])
assert.deepEqual(await einzeln({ rechts: -0.6 }), [`${WO}: Fenster nicht bündig (links 0, rechts -0.6)`], 'rechts zählt im Betrag')
assert.deepEqual(await einzeln({ kasten: 2 }), [`${WO}: 2 verschachtelte Rahmen im Fenster`])
assert.deepEqual(await einzeln({ scrollerUeberFuss: 3 }), [`${WO}: Scroller reicht über die Oberkante des Fußes (3 px)`], 'Abstandsregel angeschlossen')
assert.deepEqual(await einzeln({ suche: 40 }), [], 'Suchfeld 40 px genügt')
assert.deepEqual(await einzeln({ suche: 39 }), [`${WO}: Suchfeld unter 40 px (39)`])
assert.deepEqual(await einzeln({ chipX: 13 }), [], 'erster Chip bei x 13 ok')
assert.deepEqual(await einzeln({ chipX: 13.5 }), [`${WO}: erster Schnell-Chip bei x 14 (soll ≤ 13)`])
assert.deepEqual(await einzeln({ chips: [], chipX: undefined }), [`${WO}: keine Schnell-Chips gefunden`])
assert.deepEqual(await einzeln({ chips: [{ text: 'A', h: 44, ok: true }, { text: 'Q', h: 43, ok: true }] }), [`${WO}: Chip „Q" Höhe 43, Treffer 20 px über der Mitte ok`])
assert.deepEqual(await einzeln({ chips: [{ text: 'V', h: 44, ok: false }] }), [`${WO}: Chip „V" Höhe 44, Treffer 20 px über der Mitte verfehlt`])
assert.deepEqual(await einzeln({ chips: [{ text: 'G', h: 45, ok: true }] }), [`${WO}: Chip „G" Höhe 45, Treffer 20 px über der Mitte ok`], 'auch zu hoch ist falsch')
assert.deepEqual(await einzeln({ mehrHit: [44, 44] }), [], 'mehr-Filter 44 px ok')
assert.deepEqual(await einzeln({ mehrHit: [44, 43] }), [`${WO}: „mehr Filter" Trefferfläche unter 44 px (44/43)`])
assert.deepEqual(await einzeln({}, { fussUnten: 1 }), [], 'Fuß 1 px über dem Rand ok')
assert.deepEqual(await einzeln({}, { fussUnten: 1.5 }), [`${WO}: Fuß nicht am Fensterrand (2 / 0 px)`], 'Fuß nach dem Scrollen zu hoch')
assert.deepEqual(await einzeln({ fussUnten: -1 }), [], 'Fuß ohne Scrollen 1 px unter dem Rand ok')
assert.deepEqual(await einzeln({ fussUnten: -1.5 }), [`${WO}: Fuß nicht am Fensterrand (1 / -1 px)`], 'Fuß ohne Scrollen zu tief')
assert.deepEqual(await einzeln({ ueberbreite: 2 }), [`${WO}: Fenster scrollt waagerecht (2 px)`])
assert.deepEqual(await einzeln({}, {}, { hintergruende: ['rgb(9, 9, 9)'] }), [`${WO}: Schnellfläche hat eigene Farbe (rgb(9, 9, 9)), soll einfarbig wie das Fenster sein`], 'S5-Regel angeschlossen')
assert.deepEqual(await einzeln({}, {}, {}, { da: false }), [`datenbank 375 px, viele Filter: keine Chipzeile für die gesetzten Filter`], 'Chipregel angeschlossen, Schlimmstfall-Adresse')

// Reihenfolge innerhalb einer Route: Fenster-Abweichung vor S5-Abweichung.
assert.deepEqual(await einzeln({ suche: 30 }, {}, { hintergruende: ['rgb(9, 9, 9)'] }), [`${WO}: Suchfeld unter 40 px (30)`, `${WO}: Schnellfläche hat eigene Farbe (rgb(9, 9, 9)), soll einfarbig wie das Fenster sein`])

// Reihenfolge: je Breite erst Woche, dann Datenbank, dann die Chipzeile; Abweichungen in zwei Breiten landen unter ihrer Breite.
const zwei = baueSeite(({ breite, route }) => (route === 'woche' && breite === 320 ? { m: { suche: 30 } } : breite === 440 && route === 'datenbank' ? { m: { ueberbreite: 1 } } : {}))
assert.deepEqual((await pruefeFilterfenster(zwei.seite)).abweichungen, ['woche 320 px: Suchfeld unter 40 px (30)', 'datenbank 440 px: Fenster scrollt waagerecht (1 px)'])
console.log('ansicht-filterfenster.test: ok')
