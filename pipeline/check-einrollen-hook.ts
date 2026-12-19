/**
 * Lässt den echten Hook `useEinrollen` (react-dom/client auf dem Mini-DOM aus `tools/mini-dom.ts`) mit Attrappen für
 * IntersectionObserver und ResizeObserver laufen. Belegt die Verdrahtung gegen den Kern `einrollen-kern.ts`: kein `scrollY`-Lesen
 * beim Start und beim Sprung per Code, Höhe und Markenhöhe aus dem ResizeObserver, „oben“ nur bei `scrollY < Höhe` (Rand zählt
 * nicht), Fokus-Sperre bei jedem Scroll-Ereignis, Ausgangspunkt erst beim ersten Nutzer-Ereignis, Abbau. Aufruf: `npm run check:logic`.
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { attrappeUhr, ignoriereCss, installiereMiniDom, MiniKnoten } from '../tools/mini-dom.ts'
ignoriereCss()
const { useEinrollen } = await import('../web/src/lib/use-einrollen.ts')

let verletzt = 0
let faelle = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  faelle++
  if (ok) return
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const g = globalThis as unknown as Record<string, unknown>
const HOEHE = 56

class Eingabe {}
type Beobachter = { rufe: (e?: unknown) => void; ziel?: unknown; getrennt: boolean }

/** Attrappen für IntersectionObserver und ResizeObserver: merken Rückruf und Ziel, "rufe" löst sie aus. */
function beobachterAttrappen() {
  const io: Beobachter[] = []
  const ro: Beobachter[] = []
  const bauen = (liste: Beobachter[]) =>
    class {
      b: Beobachter
      constructor(f: (e: unknown) => void) {
        this.b = { rufe: f as never, getrennt: false }
        liste.push(this.b)
      }
      observe(z: unknown) {
        this.b.ziel = z
      }
      disconnect() {
        this.b.getrennt = true
      }
    }
  g.IntersectionObserver = bauen(io)
  g.ResizeObserver = bauen(ro)
  return { io, ro }
}

async function lauf() {
  const uhr = attrappeUhr()
  let y = 0
  let lesungen = 0
  const fensterHoerer = new Map<string, (e?: unknown) => void>()
  const fenster = {
    ...uhr,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
  }
  const dom = installiereMiniDom(fenster as never, () => ({}))
  const win = window as unknown as Record<string, unknown>
  Object.defineProperty(win, 'scrollY', { get: () => (lesungen++, y), configurable: true })
  win.addEventListener = (a: string, f: (e?: unknown) => void) => void fensterHoerer.set(a, f)
  win.removeEventListener = (a: string) => void fensterHoerer.delete(a)
  const proto = MiniKnoten.prototype as unknown as { remove: () => void }
  proto.remove = function (this: MiniKnoten) {
    this.parentNode?.removeChild(this)
  }
  g.HTMLInputElement = Eingabe
  const { io, ro } = beobachterAttrappen()
  let fokus: unknown = null
  const kopfEl = { dataset: {} as Record<string, string>, offsetHeight: HOEHE, contains: (k: unknown) => k !== null && k === fokus }
  Object.defineProperty(document, 'activeElement', { get: () => fokus, configurable: true })
  const ref = { current: kopfEl as unknown as HTMLElement }
  function Probe() {
    useEinrollen(ref, true, 'woche')
    return null
  }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => {
    wurzel.render(h(Probe))
  })
  const marke = (document.body as unknown as MiniKnoten).childNodes.find((k) => k.getAttribute('aria-hidden') === 'true')
  const feuere = (art: string, e?: unknown) => fensterHoerer.get(art)?.(e)
  return {
    kopfEl,
    marke,
    io,
    ro,
    fensterHoerer,
    lesungen: () => lesungen,
    setzeY: (n: number) => void (y = n),
    setzeFokus: (f: unknown) => void (fokus = f),
    scroll: (n: number) => {
      y = n
      feuere('scroll')
    },
    messe: () => ro[0].rufe(),
    oben: (schneidet: boolean) => io[0].rufe([{ isIntersecting: schneidet }]),
    nutzerStart: () => feuere('touchstart'),
    nachlauf: (ms: number) => uhr.schiebe(ms, (f) => act(async () => f())),
    ende: async () => {
      await act(async () => wurzel.unmount())
      dom.entferne()
    },
  }
}

