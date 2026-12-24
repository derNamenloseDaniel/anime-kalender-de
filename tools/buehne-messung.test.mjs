/**
 * Prüft die Messfunktionen der Bühne (`buehne-messung.mjs`) mit einer Attrappen-Seite ohne Browser:
 * zu kleines Tippziel und zu schwacher Kontrast werden gemeldet, ein verstecktes Eingabefeld in einem Etikett und
 * deaktivierte Bedienelemente nicht.
 */
import assert from 'node:assert/strict'
import { kontrastImRahmen, MIN_TIPPZIEL, reiterImRahmen, tippzieleImRahmen } from './buehne-messung.mjs'

const GRUND = 'rgb(255, 255, 255)'

/** Ein Attrappen-Element; `marken` sind die Selektor-Teile, auf die `closest` anspricht (z. B. `:disabled`). */
function el(tagName, mehr = {}) {
  const e = { tagName, parentElement: null, marken: [], breite: 100, hoehe: 44, links: 0, oben: 0, text: '', farbe: 'rgb(0, 0, 0)', hg: 'rgba(0, 0, 0, 0)', ...mehr }
  e.getAttribute = () => null
  e.scrollIntoView = () => { e.imBild = true }
  e.contains = (k) => { for (; k; k = k.parentElement) if (k === e) return true; return false }
  e.textContent = e.text
  e.getBoundingClientRect = () => ({ width: e.breite, height: e.hoehe, left: e.links, top: e.oben, right: e.links + e.breite, bottom: e.oben + e.hoehe })
  e.closest = (sel) => {
    for (let k = e; k; k = k.parentElement) if (k.tagName.toLowerCase() === sel || k.marken.some((m) => sel.includes(m))) return k
    return null
  }
  return e
}
const kind = (eltern, k) => {
  k.parentElement = eltern
  return k
}

function stilVon(e) {
  return { display: 'block', visibility: 'visible', backgroundImage: 'none', backgroundColor: e.hg, color: e.farbe, opacity: '1', fontSize: '14px', fontWeight: '400', webkitTextFillColor: e.farbe }
}

/* `trifft`: Welche Elemente die Prüfpunkte treffen; ohne Angabe trifft kein Punkt etwas (nur die Elementbox zählt). */
function tippziele(ziele, trifft = () => null) {
  globalThis.document = { querySelectorAll: () => ziele, elementFromPoint: trifft }
  globalThis.getComputedStyle = stilVon
  return tippzieleImRahmen(MIN_TIPPZIEL)
}

const zahlen = (css) => (css === '#fff' ? [255, 255, 255] : css === '#000' ? [0, 0, 0] : css.match(/\d+/g).map(Number))
function kontrast(texte) {
  let fuell = [255, 255, 255]
  const stift = {
    set fillStyle(css) {
      this.aktuell = css
    },
    clearRect() {},
    fillRect() {
      if (this.aktuell.startsWith('rgba(0, 0, 0, 0)')) return
      fuell = zahlen(this.aktuell).slice(0, 3)
    },
    getImageData: () => ({ data: [...fuell, 255] }),
  }
  const liste = texte.map((t) => ({ nodeType: 3, textContent: t.text, parentElement: t }))
  globalThis.NodeFilter = { SHOW_TEXT: 4 }
  globalThis.document = {
    body: {},
    documentElement: { classList: { contains: () => false } },
    createElement: () => ({ getContext: () => stift }),
    querySelectorAll: () => [],
    createTreeWalker: () => ({ nodeNum: 0, nextNode() { return liste[this.nodeNum++] ?? null } }),
  }
  globalThis.getComputedStyle = stilVon
  return kontrastImRahmen()
}
const text = (mehr = {}) => el('SPAN', { text: 'Hallo', hg: GRUND, ...mehr })
const SCHWACH = 'rgb(200, 200, 200)'

