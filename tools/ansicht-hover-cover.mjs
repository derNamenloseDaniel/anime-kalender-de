/**
 * Cover-Vorschau beim Zeigen auf eine Listenzeile der Woche (Im Handel, Im Fernsehen; 14.10.2026), gemessen in der gebauten App:
 * - Maus: kein Bild vor dem Zeigen; die Vorschau steht nach der Frist (`VORSCHAU_FRIST_MS` = 150), spätestens nach 600 ms,
 *   und nicht schon nach 100 ms; ihr Bild wird erst dann angefordert; Zeile und Liste bewegen sich nicht (kein Layout-Sprung);
 *   beim Verlassen verschwindet sie.
 * - Rollen (scroll) oder Fensterwechsel (blur) nach dem Zeigen, vor Ablauf der Frist: keine Vorschau, kein Bildabruf.
 * - Verdecken des Tabs (visibilitychange mit document.hidden) ebenso.
 * - Aufräumen: nach Zeigen und Verlassen hängt kein scroll-/blur-/visibilitychange-Listener mehr am Fenster;
 *   Ansicht wechseln während der Frist lässt keinen Timer zurück.
 * - Touch: eine Zeigerberührung der Art `touch` lässt keine Vorschau entstehen und fordert kein Bild an.
 * Zeilen mit Cover tragen `data-hover-zeile`; die Prüfung probiert die ersten acht und meldet, wenn keine eine Vorschau bekommt.
 * - Je Ansicht (Im Handel, Im Fernsehen; `ansicht-hover-cover-zeilen.mjs`): die Vorschau zeigt das Cover des Titels der Zeile
 *   und liegt neben Zeiger und Zeile im sichtbaren Bereich, auch am rechten und unteren Fensterrand.
 */
import { messeAnsichten } from './ansicht-hover-cover-zeilen.mjs'
import { messeWeitere } from './ansicht-hover-weitere.mjs'
import { verdeckung, zeileMittig } from './zeile-mittig.mjs'

const FRIST_MIN_MS = 100
const FRIST_MAX_MS = 600
const FRIST_MS = 150 // = VORSCHAU_FRIST_MS; erkennt den Timer der Vorschau unter den übrigen
const ZEILEN = '[data-hover-zeile]'

/** Fordert ein Bild an: nur Anfragen an fremde Hosts (Cover), nicht die App selbst. Läuft in Node. */
function bilderZaehler(seite) {
  const urls = []
  seite.on('request', (r) => {
    if (r.resourceType() === 'image' && new URL(r.url()).hostname !== 'ak.test') urls.push(r.url())
  })
  return urls
}

/**
 * Quelltext des Vergleichs-Workers: stellt beim Eintreffen der Frist einen Timer und meldet dessen Verspätung zurück.
 * Er läuft in einem eigenen Faden derselben Seite: Last des Läufers (CPU) verspätet ihn, eine Blockade des Seitenfadens nicht.
 */
export const VERGLEICHS_WORKER =
  'onmessage = (e) => { const t = performance.now(); setTimeout(() => postMessage(Math.max(0, performance.now() - t - e.data)), e.data) }'

/**
 * Messung im Browser: wartet auf die Vorschau nach dem nächsten `pointerover` und gibt Dauer, Bild und Verspätung zurück.
 * Die Dauer läuft im Seitenkontext ab dem Zeigerereignis (`performance.now()`), nicht außen. Beim Zeigerereignis stellt ein
 * dedizierter Worker (`workerQuelle`) einen Vergleichstimer mit derselben Frist; nur dessen Verspätung (`verspaetung`) gilt als
 * Läuferlast. Blockiert die App den Seitenfaden, bleibt der Worker pünktlich und die Vorschau über der Grenze. Ohne Worker
 * (Fehler, keine Antwort binnen 1500 ms) bleibt `verspaetung` leer, es wird nichts abgezogen. Kommt keine Vorschau, endet die
 * Messung nach `abbruchMs` (Vorgabe 3000) mit `null`; Tests heben die Grenze an, damit Läuferlast sie nicht reißt.
 */
