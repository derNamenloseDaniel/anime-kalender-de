/**
 * Verdrahtung im echten Panel (Prüfer-Auflage PR 5844, 04.12.2026): `DetailPanel` reicht `!title` an `usePanelPlatzhalter`, und
 * `useReihenmitglied` fragt `franchises.json` nur an, wenn der Titel fehlt. Solange `titles.json` unterwegs ist (Direktaufruf in der Datenbank),
 * gilt: bekannter Titel (zwei Fälle) löst keinen Abruf der Reihe aus; unbekannter Titel (zwei Fälle) holt sie sofort und zeigt Name aus der Reihe im Platzhalter.
 * Gerendert wird das echte `DetailPanel` auf dem Mini-DOM. Aufruf: npx tsx pipeline/check-panel-reihe-abruf.ts (läuft in `check:logic`).
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'

const speicher = new Map<string, string>()
const ort = { hash: '', pathname: '/', search: '', href: 'http://x/', origin: 'http://x' }
class Beobachter {
  observe() {}
  unobserve() {}
  disconnect() {}
}
const lager = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => void speicher.set(k, w), removeItem: (k: string) => void speicher.delete(k) }
const gefragt: string[] = []
const freigabe: Array<() => void> = []
const REIHE = { 900700: [{ id: 900711, name: 'Reihenname Eins' }, { id: 900712, name: 'Reihenname Zwei' }] }
const abruf = async (a: unknown) => {
  const adresse = String(a)
  if (adresse.includes('franchises')) {
    gefragt.push('franchises')
    return { ok: true, status: 200, json: async () => REIHE }
  }
  if (adresse.includes('titles.json')) {
    gefragt.push('titles')
    await new Promise<void>((f) => freigabe.push(f))
    return { ok: true, status: 200, json: async () => [] }
  }
  return { ok: false, status: 404, json: async () => ({}) }
}
Object.assign(globalThis, { IntersectionObserver: Beobachter, ResizeObserver: Beobachter, history: { replaceState() {}, pushState() {}, state: null }, location: ort, localStorage: lager, sessionStorage: lager, fetch: abruf })
ignoriereCss()
const { DetailPanel } = await import('../web/src/components/DetailPanel.tsx')
const { loadAllTitles } = await import('../web/src/lib/data.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titelMit = (id: number) =>
  ({ id, slug: `probe-${id}`, format: 'TV', jpYear: 2023, titleDe: `Bekannt ${id}`, genres: [], keywords: [], dubConfidence: 'high', streams: [] }) as unknown as Title
const dom = installiereMiniDom(
  { ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), location: ort, scrollTo() {}, innerWidth: 400, getComputedStyle: () => ({}) } as never,
  () => ({}),
)
Object.assign(document, { querySelector: () => null, querySelectorAll: () => [], title: 'Start' })
const wurzel = createRoot(dom.wurzel as unknown as Element)
const data = { titles: [] as Title[], titleById: new Map<number, Title>(), releases: [], releaseBySlug: new Map(), events: [], eventsByDate: new Map(), nurUntertitelByTitle: new Map(), releasesByTitle: new Map(), meta: {} }
const e = (titleId: number) => ({ data, titleId, favorites: new Set(), hidden: new Set(), onToggleFavorite() {}, onToggleHidden() {}, onClose() {}, onFilterBy() {}, onOpenTitle() {} })
const zeige = async (titleId: number) => {
  await act(async () => wurzel.render(h(DetailPanel as never, e(titleId) as never)))
  await act(async () => new Promise((f) => setTimeout(f, 30)))
  return (dom.wurzel.textContent ?? '').replace(/\s+/g, ' ')
}

/* `titles.json` läuft (wie in der Datenbank), antwortet aber erst am Ende. */
const titelLauf = loadAllTitles(data as never)
titelLauf.catch(() => {})
await act(async () => new Promise((f) => setTimeout(f, 10)))
pruefe('Vorbereitung: titles.json ist angefordert, franchises.json nicht', gefragt.join() === 'titles', gefragt)

/* Rolle „Titel bekannt“: zwei Fälle, die Reihe wird nicht geholt. */
for (const id of [900701, 900702]) {
  data.titleById.set(id, titelMit(id))
  data.titles.push(titelMit(id))
  const text = await zeige(id)
  pruefe(`bekannter Titel ${id}: Panel zeigt den Titel`, text.includes(`Bekannt ${id}`), text.slice(0, 200))
  pruefe(`bekannter Titel ${id}: franchises.json nicht angefordert (wartet auf titles.json)`, !gefragt.includes('franchises'), gefragt)
}

/* Rolle „Titel fehlt“: zwei Fälle, Name aus der Reihe im Platzhalter, sofort geholt. */
for (const [id, name] of [[900711, 'Reihenname Eins'], [900712, 'Reihenname Zwei']] as const) {
  const text = await zeige(id)
  pruefe(`unbekannter Titel ${id}: franchises.json angefordert`, gefragt.includes('franchises'), gefragt)
  pruefe(`unbekannter Titel ${id}: Platzhalter zeigt den Namen aus der Reihe`, text.includes(name), text.slice(0, 300))
}

freigabe.forEach((f) => f())
await act(async () => wurzel.unmount())
dom.entferne()
if (verletzt) {
  console.error(`${verletzt} Verletzung(en).`)
  process.exit(1)
}
console.log('check-panel-reihe-abruf: ok (Reihe nur bei fehlendem Titel sofort, sonst erst nach titles.json)')