// Start: nichts gelesen, Marke da, Beobachter laufen, Hörer hängen.
{
  const k = await lauf()
  pruefe('Start: scrollY wird nicht gelesen (kein erzwungenes Layout beim Einhängen)', k.lesungen() === 0, k.lesungen())
  pruefe('Start: Marke hängt am Body, ist versteckt und trägt noch keine Leistenhöhe', k.marke !== undefined && String(k.marke.style.cssText).includes('visibility:hidden') && String(k.marke.style.cssText).includes('height:1px'), k.marke?.style.cssText)
  pruefe('Start: ein IntersectionObserver beobachtet die Marke, ein ResizeObserver die Leiste', k.io.length === 1 && k.io[0].ziel === k.marke && k.ro.length === 1 && k.ro[0].ziel === k.kopfEl, [k.io.length, k.ro.length])
  pruefe('Start: Scroll-, Touch-, Rad- und Tasten-Hörer hängen', ['scroll', 'touchstart', 'touchend', 'touchcancel', 'wheel', 'keydown'].every((a) => k.fensterHoerer.has(a)), [...k.fensterHoerer.keys()])
  await k.ende()
}

// Höhe: erst der ResizeObserver gibt die Höhe frei und setzt die Markenhöhe.
{
  const k = await lauf()
  k.nutzerStart()
  k.scroll(300)
  pruefe('vor der ersten Messung wirkt ein Scroll nicht', k.kopfEl.dataset.kopfWeg === undefined, k.kopfEl.dataset)
  k.messe()
  pruefe('Messung: Marke so hoch wie die Leiste', k.marke?.style.height === `${HOEHE}px`, k.marke?.style.height)
  k.kopfEl.offsetHeight = 0
  k.messe()
  pruefe('Höhe 0 gibt der Marke mindestens 1 Pixel', k.marke?.style.height === '1px', k.marke?.style.height)
  await k.ende()
}

// Nutzer-Scroll: Ausgangspunkt beim ersten Ereignis, danach einrollen und wieder ausrollen.
{
  const k = await lauf()
  k.messe()
  k.setzeY(400)
  k.nutzerStart()
  pruefe('erstes Nutzer-Ereignis liest scrollY einmal (Ausgangspunkt)', k.lesungen() === 1, k.lesungen())
  k.nutzerStart()
  pruefe('weiteres Ereignis im Nutzer-Fenster liest nicht noch einmal', k.lesungen() === 1, k.lesungen())
  k.scroll(404)
  pruefe('4 Pixel abwärts: noch nichts', k.kopfEl.dataset.kopfWeg === undefined, k.kopfEl.dataset)
  k.scroll(420)
  pruefe('ab der Schwelle abwärts: Leiste weg', k.kopfEl.dataset.kopfWeg === '1', k.kopfEl.dataset)
  k.scroll(400)
  pruefe('20 Pixel aufwärts: Leiste wieder da', k.kopfEl.dataset.kopfWeg === undefined, k.kopfEl.dataset)
  await k.ende()
}

// Sprung per Code: nichts gelesen, nichts geändert; nach Ablauf des Nutzer-Fensters ebenso.
{
  const k = await lauf()
  k.messe()
  k.scroll(900)
  pruefe('Sprung per Code liest scrollY nicht', k.lesungen() === 0 && k.kopfEl.dataset.kopfWeg === undefined, [k.lesungen(), k.kopfEl.dataset])
  k.nutzerStart()
  k.scroll(910)
  k.scroll(930)
  pruefe('Nutzer: Leiste weg (Kontrolle)', k.kopfEl.dataset.kopfWeg === '1', k.kopfEl.dataset)
  await k.nachlauf(60_001)
  const vorher = k.lesungen()
  k.scroll(2000)
  pruefe('nach Ablauf des Nutzer-Fensters ist ein Scroll wieder ein Sprung (nicht gelesen, Leiste bleibt)', k.kopfEl.dataset.kopfWeg === '1' && k.lesungen() === vorher, [vorher, k.lesungen(), k.kopfEl.dataset])
  await k.ende()
}