export function beobachteVorschau({ fristMs, workerQuelle, marke, abbruchMs = 3000 }) {
  return new Promise((fertig) => {
    const t0 = { v: 0, verspaetung: undefined, antwort: () => {} }
    let worker = null
    try {
      worker = new Worker(URL.createObjectURL(new Blob([workerQuelle], { type: 'text/javascript' })))
      worker.onmessage = (e) => ((t0.verspaetung = e.data), t0.antwort())
      worker.onerror = () => ((worker = null), t0.antwort())
    } catch {
      worker = null
    }
    addEventListener('pointerover', () => ((t0.v ||= performance.now()), worker?.postMessage(fristMs)), { capture: true, once: true })
    window.__hoverBereit = marke
    const ende = setTimeout(() => (worker?.terminate(), fertig(null)), abbruchMs)
    new MutationObserver((_, o) => {
      const karte = document.querySelector('[data-hover-cover]')
      if (!karte) return
      o.disconnect()
      clearTimeout(ende)
      const messung = { nach: performance.now() - t0.v, bild: karte.querySelector('img')?.currentSrc ?? '' }
      const abschluss = () => (worker?.terminate(), fertig({ ...messung, verspaetung: t0.verspaetung }))
      if (!worker || t0.verspaetung !== undefined) return abschluss()
      t0.antwort = abschluss
      setTimeout(abschluss, 1500)
    }).observe(document.body, { childList: true, subtree: true })
  })
}

let messLauf = 0

/**
 * Startet `beobachteVorschau` und wartet, bis ihr Zeigerereignis-Listener steht (`window.__hoverBereit`), erst dann läuft `bewege`.
 * Ohne das Warten kann die Mausbewegung den Messstart überholen (Seitenfaden beschäftigt): das Ereignis ginge verloren und
 * der Worker bekäme nie die Frist, `verspaetung` bliebe `undefined` (Wackeln der Kette 48161688854, 08.12.2026).
 */
export async function messeVorschau(seite, optionen, bewege) {
  const marke = ++messLauf // je Lauf eine Marke: kein Zurücksetzen nötig, ein früherer Lauf auf derselben Seite täuscht keine Bereitschaft vor
  const messung = seite.evaluate(beobachteVorschau, { ...optionen, marke })
  await seite.waitForFunction((m) => window.__hoverBereit === m, marke)
  await bewege()
  return messung
}

/** Dauer bis zur Vorschau ohne die Läuferlast (Verspätung des Worker-Vergleichstimers); ohne Messwert unverändert. */
export function bereinigteDauer(nach, verspaetung) {
  return nach - (Number.isFinite(verspaetung) ? Math.max(0, verspaetung) : 0)
}

/** Rechteck der Zeile und ihrer Liste; ändert sich beim Zeigen etwas, ist es ein Layout-Sprung. Läuft im Browser. */
function lage(el) {
  const z = el.getBoundingClientRect()
  const l = el.parentElement.getBoundingClientRect()
  return [z.top, z.height, l.top, l.height].map((n) => Math.round(n * 10) / 10).join(',')
}

/** Die ersten Zeilen der Woche; die erste, die mit der Maus eine Vorschau bekommt, wird gemessen. */
async function messeMaus(seite, urls) {
  const zeilen = seite.locator(ZEILEN)
  const anzahl = Math.min(await zeilen.count(), 8)
  for (let i = 0; i < anzahl; i++) {
    const zeile = zeilen.nth(i)
    await zeileMittig(zeile)
    await seite.mouse.move(2, 2)
    const vorher = urls.length
    const davor = await zeile.evaluate(lage)
    const box = await zeile.boundingBox()
    const verdeckt = await verdeckung(zeile, box.x + Math.min(box.width / 2, 60), box.y + box.height / 2)
    if (verdeckt) throw new Error(verdeckt)
    const m = await messeVorschau(seite, { fristMs: FRIST_MS, workerQuelle: VERGLEICHS_WORKER }, () =>
      seite.mouse.move(box.x + Math.min(box.width / 2, 60), box.y + box.height / 2),
    )
    if (!m) continue
    const danach = await zeile.evaluate(lage)
    await seite.waitForTimeout(300)
    const bild = await seite.locator('[data-hover-cover] img').first().evaluate((i) => i.currentSrc)
    const angefordert = urls.slice(vorher)
    m.bild = bild
    await seite.mouse.move(2, 2)
    await seite.waitForTimeout(200)
    const bleibt = await seite.locator('[data-hover-cover]').count()
    return { ...m, sprung: davor !== danach, bildAngefordert: angefordert.some((u) => u === m.bild), bleibt }
  }
  return null
}

/** Eine Berührung der Art `touch` auf jeder der ersten Zeilen: keine Vorschau, kein neues Bild. */
async function messeTouch(seite, urls) {
  const vorher = urls.length
  const vorschauen = await seite.evaluate(async (zeilenWahl) => {
    let n = 0
    for (const zeile of [...document.querySelectorAll(zeilenWahl)].slice(0, 8)) {
      zeile.dispatchEvent(new PointerEvent('pointerover', { pointerType: 'touch', bubbles: true, clientX: 50, clientY: 50 }))
      await new Promise((r) => setTimeout(r, 300))
      n += document.querySelectorAll('[data-hover-cover]').length
    }
    return n
  }, ZEILEN)
  return { vorschauen, neueBilder: urls.length - vorher }
}

