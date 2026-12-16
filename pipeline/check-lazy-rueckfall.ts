/**
 * Zusicherungen (05.11.2026): Löst das Nachlade-Paket mit `undefined` auf (Folge von `vite:preloadError` mit preventDefault in
 * `aktualisierung.ts`) oder lehnt es ab, zeigt der Wrapper den Rückfall mit Neuladen-Knopf statt den Baum abzuräumen; ein
 * gutes Paket wird normal gezeigt. Ist zugleich eine neue Fassung erkannt (`neueVersionVerfuegbar()`), zeigen Wrapper-Rückfall und Patch-Notes-Knopf
 * statt „nicht geladen“ den Knopf `kopf.neueVersion`, der neu lädt (16.12.2026); echte Netzfehler ohne neue Fassung behalten ihre Meldung. Jede `*Lazy.tsx` nimmt den Helfer, kein Wrapper ruft `lazy` selbst. Aufruf: npx tsx pipeline/check-lazy-rueckfall.ts
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { act, createElement as h, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke } from '../tools/mini-dom.ts'
ignoriereCss()
const { lazyMitRueckfall } = await import('../web/src/components/lazy-mit-rueckfall.tsx')
const { PatchnotesKnopf } = await import('../web/src/components/PatchnotesKnopf.tsx')
const { setzeNeueVersion } = await import('../web/src/lib/neue-version.ts')

let verletzt = 0
let gezaehlt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  gezaehlt++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** `neuLadenAufWunsch` liest das globale `location` (nicht `window.location`): eine Attrappe, die das Neuladen zählt; `weg()` stellt den Zustand davor her. */
function attrappeOrt(beiNeuladen: () => void): () => void {
  const g = globalThis as Record<string, unknown>
  const vorher = Object.getOwnPropertyDescriptor(g, 'location')
  Object.defineProperty(g, 'location', { value: { pathname: '/', hash: '', reload: beiNeuladen }, configurable: true, writable: true })
  return () => (vorher ? Object.defineProperty(g, 'location', vorher) : delete g.location)
}

/** Rendert einen Wrapper um das Paket und liefert Text und Zahl der Knöpfe; ein Wurf kommt als Text „WURF“ zurück. */
async function zeige(laden: () => Promise<unknown>, veraltet = false): Promise<{ text: string; knoepfe: number; neuGeladen: number }> {
  setzeNeueVersion(veraltet)
  let neuGeladen = 0
  const ortWeg = attrappeOrt(() => neuGeladen++)
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), location: { reload: () => neuGeladen++ } } as never, () => ({}))
  const Teil = lazyMitRueckfall<{ wort: string }>(laden, (m) => m.Gut)
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const fehler = console.error
  let geworfen = false
  console.error = () => {}
  try {
    await act(async () => {
      wurzel.render(h(Suspense, { fallback: null }, h(Teil, { wort: 'Probe-Inhalt' })))
    })
    await act(async () => {
      await Promise.resolve()
    })
  } catch {
    geworfen = true
  }
  console.error = fehler
  const text = geworfen ? 'WURF' : (dom.wurzel.textContent ?? '').replace(/\s+/g, ' ')
  const knopf = geworfen ? [] : dom.wurzel.finde((k) => k.tagName === 'BUTTON')
  const knoepfe = knopf.length
  if (knopf[0]) await act(async () => klicke(dom.wurzel, knopf[0]))
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20)) // neuLadenAufWunsch ist async (Cache leeren, dann Neuladen)
  })
  await act(async () => wurzel.unmount())
  dom.entferne()
  ortWeg()
  return { text, knoepfe, neuGeladen }
}

const Gut = ({ wort }: { wort: string }) => h('p', null, wort)
const gut = await zeige(() => Promise.resolve({ Gut }))
pruefe('Paket da: der Inhalt erscheint, kein Rückfall', gut.text.includes('Probe-Inhalt') && gut.knoepfe === 0, gut)

const leer = await zeige(() => Promise.resolve(undefined))
pruefe('import() löst mit undefined auf: kein Wurf, Rückfall, der Knopf lädt die Seite neu', leer.text.includes('nicht geladen werden') && leer.knoepfe === 1 && leer.neuGeladen === 1, leer)

const abgelehnt = await zeige(() => Promise.reject(new Error('Chunk fehlt')))
pruefe('import() lehnt ab: kein Wurf, Rückfall, der Knopf lädt die Seite neu', abgelehnt.text.includes('nicht geladen werden') && abgelehnt.knoepfe === 1 && abgelehnt.neuGeladen === 1, abgelehnt)