// Oben: nur bei scrollY < Höhe; der Rand zählt nicht; ohne Schnitt nichts.
{
  const k = await lauf()
  k.messe()
  k.nutzerStart()
  k.scroll(300)
  k.scroll(320)
  pruefe('Kontrolle: Leiste weg', k.kopfEl.dataset.kopfWeg === '1', k.kopfEl.dataset)
  k.setzeY(0)
  k.oben(false)
  pruefe('Marke nicht sichtbar: Leiste bleibt weg', k.kopfEl.dataset.kopfWeg === '1', k.kopfEl.dataset)
  k.setzeY(HOEHE)
  k.oben(true)
  pruefe('Rand (scrollY == Höhe) berührt die Marke, zählt aber nicht als oben: Leiste bleibt weg', k.kopfEl.dataset.kopfWeg === '1', k.kopfEl.dataset)
  k.setzeY(HOEHE - 1)
  k.oben(true)
  pruefe('scrollY knapp unter der Höhe: Leiste wieder da', k.kopfEl.dataset.kopfWeg === undefined, k.kopfEl.dataset)
  await k.ende()
}
{
  const k = await lauf()
  k.messe()
  k.nutzerStart()
  k.setzeY(300)
  k.scroll(310)
  k.scroll(330)
  k.setzeY(10)
  k.oben(true)
  k.scroll(20) // Nutzer, schon oben: Summe war zurückgesetzt, Ausgangspunkt 10
  pruefe('nach „oben“ beginnt die Summe neu (Leiste bleibt sichtbar, 10 Pixel abwärts bei y < Höhe)', k.kopfEl.dataset.kopfWeg === undefined, k.kopfEl.dataset)
  await k.ende()
}

// Fokus-Sperre: wirkt bei jedem Scroll-Ereignis, auch beim Sprung per Code; nur für ein Eingabefeld in der Leiste.
{
  const k = await lauf()
  k.messe()
  k.nutzerStart()
  k.scroll(300)
  k.scroll(320)
  pruefe('Kontrolle: Leiste weg', k.kopfEl.dataset.kopfWeg === '1', k.kopfEl.dataset)
  await k.nachlauf(60_001)
  const feld = new Eingabe()
  k.setzeFokus({})
  k.scroll(900)
  pruefe('Fokus auf etwas, das keine Eingabe ist: Sprung per Code lässt die Leiste weg', k.kopfEl.dataset.kopfWeg === '1', k.kopfEl.dataset)
  k.setzeFokus(feld)
  k.scroll(1000)
  pruefe('Fokus im Eingabefeld der Leiste: Sprung per Code zeigt die Leiste wieder', k.kopfEl.dataset.kopfWeg === undefined, k.kopfEl.dataset)
  await k.ende()
}
{
  const k = await lauf()
  k.messe()
  const feld = new Eingabe()
  k.setzeFokus(feld)
  k.nutzerStart()
  k.scroll(300)
  k.scroll(340)
  pruefe('Fokus im Eingabefeld: auch Nutzer-Scroll rollt nicht ein', k.kopfEl.dataset.kopfWeg === undefined, k.kopfEl.dataset)
  await k.ende()
}

// Abbau.
{
  const k = await lauf()
  const marke = k.marke
  await k.ende()
  pruefe('Abbau: Marke entfernt, beide Beobachter getrennt, Hörer abgehängt', marke?.parentNode === null && k.io[0].getrennt && k.ro[0].getrennt && k.fensterHoerer.size === 0, [marke?.parentNode === null, k.io[0].getrennt, k.ro[0].getrennt, k.fensterHoerer.size])
}

if (verletzt > 0) {
  console.error(`check-einrollen-hook: ${verletzt} von ${faelle} Prüfungen verletzt`)
  process.exit(1)
}
console.log(`check-einrollen-hook: ${faelle} Prüfungen ok`)