/** Läuft vor jeder Seite im Browser: führt Buch über lebende scroll/blur/visibilitychange-Listener und offene Fristen-Timer. */
function buchfuehrung(fristMs) {
  const buch = { listener: [], timer: new Set() }
  window.__hcBuch = buch
  const ART = ['scroll', 'blur', 'visibilitychange']
  const erfasst = (o) => (typeof o === 'object' && o ? !!o.capture : !!o)
  const add = EventTarget.prototype.addEventListener
  const remove = EventTarget.prototype.removeEventListener
  const gleich = (a, b) => a.ziel === b.ziel && a.art === b.art && a.fn === b.fn && a.capture === b.capture
  EventTarget.prototype.addEventListener = function (art, fn, o) {
    const eintrag = { ziel: this, art, fn, capture: erfasst(o) }
    if (ART.includes(art) && !buch.listener.some((e) => gleich(e, eintrag))) buch.listener.push(eintrag)
    return add.call(this, art, fn, o)
  }
  EventTarget.prototype.removeEventListener = function (art, fn, o) {
    const eintrag = { ziel: this, art, fn, capture: erfasst(o) }
    buch.listener = buch.listener.filter((e) => !gleich(e, eintrag))
    return remove.call(this, art, fn, o)
  }
  const setze = window.setTimeout
  const loesche = window.clearTimeout
  window.setTimeout = (fn, ms, ...rest) => {
    const id = setze(() => {
      buch.timer.delete(id)
      fn(...rest)
    }, ms)
    if (ms === fristMs) buch.timer.add(id)
    return id
  }
  window.clearTimeout = (id) => {
    buch.timer.delete(id)
    return loesche(id)
  }
}

/** Lebende Listener je Art (Browser). */
function listenerJeArt() {
  const n = { scroll: 0, blur: 0, visibilitychange: 0 }
  for (const e of window.__hcBuch.listener) n[e.art]++
  return n
}

/** Zeigen und Verlassen: danach hängt nichts mehr am Fenster. */
async function messeAufraeumen(seite) {
  const zeile = seite.locator(ZEILEN).first()
  await zeileMittig(zeile)
  await seite.mouse.move(2, 2)
  await seite.waitForTimeout(200)
  const vorher = await seite.evaluate(listenerJeArt)
  const box = await zeile.boundingBox()
  await seite.mouse.move(box.x + Math.min(box.width / 2, 60), box.y + box.height / 2)
  await seite.waitForTimeout(400)
  await seite.mouse.move(2, 2)
  await seite.waitForTimeout(200)
  const nachher = await seite.evaluate(listenerJeArt)
  return Object.keys(vorher).filter((art) => vorher[art] !== nachher[art]).map((art) => `${art}: ${vorher[art]} vorher, ${nachher[art]} nachher`)
}

/** Ansicht wechseln, während die Frist läuft: ihr Timer muss mit der Zeile verschwinden (sonst läuft er auf ein totes Bauteil). */
async function messeAnsichtWechsel(seite) {
  const zeile = seite.locator(ZEILEN).first()
  await zeileMittig(zeile)
  await seite.mouse.move(2, 2)
  await seite.waitForTimeout(200)
  const box = await zeile.boundingBox()
  await seite.mouse.move(box.x + Math.min(box.width / 2, 60), box.y + box.height / 2)
  const rest = await seite.evaluate(async (wahl) => {
    const offen = window.__hcBuch.timer.size
    location.hash = '#/datenbank'
    while (document.querySelector(wahl)) await new Promise((r) => setTimeout(r, 2))
    return { offen, nachWechsel: window.__hcBuch.timer.size }
  }, ZEILEN)
  await seite.goto('http://ak.test/#/woche', { waitUntil: 'networkidle' })
  await seite.mouse.move(2, 2)
  return rest
}

