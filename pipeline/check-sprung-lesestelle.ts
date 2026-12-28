/**
 * Lässt den echten Hook `useSprungZuHeute` (react-dom/client auf dem Mini-DOM aus `tools/mini-dom.ts`) mit der Lesestelle laufen:
 * ohne Lesestelle springt er weich zu „heute“; mit Lesestelle (Tag schon da oder erst nach dem Zeichnen) setzt `lesestelle.ts` sofort
 * zurück und der weiche Sprung entfällt. Belegt die Verdrahtung `woche-sprung.ts` → `lesestelle.ts`. Aufruf: `npm run check:logic`.
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { SCHLUESSEL } from '../web/src/lib/lesestelle.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'
ignoriereCss()
const { useSprungZuHeute } = await import('../web/src/lib/woche-sprung.ts')

let verletzt = 0
let faelle = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  faelle++
  if (ok) return
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const g = globalThis as unknown as Record<string, unknown>
const TAG = '2026-10-28'
const KOPF = 56

/** Der Tag wird (volle Daten) durch ein neues Element bei `top` 500 ersetzt; das alte hängt nicht mehr im Dokument. */
function ersetzeTag(alt: Record<string, unknown>, kopf: () => unknown): void {
  const neu: Record<string, unknown> = { ...alt, getBoundingClientRect: () => ({ top: 500, bottom: 900, height: 400 }) }
  neu.closest = () => neu
  alt.isConnected = false
  Object.assign(document, { querySelector: (sel: string) => (sel === 'header' ? kopf() : sel === '[data-heute="1"]' ? neu : null) })
}

/** Eine Seite: Tag liegt bei `top` 300, Kopfleiste 56 hoch; `gespeichert` ist die Lesestelle aus dem letzten Start (oder keine). */
async function lauf(gespeichert: boolean, tagSchonDa: boolean, navigation = 'reload', verworfen = false, sofort = false) {
  const uhr = attrappeUhr()
  const scrolls: ScrollToOptions[] = []
  let kopfLesungen = 0
  const kopf = () => ({ getBoundingClientRect: () => (kopfLesungen++, { height: KOPF }) })
  const fenster = {
    ...uhr,
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    scrollTo: (o: ScrollToOptions) => void scrolls.push(o),
    scrollY: 0,
    // Ein Frame = 16 ms auf der Attrappe-Uhr; `nachlauf()` lässt ihn vergehen.
    requestAnimationFrame: (f: () => void) => uhr.setTimeout(f, 16),
  }
  const dom = installiereMiniDom(fenster as never, () => ({}))
  const fensterHoerer = new Map<string, () => void>()
  const fensterZiel = window as unknown as { addEventListener: (a: string, f: () => void) => void }
  fensterZiel.addEventListener = (a, f) => void fensterHoerer.set(a, f)
  let tagDa = tagSchonDa
  const tagEl: Record<string, unknown> = {
    dataset: { datum: TAG },
    getBoundingClientRect: () => ({ top: 300, bottom: 800, height: 500 }),
    querySelector: () => null,
    contains: () => false,
  }
  tagEl.closest = () => tagEl
  Object.assign(document, {
    hidden: false,
    wasDiscarded: verworfen,
    querySelector: (sel: string) => {
      if (sel === 'header') return kopf()
      return tagDa && (sel.startsWith('section[data-datum') || sel === '[data-heute="1"]') ? tagEl : null
    },
    querySelectorAll: () => (tagDa ? [tagEl] : []),
  })
  const speicher = new Map<string, string>()
  if (gespeichert) speicher.set(SCHLUESSEL, JSON.stringify({ datum: TAG, abstand: 44, ort: '/#/', zeit: performance.timeOrigin + performance.now() }))
  g.sessionStorage = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => void speicher.set(k, v), removeItem: (k: string) => void speicher.delete(k) }
  g.location = { pathname: '/', hash: '#/' }
  const leistung = performance as unknown as { getEntriesByType: () => unknown[] }
  leistung.getEntriesByType = () => [{ type: navigation }]
  let beobachter: (() => void) | undefined
  g.MutationObserver = class {
    constructor(f: () => void) {
      beobachter = f
    }
    observe() {}
    disconnect() {}
  }
  function Probe() {
    useSprungZuHeute({ days: [{ date: TAG, timed: [], untimed: [] }], today: TAG, monday: '2026-10-26', sofort })
    return null
  }
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => {
    wurzel.render(h(Probe))
  })
  return {
    scrolls,
    kopfLesungen: () => kopfLesungen,
    speicher,
    verberge: () => {
      const dok = document as unknown as { hidden: boolean; hoerer: Map<string, Array<{ f: () => void }>> }
      dok.hidden = true
      dok.hoerer.get('visibilitychange')?.forEach((h) => h.f())
    },
    verlasse: () => fensterHoerer.get('pagehide')?.(),
    /** Der Tag wird (volle Daten) durch ein neues Element bei `top` 500 ersetzt; das alte hängt nicht mehr im Dokument. */
    ersetzeTag: () => ersetzeTag(tagEl, kopf),
    erscheint: async () => {
      tagDa = true
      await act(async () => beobachter?.())
    },
    nachlauf: () => uhr.schiebe(10_000, (f) => act(async () => f())),
    ende: async () => {
      await act(async () => wurzel.unmount())
      dom.entferne()
    },
  }
}

