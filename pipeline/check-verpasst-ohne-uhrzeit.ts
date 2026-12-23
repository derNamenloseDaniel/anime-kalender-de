/**
 * Wochentermin ohne Uhrzeit (Issue 7904): „Verpasst?“, „gesehen bis“ und „N neu“ zählen ihn wie Kasten und Pille erst ab 23:59 in Berlin.
 * Gerendert werden Reiter und Panel-Feld mit ihrer eigenen Uhr, bei verstellter Gerätezeitzone. Läuft in `check:logic`.
 */
import assert from 'node:assert/strict'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { ReleaseEvent, Title } from '../shared/types.ts'

const speicher = new Map<string, string>()
const g = globalThis as Record<string, unknown>
g.window = { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), addEventListener() {}, removeEventListener() {} }
g.localStorage = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, v: string) => void speicher.set(k, v), removeItem: (k: string) => void speicher.delete(k) }

await import('../web/src/lib/i18n-spaet.ts')
const { VerpasstView } = await import('../web/src/components/verpasst/VerpasstView.tsx')
const { Fortschritt } = await import('../web/src/components/detail/fortschritt.tsx')
const { gesehenSchreiben } = await import('../web/src/lib/gesehen.ts')

const ID = 900201
const UHR_ID = 900202
const termin = (titleId: number, episode: number, date: string, time?: string): ReleaseEvent => ({
  id: `e${titleId}-${episode}`,
  releaseSlug: `r${titleId}`,
  titleId,
  episode,
  date,
  time,
  platform: 'netflix',
  releaseType: 'weekly',
  name: `Titel ${titleId}`,
})
const events = [termin(ID, 12, '2026-12-17'), termin(ID, 13, '2026-12-24'), termin(UHR_ID, 1, '2026-12-17'), termin(UHR_ID, 2, '2026-12-24', '18:00')]
const titles = [{ id: ID, titleDe: 'Ohne Uhrzeit', episodes: 13 }, { id: UHR_ID, titleDe: 'Mit Uhrzeit', episodes: 2 }] as Title[]
const data = { events, titles, titleById: new Map(titles.map((t) => [t.id, t])), releasesByTitle: new Map() }
/* Die neue Folge ist bei beiden das Einzige, was offen sein kann. */
gesehenSchreiben(ID, 12)
gesehenSchreiben(UHR_ID, 1)

const reiter = (id: number): string => renderToStaticMarkup(h(VerpasstView, { data: data as never, favorites: new Set([id]), oeffne() {} }))
const feld = (id: number): string => renderToStaticMarkup(h(Fortschritt, { data: data as never, title: titles.find((t) => t.id === id)!, antwort: undefined }))
const obergrenze = (id: number): string | undefined => / max="(\d+)"/.exec(feld(id))?.[1]

function um(utc: string, pruefe: () => void): void {
  const zurueck = festeUhr(utc)
  pruefe()
  zurueck()
}

/* Berlin ist im Dezember UTC+1; die Gerätezeitzone liegt mal weit davor, mal weit dahinter. */
for (const zone of ['Europe/Berlin', 'Pacific/Auckland', 'America/Los_Angeles']) {
  process.env.TZ = zone
  um('2026-12-24T11:00:00Z', () => {
    assert.ok(!reiter(ID).includes('Ohne Uhrzeit'), `${zone} 12:00: nichts verpasst`)
    assert.equal(obergrenze(ID), '12', `${zone} 12:00: „gesehen bis“ 12 von 13`)
    assert.ok(!feld(ID).includes('1 neu'), `${zone} 12:00: kein „neu“`)
    assert.ok(!reiter(UHR_ID).includes('Mit Uhrzeit'), `${zone} 12:00: Uhrzeit 18:00 noch nicht da`)
  })
  um('2026-12-24T17:00:00Z', () => {
    assert.ok(reiter(UHR_ID).includes('Folge 2'), `${zone} 18:00: Termin mit Uhrzeit zählt ab dieser`)
    assert.equal(obergrenze(UHR_ID), '2')
    assert.equal(obergrenze(ID), '12')
  })
  um('2026-12-24T22:58:00Z', () => assert.equal(obergrenze(ID), '12', `${zone} 23:58: noch 12`))
  um('2026-12-24T22:59:00Z', () => {
    assert.ok(reiter(ID).includes('Folge 13'), `${zone} 23:59: Folge 13 im Reiter`)
    assert.equal(obergrenze(ID), '13', `${zone} 23:59: 13 von 13`)
    assert.ok(feld(ID).includes('1 neu'), `${zone} 23:59: „1 neu“`)
  })
}
console.log('check-verpasst-ohne-uhrzeit: ok')
