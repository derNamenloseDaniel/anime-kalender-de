// Zusicherung (Issue 7938): Das Panel holt `geschichte.json` selbst, zeigt nur die Einträge des offenen Titels und versucht es nach einem Fehlschlag neu.
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import assert from 'node:assert/strict'
import type { Dataset } from '../web/src/lib/data.ts'
import { ignoriereCss, installiereMiniDom, klicke, type MiniKnoten } from './mini-dom.ts'
ignoriereCss()
await import('../web/src/lib/i18n-spaet.ts')
const { Neuigkeiten } = await import('../web/src/components/detail/neuigkeiten.tsx')

const g = globalThis as Record<string, unknown>
g.ResizeObserver = g.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }
const dom = installiereMiniDom({ matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) } as never, () => ({}))

const eintrag = (platform: string, am = '2023-02-09') => ({ art: 'lief', am, platform, beleg: { url: 'https://x.test/a', name: 'x.test' } })
const SECHS = [2026, 2025, 2024, 2023, 2022, 2021].map((jahr) => eintrag(jahr === 2021 ? 'disneyplus' : 'netflix', `${jahr}-02-09`))
const abrufe: string[] = []
let kaputt = true
g.fetch = async (adresse: string) => {
  abrufe.push(String(adresse))
  if (!String(adresse).includes('geschichte.json')) return new Response('[]')
  if (kaputt) return new Response('', { status: 404 })
  return new Response(JSON.stringify({ 1: [eintrag('netflix')], 2: [eintrag('disneyplus')], 4: SECHS }))
}

const daten = { releaseBySlug: new Map(), releases: [], releasesByTitle: new Map(), titleById: new Map() } as unknown as Dataset
const text = (): string => (dom.wurzel as unknown as { textContent: string }).textContent
const ruhe = async () => {
  for (let i = 0; i < 5; i++) await act(async () => void (await new Promise((f) => setTimeout(f, 5))))
}
const zeige = async (titelId: number, key: string) => {
  await act(async () => wurzel.render(h(Neuigkeiten, { key, data: daten, titelId })))
  await ruhe()
}

const wurzel = createRoot(dom.wurzel as unknown as Element)
await zeige(1, 'a')
assert.ok(abrufe.some((a) => a.includes('geschichte.json')), 'das Panel fordert die Datei an')
assert.equal(text(), '', 'Fehlschlag: keine Karte')

kaputt = false
await zeige(1, 'b')
assert.ok(text().includes('Netflix') && !text().includes('Disney+'), 'nach dem Fehlschlag neu geholt, nur der eigene Titel')
act(() => wurzel.render(h(Neuigkeiten, { key: 'b', data: daten, titelId: 2 })))
assert.equal(text(), '', 'Titelwechsel: die Einträge des alten Titels sind sofort weg')
await zeige(2, 'b')
assert.ok(text().includes('Disney+') && !text().includes('Netflix'), 'Titelwechsel: die Einträge des neuen Titels')
await zeige(3, 'b')
assert.equal(text(), '', 'Titel ohne Geschichte: keine Karte')
assert.equal(abrufe.filter((a) => a.includes('geschichte.json')).length, 2, 'eine gelungene Datei wird nicht noch einmal geholt')

// Sechs Einträge: fünf stehen offen, der Knopf öffnet und schließt den Rest.
const alleKnoten = (k: MiniKnoten): MiniKnoten[] => [k, ...k.childNodes.flatMap(alleKnoten)]
const wurzelKnoten = dom.wurzel as unknown as MiniKnoten
const knopf = () => alleKnoten(wurzelKnoten).find((k) => k.tagName === 'BUTTON' && k.attribute.has('aria-expanded'))!
await zeige(4, 'c')
assert.ok(knopf().textContent === 'Alle 6 Meldungen' && !text().includes('Disney+'), 'zu: fünf offen, der Knopf nennt die Zahl')
await act(async () => klicke(wurzelKnoten, knopf()))
assert.ok(knopf().textContent === 'weniger anzeigen' && text().includes('Disney+'), 'auf: der sechste steht da')
await act(async () => klicke(wurzelKnoten, knopf()))
assert.ok(!text().includes('Disney+'), 'zweiter Klick: wieder zu')

console.log('ok titel-geschichte-panel')