// Tippziele
assert.equal(tippziele([el('BUTTON', { breite: 30, hoehe: 20 })]).length, 1, 'kleiner Knopf wird gemeldet')
assert.equal(tippziele([el('BUTTON', { breite: 44, hoehe: 44 })]).length, 0, 'ausreichender Knopf ist ok')
assert.equal(tippziele([el('BUTTON', { breite: 44, hoehe: 43 })]).length, 1, 'ein Pixel zu niedrig: gemeldet')
assert.equal(tippziele([el('BUTTON', { breite: 30, hoehe: 44 })]).length, 1, 'zu schmal, aber hoch genug: gemeldet')
assert.equal(tippziele([el('BUTTON', { breite: MIN_TIPPZIEL, hoehe: MIN_TIPPZIEL })]).length, 0, 'genau auf der Grenze: ok')
/* Wirksame Trefferfläche: Die Erweiterung (`::after`) gehört zum Knopf, ein Nachbar nicht; gezählt wird die zusammenhängende Strecke durch die Mitte. */
const knopf20 = el('BUTTON', { breite: 93, hoehe: 20 })
const nachbar = el('BUTTON', { breite: 93, hoehe: 20 })
assert.equal(tippziele([knopf20], () => knopf20).length, 0, 'Knopf 20 px mit 44-px-Erweiterung: ok')
assert.equal(tippziele([knopf20], (x, y) => (y >= -12 && y < 10 ? knopf20 : nachbar)).length, 1, 'ein Ende trifft den Nachbarn: gemeldet')
assert.equal(tippziele([knopf20], () => null).length, 1, 'Punkte treffen nichts: gemeldet')
assert.deepEqual(tippziele([knopf20], (x, y) => (y >= -12 && y < 10 ? knopf20 : nachbar)), [{ schluessel: 'button „“', w: 93, h: 22 }], 'gemeldet mit der getroffenen Strecke')
const schmal = el('BUTTON', { breite: 30, hoehe: 44 })
assert.equal(tippziele([schmal], () => schmal).length, 0, 'schmal, Erweiterung in der Breite: ok')
/* Außerhalb des Fensters (Punkt trifft nichts) wird erst ins Bild gerollt und dann gemessen. */
const unten = el('BUTTON', { breite: 93, hoehe: 20 })
assert.equal(tippziele([unten], () => (unten.imBild ? unten : null)).length, 0, 'unterhalb des Fensters: nach dem Einrollen wirksam 44 px')
assert.equal(unten.imBild, true, 'eingerollt')
const etikett = el('LABEL', { breite: 120, hoehe: 44 })
assert.equal(tippziele([kind(etikett, el('INPUT', { breite: 1, hoehe: 1 }))]).length, 0, 'verstecktes Feld im 44-px-Etikett: ok')
assert.equal(tippziele([el('INPUT', { breite: 1, hoehe: 1 })]).length, 1, 'verstecktes Feld ohne Etikett: gemeldet')
const flach = el('LABEL', { breite: 120, hoehe: 20 })
assert.equal(tippziele([kind(flach, el('INPUT', { breite: 1, hoehe: 1 }))]).length, 1, 'zu flaches Etikett: gemeldet')
assert.equal(tippziele([el('BUTTON', { breite: 16, hoehe: 52, marken: ['[aria-disabled="true"]'] })]).length, 0, 'deaktivierter kleiner Knopf (aria-disabled): nicht gemeldet')
assert.equal(tippziele([el('BUTTON', { breite: 16, hoehe: 52, marken: [] })]).length, 1, 'gleicher Knopf aktiv: gemeldet')