{
  const k = await lauf(false, true)
  pruefe('ohne Lesestelle: im Effekt noch kein Scroll und keine Höhenmessung (kein erzwungenes Layout vor dem Zeichnen)', k.scrolls.length === 0 && k.kopfLesungen() === 0, [k.scrolls, k.kopfLesungen()])
  await k.nachlauf()
  pruefe('ohne Lesestelle: nach dem Frame ein weicher Sprung zu „heute“ (Kontrolle), Ziel wie bisher 300 − 56 − 30', k.scrolls.length === 1 && k.scrolls[0].behavior === 'smooth' && k.scrolls[0].top === 300 - KOPF - 30, k.scrolls)
  pruefe('…die Kopfhöhe wird einmal je Sprung gelesen', k.kopfLesungen() === 1, k.kopfLesungen())
  await k.ende()
}
{
  const k = await lauf(false, true, 'navigate', false, true)
  await k.nachlauf()
  pruefe('über heute stehen erst Plätze (`sofort`): derselbe Sprung nach demselben Frame, aber ohne Bewegung', k.scrolls.length === 1 && k.scrolls[0].behavior === 'auto' && k.scrolls[0].top === 300 - KOPF - 30, k.scrolls)
  await k.ende()
}
{
  const k = await lauf(false, true)
  k.ersetzeTag()
  await k.nachlauf()
  pruefe('Tag bis zum Frame ersetzt: Sprung zum neuen Element (top 500), nicht zum abgehängten', k.scrolls.length === 1 && k.scrolls[0].top === 500 - KOPF - 30, k.scrolls)
  await k.ende()
}
{
  const k = await lauf(true, true)
  pruefe('mit Lesestelle, Tag da: genau ein Scroll, sofort, kein weicher Sprung', k.scrolls.length === 1 && k.scrolls[0].behavior === 'auto' && k.scrolls[0].top === 300 - KOPF - 44, k.scrolls)
  await k.nachlauf()
  pruefe('…auch nach dem Nachlauf kein weicher Sprung', k.scrolls.length === 1, k.scrolls)
  await k.ende()
}
{
  const k = await lauf(true, false)
  pruefe('mit Lesestelle, Tag noch nicht gezeichnet: bisher kein Scroll', k.scrolls.length === 0, k.scrolls)
  await k.erscheint()
  pruefe('…erscheint der Tag, genau ein sofortiger Scroll, kein weicher', k.scrolls.length === 1 && k.scrolls[0].behavior === 'auto', k.scrolls)
  await k.nachlauf()
  await k.ende()
}
{
  const k = await lauf(true, true, 'navigate')
  await k.nachlauf()
  pruefe('frische Navigation trotz alter Lesestelle: weicher Sprung zu „heute“, Lesestelle weg', k.scrolls.length === 1 && k.scrolls[0].behavior === 'smooth' && !k.speicher.has(SCHLUESSEL), k.scrolls)
  await k.ende()
}
{
  // Verdrahtung im Aufrufer: Der Hook startet das Merken beim Verbergen und bei pagehide (Browser lädt danach ohne App-Code neu)
  const k = await lauf(false, true)
  k.verberge()
  const gemerkt = JSON.parse(k.speicher.get(SCHLUESSEL) ?? 'null') as { datum?: string; abstand?: number } | null
  pruefe('verbergen im Hook: Lesestelle (Tag, Abstand 244) im Speicher', gemerkt?.datum === TAG && gemerkt.abstand === 300 - KOPF, gemerkt)
  k.speicher.delete(SCHLUESSEL)
  k.verlasse()
  pruefe('pagehide im Hook: Lesestelle im Speicher', k.speicher.has(SCHLUESSEL))
  await k.nachlauf()
  await k.ende()
}
{
  const k = await lauf(true, true, 'navigate', true)
  pruefe('verworfener Tab bei Navigationsart navigate: Lesestelle gilt (sofort, kein weicher Sprung)', k.scrolls.length === 1 && k.scrolls[0].behavior === 'auto', k.scrolls)
  await k.nachlauf()
  await k.ende()
}

if (verletzt > 0) {
  console.error(`✖ ${verletzt} Fehler`)
  process.exit(1)
}
console.log(`✔ sprung-lesestelle: Hook mit und ohne Lesestelle (Kontrolle weicher Sprung, Tag da, Tag später, frische Navigation, Merken bei Verbergen/pagehide, verworfener Tab; ${faelle} Fälle)`)
process.exit(0)