/* Neue Fassung erkannt (vite:preloadError hat die Version gemeldet): statt „nicht geladen“ der Knopf „Neue Version verfügbar“, der neu lädt (16.12.2026). */
const NEUE_VERSION = 'Neue Version verfügbar'
for (const [name, laden] of [
  ['undefined', () => Promise.resolve(undefined)],
  ['abgelehnt', () => Promise.reject(new Error('Chunk fehlt'))],
] as const) {
  const v = await zeige(laden, true)
  pruefe(`import() ${name}, neue Fassung erkannt: Knopf „${NEUE_VERSION}“ statt Fehlermeldung, ein Klick lädt neu`, v.text.includes(NEUE_VERSION) && !v.text.includes('nicht geladen') && v.knoepfe === 1 && v.neuGeladen === 1, v)
}

/* Patch-Notes-Knopf: dasselbe Muster. Ohne neue Fassung (echter Netzfehler) bleibt „Konnte nicht geladen werden.“ ohne Neuladen-Knopf. */
async function zeigePatchnotes(ladeDialog: () => Promise<never>, veraltet: boolean): Promise<{ text: string; knoepfe: number; neuGeladen: number }> {
  setzeNeueVersion(veraltet)
  let neuGeladen = 0
  const ortWeg = attrappeOrt(() => neuGeladen++)
  const dom = installiereMiniDom({ ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), location: { reload: () => neuGeladen++ } } as never, () => ({}))
  const vorherFetch = globalThis.fetch
  globalThis.fetch = (() => new Promise(() => {})) as never // die Liste (patchnotes.json) lädt nie: nur der Dialog-Chunk zählt
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(h(PatchnotesKnopf, { stand: '2026-12-16', ladeDialog })))
  await act(async () => klicke(dom.wurzel, dom.wurzel.finde((k) => k.tagName === 'BUTTON')[0]))
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20))
  })
  const text = (dom.wurzel.textContent ?? '').replace(/\s+/g, ' ')
  const knoepfe = dom.wurzel.finde((k) => k.tagName === 'BUTTON').length - 1 // ohne den Öffnen-Knopf
  const neuKnopf = dom.wurzel.finde((k) => k.tagName === 'BUTTON')[1]
  if (neuKnopf) await act(async () => klicke(dom.wurzel, neuKnopf))
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20))
  })
  await act(async () => wurzel.unmount())
  globalThis.fetch = vorherFetch
  dom.entferne()
  ortWeg()
  return { text, knoepfe, neuGeladen }
}
for (const [name, laden] of [
  ['undefined', () => Promise.resolve(undefined as never)],
  ['abgelehnt', () => Promise.reject(new Error('net::ERR_FAILED'))],
] as const) {
  const v = await zeigePatchnotes(laden, true)
  pruefe(`Patch-Notes-Knopf, import() ${name}, neue Fassung erkannt: Knopf „${NEUE_VERSION}“, kein „nicht geladen“, Klick lädt neu`, v.text.includes(NEUE_VERSION) && !v.text.includes('nicht geladen') && v.knoepfe === 1 && v.neuGeladen === 1, v)
  const n = await zeigePatchnotes(laden, false)
  pruefe(`Patch-Notes-Knopf, import() ${name}, keine neue Fassung: „Konnte nicht geladen werden.“ bleibt, kein Neuladen-Knopf`, n.text.includes('Konnte nicht geladen werden.') && !n.text.includes(NEUE_VERSION) && n.knoepfe === 0 && n.neuGeladen === 0, n)
}
setzeNeueVersion(false)

/* Verdrahtung: alle Wrapper nehmen den Helfer, keiner `lazy` aus React. */
const ordner = join(import.meta.dirname, '../web/src/components')
const dateien = [...readdirSync(ordner), ...readdirSync(join(ordner, 'kalender')).map((d) => join('kalender', d))].filter((d) => d.endsWith('Lazy.tsx'))
pruefe('alle sieben Lazy-Wrapper gefunden', dateien.length === 7, dateien)
for (const d of dateien) {
  const quelle = readFileSync(join(ordner, d), 'utf8')
  const eigenesLazy = /import\s*\{[^}]*\blazy\b[^}]*\}\s*from\s*'react'/.test(quelle)
  pruefe(`${d}: Helfer statt eigenem lazy`, /\blazyMitRueckfall\s*[<(]/.test(quelle) && !eigenesLazy, d)
}

if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log(`check-lazy-rueckfall: ${gezaehlt} Zusicherungen erfüllt (Paket da, undefined, abgelehnt, neue Fassung erkannt: Knopf statt Fehlermeldung, Patch-Notes-Knopf, sieben Wrapper am Helfer)`)