/* Außermittige Flächen: Box mit Mitte bei y = 10 bzw. x = 15, getroffen wird das halboffene Rechteck [von, bis). */
const flaeche = (e, [x0, x1], [y0, y1]) => (x, y) => (x >= x0 && x < x1 && y >= y0 && y < y1 ? e : null)
const tief = el('BUTTON', { breite: 93, hoehe: 20 })
const hochKurz = (y) => tippziele([tief], flaeche(tief, [0, 93], y)).map((f) => f.h)
assert.deepEqual(hochKurz([0, 44]), [], 'nur nach unten erweitert auf 44: ok')
assert.deepEqual(hochKurz([-24, 20]), [], 'nur nach oben erweitert auf 44: ok')
assert.deepEqual(hochKurz([0, 43]), [43], 'nur nach unten auf 43: gemeldet mit der getroffenen Höhe')
assert.deepEqual(hochKurz([-23, 20]), [43], 'nur nach oben auf 43: gemeldet')
assert.deepEqual(hochKurz([5, 17]), [20], 'Mitte teils verdeckt: nie kleiner als die Box gemeldet')
const luecke = (x, y) => ((y >= -15 && y < 3) || (y >= 8 && y < 35) ? tief : null)
assert.deepEqual(tippziele([tief], luecke).map((f) => f.h), [27], 'Lücke von 5 px in der Fläche: nur die zusammenhängende Strecke zählt')
const eng = el('BUTTON', { breite: 30, hoehe: 44 })
const breit = (x) => tippziele([eng], flaeche(eng, x, [0, 44])).map((f) => f.w)
assert.deepEqual(breit([0, 44]), [], 'nur nach rechts erweitert auf 44: ok')
assert.deepEqual(breit([-14, 30]), [], 'nur nach links erweitert auf 44: ok')
assert.deepEqual(breit([0, 43]), [43], 'nur nach rechts auf 43: gemeldet')
assert.deepEqual(breit([-13, 30]), [43], 'nur nach links auf 43: gemeldet')
/* Chromium trifft für y alles, was die Pixelzeile [y, y+1) schneidet: Bei gebrochener Mitte (21 px hoch) darf kein Pixel dazukommen. */
const krumm = el('BUTTON', { breite: 93, hoehe: 21 })
const pixel = (bis) => (x, y) => (y + 1 > 0 && y < bis ? krumm : null)
assert.deepEqual(tippziele([krumm], pixel(43)).map((f) => f.h), [43], 'Pixelmodell, 43 bei gebrochener Mitte: gemeldet')
assert.deepEqual(tippziele([krumm], pixel(44)), [], 'Pixelmodell, 44: ok')
/* Gebrochene Position (Kette von PR 7963: ein 20-px-Knopf auf der Grundlinie maß 21 px): Der angeschnittene Rest zählt nicht mit. */
const versetzt = (mehr, [x, y]) => {
  const e = el('BUTTON', mehr)
  const [l, o] = [e.links, e.oben]
  return tippziele([e], (px, py) => (px + 1 > l && px < l + x && py + 1 > o && py < o + y ? e : null)).map((f) => [f.w, f.h])
}
assert.deepEqual(versetzt({ breite: 93, hoehe: 43, oben: 0.5 }, [93, 43]), [[93, 43]], '43 px auf halber Position: gemeldet')
assert.deepEqual(versetzt({ breite: 43, hoehe: 93, links: 0.5 }, [43, 93]), [[43, 93]], '43 px breit auf halber Position: gemeldet')
assert.deepEqual(versetzt({ breite: 93, hoehe: 20, oben: 0.75 }, [93, 43]), [[93, 43]], 'Erweiterung auf 43 bei gebrochener Position: gemeldet')
assert.deepEqual(versetzt({ breite: 93, hoehe: 20, oben: 0.75 }, [93, 44]), [], 'Erweiterung auf 44 bei gebrochener Position: ok')

