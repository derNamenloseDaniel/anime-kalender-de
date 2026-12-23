/**
 * Die Aufrufer des Abgleichs von „gesehen bis“, im Mini-DOM gerendert (`check-gesehen-abgleich` ruft die Anmeldungen selbst auf und merkt darum
 * nicht, wenn einer dieser Aufrufe wegfällt): `useFavoritenAbgleich` meldet Eingaben an den Abgleich; „Verpasst?“, das Wochenraster und
 * `useGesehen` zeichnen neu, sobald ein Stand von einem anderen Gerät kommt. Aufruf: `npm run check:logic`.
 */
import assert from 'node:assert/strict'
import { act, createElement as h, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { festeUhr } from '../tools/feste-uhr.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'
import type { ReleaseEvent, Title } from '../shared/types.ts'
ignoriereCss()
festeUhr('2026-12-07T17:00:00Z')

const speicher = new Map<string, string>()
const gesendet: { gesehen?: Record<string, number> }[] = []
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => speicher.get(k) ?? null,
    setItem: (k: string, v: string) => void speicher.set(k, v),
    removeItem: (k: string) => void speicher.delete(k),
  },
  fetch: async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return new Response(JSON.stringify({ ok: true, favorites: [900301, 900302], gesehen: {} }))
    gesendet.push(JSON.parse(String(init.body)) as (typeof gesendet)[number])
    return new Response(JSON.stringify({ ok: true, count: 2 }))
  },
})
await import('../web/src/lib/i18n-spaet.ts')
await import('../web/src/lib/i18n-seiten.ts')
const { useFavoritenAbgleich } = await import('../web/src/lib/favoriten-abgleich.ts')
const { gesehenErsetzen, gesehenSchreiben, useGesehen } = await import('../web/src/lib/gesehen.ts')
const { VerpasstView } = await import('../web/src/components/verpasst/VerpasstView.tsx')
const { PosterRaster } = await import('../web/src/components/WeekView.tsx')

const uhr = attrappeUhr()
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({}))
/* Versteckter Tab: der Takt gleicht beim Öffnen nicht ab, so kann nur die Eingabe den Abgleich auslösen. */
Object.assign(globalThis.document, { visibilityState: 'hidden' })
const text = () => dom.wurzel.textContent
const zeige = async (inhalt: ReactNode) => {
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  await act(async () => wurzel.render(inhalt))
  return async () => act(async () => wurzel.unmount())
}
/** Ein Stand von einem anderen Gerät, wie ihn der Abgleich einspielt. */
const vonAussen = async (stand: Record<string, number>) => act(async () => gesehenErsetzen(stand))

const folge = (titleId: number, episode: number) =>
  ({ id: `l${titleId}-${episode}`, releaseSlug: `r${titleId}`, titleId, date: '2026-12-01', platform: 'crunchyroll', releaseType: 'weekly', episode, name: `Titel ${titleId}` }) as ReleaseEvent
const events = [folge(900301, 3), folge(900302, 3)]
const titles = [{ id: 900301, titleDe: 'Erster Titel' }, { id: 900302, titleDe: 'Zweiter Titel' }] as Title[]
const data = { events, titles, titleById: new Map(titles.map((x) => [x.id, x])), releaseBySlug: new Map(), releasesByTitle: new Map() }
const favorites = new Set([900301, 900302])

{
  /* useFavoritenAbgleich: eine Eingabe bei „gesehen bis“ plant den Abgleich, der sie hochlädt. */
  speicher.set('newsletterSyncToken', 't')
  speicher.set('favorites', '[900301,900302]')
  speicher.set('favoritenAbgleichBasis', '900301,900302')
  const echt = globalThis.setTimeout
  const geplant: (() => void)[] = []
  const eingabe = (n: number) => {
    geplant.length = 0
    globalThis.setTimeout = ((f: () => void) => geplant.push(f)) as unknown as typeof setTimeout
    gesehenSchreiben(900301, n)
    globalThis.setTimeout = echt
    return geplant.length
  }
  function Abgleich() {
    useFavoritenAbgleich(favorites) // uhr-echt: Der Takt misst nur Abstände zwischen zwei Abgleichen, kein Kalendertag im Ergebnis
    return null
  }
  const weg = await zeige(h(Abgleich))
  assert.equal(eingabe(2), 1, 'useFavoritenAbgleich: die Eingabe plant einen Abgleich')
  geplant[0]!()
  for (let i = 0; i < 30; i++) await new Promise((fertig) => echt(fertig, 0))
  assert.deepEqual(gesendet.map((g) => g.gesehen), [{ 900301: 2 }], 'und der lädt den Stand hoch')
  await weg()
  assert.equal(eingabe(1), 0, 'nach dem Abbau meldet niemand mehr an den Abgleich')
  speicher.clear()
}
{
  const weg = await zeige(h(VerpasstView, { data: data as never, favorites, oeffne() {} }))
  assert.ok(text().includes('Erster Titel') && text().includes('Zweiter Titel'), `„Verpasst?“ zeigt beide: ${text()}`)
  await vonAussen({ 900301: 3 })
  assert.ok(!text().includes('Erster Titel') && text().includes('Zweiter Titel'), `„Verpasst?“ zeichnet neu: ${text()}`)
  await weg()
  speicher.clear()
}
{
  /* Wochenraster: die Marke „2 neu“ der Karte folgt dem Stand. */
  speicher.set('gesehenBis', '{"900301":1}')
  const p = { data, favorites: new Set([900301]), hidden: new Set<number>(), tvAn: false, gefiltert: false, onToggleFavorite() {}, onToggleHidden() {}, onOpen() {} }
  const tag = { date: '2026-12-01', stream: [events[0]!], disc: [], tv: [], zweit: [] }
  const weg = await zeige(h(PosterRaster, { tag: tag as never, p: p as never, heute: false, now: '18:00', landingRef: { current: null } }))
  assert.ok(text().includes('2 neu'), `Wochenraster: ${text()}`)
  await vonAussen({ 900301: 3 })
  assert.ok(!text().includes(' neu'), `Wochenraster zeichnet neu: ${text()}`)
  await weg()
  speicher.clear()
}
{
  /* useGesehen (Panel): der Wert folgt dem Stand. */
  function Stand({ id }: { id: number }) {
    const [bis] = useGesehen(id)
    return h('p', null, `bis ${bis ?? '-'}`)
  }
  const weg = await zeige(h(Stand, { id: 900301 }))
  assert.equal(text(), 'bis -')
  await vonAussen({ 900301: 7 })
  assert.equal(text(), 'bis 7', 'useGesehen übernimmt den Stand')
  await weg()
}
dom.entferne()
console.log('check-gesehen-verdrahtung: ok')
