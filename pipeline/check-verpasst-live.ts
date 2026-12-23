/**
 * Der Reiter „Verpasst?“ zeichnet von selbst neu, sobald ein Termin eines Favoriten erscheint (Daniel, 07.12.2026), gerendert über den
 * echten `VerpasstView` im Mini-DOM: Timer auf genau den Zeitpunkt, bei verborgenem Tab keiner, Rückkehr zeichnet, Verlassen räumt auf.
 * Die Zeitlogik selbst prüft `check-verpasst-frisch.ts`. Aufruf: `npm run check:logic`.
 */
import assert from 'node:assert/strict'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom, klicke, type MiniKnoten } from '../tools/mini-dom.ts'
import type { ReleaseEvent, Title } from '../shared/types.ts'
ignoriereCss()

const speicher = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => speicher.get(k) ?? null,
    setItem: (k: string, v: string) => void speicher.set(k, v),
    removeItem: (k: string) => void speicher.delete(k),
  },
})
await import('../web/src/lib/i18n-spaet.ts')
const { VerpasstView } = await import('../web/src/components/verpasst/VerpasstView.tsx')

let uhrZurueck = festeUhr('2026-12-07T17:00:00Z') // 18:00 Berlin
const stelleUhr = (iso: string) => {
  uhrZurueck()
  uhrZurueck = festeUhr(iso)
}
const folge = (titleId: number, episode: number, date: string, time?: string) =>
  ({ id: `l${titleId}-${episode}`, releaseSlug: `r${titleId}`, titleId, date, time, platform: 'crunchyroll', releaseType: 'weekly', episode, name: `Titel ${titleId}` }) as ReleaseEvent
const events = [folge(900301, 1, '2026-12-07', '18:30'), folge(900302, 3, '2026-12-01', '18:00')]
const titles = [{ id: 900301, titleDe: 'Gleich Neu' }, { id: 900302, titleDe: 'Schon Alt' }] as Title[]
const data = { events, titles, titleById: new Map(titles.map((x) => [x.id, x])), releasesByTitle: new Map() }

const uhr = attrappeUhr()
let gesetzt = 0
const setTimeoutGezaehlt = (f: () => void, ms: number) => (gesetzt++, uhr.setTimeout(f, ms))
const dom = installiereMiniDom({ ...uhr, setTimeout: setTimeoutGezaehlt, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
const dok = (globalThis as unknown as { document: MiniKnoten & { hidden?: boolean } }).document
const sicht = async (verborgen: boolean) => {
  dok.hidden = verborgen
  await act(async () => {
    for (const hr of dok.hoerer.get('visibilitychange') ?? []) hr.f({ type: 'visibilitychange' })
  })
}
const text = () => dom.wurzel.textContent
const mitTag = (tag: string) => dom.wurzel.finde((k: MiniKnoten) => k.getAttribute('data-tag') === tag).length
const wurzel = createRoot(dom.wurzel as unknown as Element)
await act(async () => wurzel.render(h(VerpasstView, { data: data as never, favorites: new Set([900301, 900302]), oeffne() {} })))

assert.ok(text().includes('Schon Alt') && !text().includes('Gleich Neu'), `18:00: nur der alte Titel: ${text()}`)
assert.equal(mitTag('heute') + mitTag('gestern'), 0, '18:00: keine Karte heute oder gestern')
assert.equal(uhr.offen(), 1, 'ein Timer auf 18:30, kein Takt')

/* Neu zeichnen ohne neues Ziel („Gesehen“ beim alten Titel): kein neuer Timer. */
const vorher = gesetzt
const gesehenKnopf = dom.wurzel.finde((k: MiniKnoten) => (k.getAttribute('aria-label') ?? '').includes('Schon Alt'))[0]!
await act(async () => klicke(dom.wurzel, gesehenKnopf))
assert.ok(!text().includes('Folge 3'), 'neu gezeichnet: der alte Titel ist als gesehen eingetragen')
assert.equal(gesetzt, vorher, 'gleiches Ziel: kein neuer Timer')
assert.equal(uhr.offen(), 1, 'gleiches Ziel: der Timer auf 18:30 läuft weiter')

/* Kurz vor dem Zeitpunkt passiert nichts, danach steht der neue Titel da, mit dem Rand „Heute“. */
stelleUhr('2026-12-07T17:29:00Z')
await uhr.schiebe(29 * 60_000, async (f) => act(async () => f()))
assert.ok(!text().includes('Gleich Neu'), '18:29: noch nicht da')
stelleUhr('2026-12-07T17:30:01Z')
await uhr.schiebe(60_000 + 1000, async (f) => act(async () => f()))
assert.ok(text().includes('Gleich Neu'), `18:30: ohne Zutun sichtbar: ${text()}`)
assert.equal(mitTag('heute'), 1, '18:30: der neue Titel trägt den Rand „Heute“')
assert.equal(uhr.offen(), 1, 'danach geplant: Berliner Tageswechsel')

/* Verborgener Tab: kein Timer; Rückkehr zeichnet sofort mit dem neuen Tag („Heute“ wird „Gestern“). */
await sicht(true)
assert.equal(uhr.offen(), 0, 'verborgen: kein Timer')
stelleUhr('2026-12-08T17:31:00Z')
await sicht(false)
assert.ok(text().includes('Gleich Neu'), 'sichtbar: Titel bleibt')
assert.equal(mitTag('heute'), 0, 'am Folgetag: nicht mehr „Heute“')
assert.equal(mitTag('gestern'), 1, 'am Folgetag: „Gestern“')
assert.equal(uhr.offen(), 1, 'die Karte „Gestern“ plant den nächsten Tageswechsel')

/* Tageswechsel im offenen Tab: der Timer feuert um Mitternacht Berlin, die Karte verliert den Rand. */
stelleUhr('2026-12-08T23:00:01Z') // 09.12. 00:00:01 Berlin
await uhr.schiebe(6 * 3_600_000, async (f) => act(async () => f()))
assert.equal(mitTag('gestern') + mitTag('heute'), 0, 'nach dem Tageswechsel: vorgestern, kein Rand')
assert.ok(text().includes('Gleich Neu'), 'Titel bleibt als verpasst')
assert.equal(uhr.offen(), 0, 'nichts steht mehr an: kein Timer')

await act(async () => wurzel.unmount())
assert.equal(dok.hoerer.get('visibilitychange')?.length ?? 0, 0, 'Verlassen des Reiters: Hörer weg')
uhrZurueck()
dom.entferne()
console.log('check-verpasst-live: ok')