/* `::after` mit eigenen Rändern (Kopfzeile am Tablet: Box 39 px bei y 14,5, Fläche 12–56): Der Rest kommt aus der Fläche, nicht aus der Box. */
const mitFlaeche = (mehr, after, sichtbar) => {
  const e = el('BUTTON', mehr)
  globalThis.document = { querySelectorAll: () => [e], elementFromPoint: (x, y) => (sichtbar(x, y) ? e : null) }
  globalThis.getComputedStyle = (k, pseudo) => (pseudo ? { content: '""', position: 'absolute', transform: 'none', left: '0px', top: '0px', ...after } : { ...stilVon(k), borderLeftWidth: '0px', borderTopWidth: '0px' })
  return tippzieleImRahmen(MIN_TIPPZIEL).map((f) => [f.w, f.h])
}
const zeilen44 = (x, y) => y + 1 > 12 && y < 56
assert.deepEqual(mitFlaeche({ breite: 93, hoehe: 39, oben: 14.5 }, { top: '-2.5px', width: '93px', height: '44px' }, zeilen44), [], 'Fläche 44 px über halbem Pixel: ok')
assert.deepEqual(mitFlaeche({ breite: 93, hoehe: 39, oben: 14.5 }, { top: '-2.5px', width: '93px', height: '43px' }, (x, y) => y + 1 > 12 && y < 55), [[93, 43]], 'Fläche 43 px: gemeldet')
assert.deepEqual(mitFlaeche({ breite: 39, hoehe: 93, links: 14.5 }, { left: '-2.5px', width: '44px', height: '93px' }, (x) => x + 1 > 12 && x < 56), [], 'dasselbe in der Breite: ok')
const rahmen = (k, pseudo) => (pseudo ? { content: '""', position: 'absolute', transform: 'none', left: '-0.5px', top: '-3px', width: '93px', height: '44px' } : { ...stilVon(k), borderLeftWidth: '0.5px', borderTopWidth: '0.5px' })
const mitRand = el('BUTTON', { breite: 93, hoehe: 39, oben: 14.5 })
globalThis.document = { querySelectorAll: () => [mitRand], elementFromPoint: (x, y) => (zeilen44(x, y) ? mitRand : null) }
globalThis.getComputedStyle = rahmen
assert.deepEqual(tippzieleImRahmen(MIN_TIPPZIEL), [], '`top` zählt ab der Innenkante (halber Pixel Rand)')
/* Ein `::after` ohne Inhalt erzeugt keine Fläche; seine Maße dürfen den Rest nicht verschieben. */
assert.deepEqual(mitFlaeche({ breite: 93, hoehe: 39, oben: 14.5 }, { content: 'none', top: '-2.5px', width: '93px', height: '44px' }, zeilen44), [[93, 43]], '`content: none`: gerechnet wird die Box')

/* Hinter einem offenen Dialog wird nicht gemessen; ein unsichtbarer Dialog zählt nicht. */
const imDialog = el('BUTTON', { breite: 20, hoehe: 20, text: 'drin' })
const dahinter = el('BUTTON', { breite: 20, hoehe: 20, text: 'dahinter' })
const dialoge = (liste) => {
  globalThis.document = { querySelector: () => liste[0] ?? null, querySelectorAll: (s) => (s.includes('aria-modal') ? liste : [dahinter]), elementFromPoint: () => null }
  globalThis.getComputedStyle = (k) => ({ ...stilVon(k), visibility: k.versteckt ? 'hidden' : 'visible' })
  return tippzieleImRahmen(MIN_TIPPZIEL).map((f) => f.schluessel)
}
const dialog = (mehr) => ({ ...el('DIV', mehr), querySelectorAll: () => [imDialog] })
assert.deepEqual(dialoge([dialog()]), ['button „drin“'], 'offener Dialog: nur sein Inhalt')
assert.deepEqual(dialoge([dialog({ breite: 0 })]), ['button „dahinter“'], 'Dialog ohne Breite: die Seite')
assert.deepEqual(dialoge([dialog({ versteckt: true })]), ['button „dahinter“'], 'versteckter Dialog: die Seite')
assert.deepEqual(dialoge([]), ['button „dahinter“'], 'kein Dialog')