/** Rollen oder Fensterwechsel während der Frist: weder Karte noch Bildabruf. Zählt Karten und neue Bilder je Auslöser. */
async function messeAbbruch(seite, urls) {
  const zeile = seite.locator(ZEILEN).first()
  await zeileMittig(zeile)
  const ergebnis = {}
  const ausloeser = {
    Rollen: () => document.dispatchEvent(new Event('scroll')),
    Fensterwechsel: () => window.dispatchEvent(new Event('blur')),
    Verdecken: () => {
      Object.defineProperty(document, 'hidden', { value: true, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      delete document.hidden
    },
  }
  for (const [name, aktion] of Object.entries(ausloeser)) {
    await seite.mouse.move(2, 2)
    await seite.waitForTimeout(200)
    const vorher = urls.length
    const box = await zeile.boundingBox()
    await seite.mouse.move(box.x + Math.min(box.width / 2, 60), box.y + box.height / 2)
    await seite.waitForTimeout(40)
    await seite.evaluate(aktion)
    await seite.waitForTimeout(500)
    ergebnis[name] = { karten: await seite.locator('[data-hover-cover]').count(), bilder: urls.length - vorher }
  }
  await seite.mouse.move(2, 2)
  return ergebnis
}

/** Wertet die Messungen aus; leer, wenn alles stimmt. */
export function hoverCoverAbweichungen(maus, touch, abbruch, aufraeumen, wechsel, ansichten, weitere = []) {
  if (!maus) return ['keine der ersten 8 Zeilen (Im Handel, Im Fernsehen) bekam mit der Maus eine Cover-Vorschau']
  const a = []
  if (maus.nach < FRIST_MIN_MS) a.push(`Vorschau schon nach ${Math.round(maus.nach)} ms (mindestens ${FRIST_MIN_MS} ms Ruhe des Zeigers)`)
  const bereinigt = bereinigteDauer(maus.nach, maus.verspaetung)
  if (bereinigt > FRIST_MAX_MS) a.push(`Vorschau erst nach ${Math.round(bereinigt)} ms (spätestens ${FRIST_MAX_MS} ms; gemessen ${Math.round(maus.nach)} ms, Läuferlast ${Math.round(maus.verspaetung ?? 0)} ms)`)
  if (!maus.bildAngefordert) a.push('das Bild der Vorschau wurde nicht erst beim Zeigen angefordert')
  if (maus.sprung) a.push('Zeile oder Liste hat sich beim Zeigen bewegt (Layout-Sprung)')
  if (maus.bleibt) a.push('Vorschau bleibt nach dem Verlassen der Zeile stehen')
  if (touch.vorschauen) a.push(`Berührung (touch) erzeugte ${touch.vorschauen} Vorschau(en)`)
  if (touch.neueBilder) a.push(`Berührung (touch) forderte ${touch.neueBilder} Bild(er) an`)
  for (const [name, m] of Object.entries(abbruch)) {
    if (m.karten) a.push(`${name} während der Frist: Vorschau erschien trotzdem`)
    if (m.bilder) a.push(`${name} während der Frist: ${m.bilder} Bild(er) trotzdem angefordert`)
  }
  for (const l of aufraeumen) a.push('Nach dem Verlassen der Zeile hängen Listener am Fenster (' + l + ')')
  if (wechsel.offen !== 1) a.push('Ansichtswechsel: die Frist lief beim Wechsel nicht (' + wechsel.offen + ' offene Timer, erwartet 1)')
  else if (wechsel.nachWechsel) a.push('Ansichtswechsel während der Frist: der Timer lebt nach dem Verschwinden der Zeile weiter')
  for (const ansicht of ansichten) for (const b of ansicht.befunde) a.push(`${ansicht.name}: ${b}`)
  a.push(...weitere)
  return a
}

/** Öffnet die Woche bei 1280 × 900, misst Maus und Touch; `antworte` ist der `page.route`-Handler der Ansichtsprüfung. */
export async function pruefeHoverCover(chromium, antworte) {
  const browser = await chromium.launch()
  const seite = await browser.newPage({ viewport: { width: 1280, height: 900 } })
  await seite.route('**/*', antworte)
  await seite.addInitScript(buchfuehrung, FRIST_MS)
  const urls = bilderZaehler(seite)
  await seite.goto('http://ak.test/#/woche', { waitUntil: 'networkidle' })
  await seite.waitForTimeout(2500)
  const maus = await messeMaus(seite, urls)
  const touch = await messeTouch(seite, urls)
  const abbruch = await messeAbbruch(seite, urls)
  const aufraeumen = await messeAufraeumen(seite)
  const wechsel = await messeAnsichtWechsel(seite)
  const ansichten = await messeAnsichten(seite)
  const weitere = await messeWeitere(seite)
  await browser.close()
  return { maus, touch, ansichten, weitere, abweichungen: hoverCoverAbweichungen(maus, touch, abbruch, aufraeumen, wechsel, ansichten, weitere) }
}