/* Die begründeten Kleinmaße werden benannt. */
const artVon = (mehr, breite = 320) => {
  globalThis.innerWidth = breite
  const e = el('BUTTON', { breite: 20, hoehe: 20 })
  e.matches = (s) => mehr.matches === s
  e.closest = (s) => (mehr.closest === s ? e : null)
  return tippziele([e])[0].art
}
assert.equal(artVon({ matches: '[data-monatscover]' }), 'monatscover')
assert.equal(artVon({ matches: '.ak-tz-chip' }), 'chip')
assert.equal(artVon({ closest: '.ak-tz-spalte' }), 'spalte')
assert.equal(artVon({ closest: '.ak-tz-reihe' }), 'reihe')
assert.equal(artVon({ matches: '.ak-tz-aktionen > :first-child' }, 363), 'aktion-eng')
assert.equal(artVon({ matches: '.ak-tz-aktionen > :first-child' }, 364), undefined, 'ab 364 px gelten 44')
assert.equal(artVon({}), undefined)

// Kontrast
assert.equal(kontrast([text({ farbe: SCHWACH })]).length, 1, 'schwacher Text wird gemeldet')
assert.equal(kontrast([text()]).length, 0, 'schwarz auf weiß ist ok')
for (const marke of [':disabled', '[aria-disabled="true"]', '[data-zustand="aus"]']) {
  const aus = el('DIV', { marken: [marke], hg: GRUND })
  assert.equal(kontrast([kind(aus, text({ farbe: SCHWACH }))]).length, 0, `deaktiviert (${marke}): nicht gemeldet`)
}
const wach = el('DIV', { marken: [], hg: GRUND })
assert.equal(kontrast([kind(wach, text({ farbe: SCHWACH }))]).length, 1, 'aktiver Nachbar: weiter gemeldet')

/* Reiter auf dem Kartenrand (11.12.2026): mittig, 16 px zu den Ecken, überdeckt nichts. Rechtecke als [links, oben, rechts, unten]. */
const kasten = (name, [l, o, r, u], mehr = {}) => ({ tagName: name, textContent: mehr.text ?? '', getBoundingClientRect: () => ({ left: l, top: o, right: r, bottom: u, width: r - l, height: u - o }), ...mehr })
function reiter(rect, inhalt = [], karte = [0, 100, 318, 160]) {
  const k = kasten('LI', karte, { querySelectorAll: () => inhalt })
  const r = kasten('SPAN', rect, { text: ' Heute ', parentElement: k })
  globalThis.document = { querySelectorAll: () => [r] }
  globalThis.innerWidth = 360
  return reiterImRahmen().map((f) => f.schluessel)
}
const titel = kasten('B', [86, 109, 200, 125], { text: 'Dragon Ball' })
assert.deepEqual(reiter([134, 90.2, 184, 108.2], [titel]), [], 'mittig, frei, 0,8 px über dem Titel: ok')
assert.deepEqual(reiter([134, 90, 184, 110.5], [titel]), ['„Heute“ überdeckt b „Dragon Ball“'], 'Reiter reicht in die Titelzeile: gemeldet')
assert.deepEqual(reiter([150, 90, 200, 108], [titel]), ['„Heute“ nicht mittig'], 'zur Seite verschoben: gemeldet')
assert.deepEqual(reiter([4, 90, 54, 108], [], [0, 100, 58, 160]), ['„Heute“ zu nah an der Kartenecke'], 'mittig, aber Karte zu schmal für die Rundung: gemeldet')
assert.deepEqual(reiter([-5, 90, 45, 108], [], [-5, 100, 45, 160]).includes('„Heute“ ragt aus dem Fenster'), true, 'links aus dem Fenster: gemeldet')
globalThis.document = { querySelectorAll: () => [] }
assert.deepEqual(reiterImRahmen(), [], 'ohne Reiter nichts')

console.log('ok  buehne-messung: 31 Tippziel-Fälle, 6 Kontrast-Fälle (inkl. versteckte Felder, deaktivierte Elemente), 6 Reiter-Fälle')
