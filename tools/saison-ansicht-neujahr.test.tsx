/**
 * Zusicherung (28.12.2026): Die echte Saison-Ansicht am 01.01.2027, von der geladenen Datei bis zur Überschrift.
 * „Aktuelle“ zeigt Erschienenes, Kommendes und ganz unten unter eigener Überschrift, was noch offen ist; der Ausblick zählt nicht mehr „Serien in Japan“
 * und behält die westliche Serie des Vorjahres.
 * Aufruf: `npx tsx tools/saison-ansicht-neujahr.test.tsx`
 */
import assert from 'node:assert/strict'
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { Release, Title } from '../shared/types.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import type { SaisonReiter } from '../web/src/lib/router.ts'
import { festeUhr } from './feste-uhr.ts'
import { ignoriereCss, installiereMiniDom, type MiniKnoten } from './mini-dom.ts'
ignoriereCss()
const { SaisonView } = await import('../web/src/components/SaisonView.tsx')

const g = globalThis as Record<string, unknown>
g.ResizeObserver = g.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} }
const dom = installiereMiniDom({ setTimeout: (...a: Parameters<typeof setTimeout>) => setTimeout(...a), clearTimeout: (id: number) => clearTimeout(id), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) } as never, () => ({}))
const zurueck = festeUhr('2027-01-01T11:00:00Z')

const dub = [{ platform: 'netflix', url: 'https://example.invalid/n', dub: true }]
const titel = (id: number, mehr: object): Title => ({ id, slug: `t${id}`, format: 'TV', titleRomaji: `Titel ${id}`, streams: dub, watchLinks: [], ...mehr }) as unknown as Title
const release = (titleId: number, firstEpisodeDate: string): Release => ({ titleId, slug: `r${titleId}`, platform: 'netflix', schedule: { firstEpisodeDate } }) as unknown as Release
const titles = [titel(900901, { jpYear: 2027, jpSeason: 'WINTER' }), titel(900902, { jpYear: 2027, jpSeason: 'WINTER' }), titel(900903, { jpYear: 2026, westlich: true })]
const releases = [release(900901, '2027-01-01'), release(900902, '2027-01-08'), release(900903, '2026-11-03')]
const data = { titles, releases, releasesByTitle: new Map(releases.map((r) => [r.titleId, [r]])) } as unknown as Dataset
const DATEIEN: Record<string, unknown> = {
  'saison.json': { jp: {}, katalog: [{ id: 900911, titleRomaji: 'Titel 900911', jpStart: '2027-01-01' }, { id: 900912, titleRomaji: 'Titel 900912', jpStart: '2027-01', angekuendigt: true }, { id: 900913, titleRomaji: 'Titel 900913', jpStart: '2027-01' }] },
  'saison-ausblick.json': { katalog: [{ id: 900914, titleRomaji: 'Titel 900914' }] },
}
g.fetch = async (adresse: string) => {
  const name = Object.keys(DATEIEN).find((n) => String(adresse).includes(n))
  return name ? new Response(JSON.stringify(DATEIEN[name])) : new Response('', { status: 404 })
}

const alleKnoten = (k: MiniKnoten): MiniKnoten[] => [k, ...k.childNodes.flatMap(alleKnoten)]
const texte = (...namen: string[]): string[] => alleKnoten(dom.wurzel as unknown as MiniKnoten).filter((k) => namen.includes(k.tagName)).map((k) => k.textContent)
const wurzel = createRoot(dom.wurzel as unknown as Element)
async function zeige(reiter: SaisonReiter): Promise<void> {
  await act(async () => wurzel.render(h(SaisonView, { key: reiter, data, favorites: new Set<number>(), oeffne: () => {}, reiter, setReiter: () => {} })))
  for (let i = 0; i < 5; i++) await act(async () => void (await new Promise((f) => setTimeout(f, 5))))
}

try {
  await zeige('jetzt')
  assert.deepEqual(texte('P'), ['3 Serien dieser Saison mit deutscher Fassung oder Ankündigung, 2 davon schon auf Deutsch. Noch offen: 2. Dort kennen wir noch keine deutsche Fassung.'])
  assert.deepEqual(texte('H2', 'LI'), [
    'Schon erschienen · 1', 'Titel 900901Auf DeutschDeutsch 01.01.Netflix',
    'Kommt noch · 2', 'Titel 900902Deutsch bestätigtDeutsch 08.01.Netflix', 'Titel 900912Deutsch angekündigtJapan Januar · Deutsch: Termin offen',
    'Noch offen · 2', 'Titel 900913noch offenJapan Januar', 'Titel 900911noch offenJapan 01.01.',
  ], '„Aktuelle“: auf Deutsch, angekündigt, zum Schluss noch offen')

  await zeige('ausblick')
  assert.deepEqual(texte('P'), ['2 Serien, 1 davon noch ohne Termin. „Noch offen“ heißt: Wir kennen noch keine deutsche Fassung.'])
  assert.deepEqual(texte('SUMMARY', 'LI'), ['2026, ohne Saison · 1', 'Titel 900903Auf DeutschDeutsch 03.11.2026Netflix', 'Ohne Termin · 1', 'Titel 900914'], 'Ausblick: die westliche Serie des Vorjahres bleibt')
} finally {
  zurueck()
  await act(async () => wurzel.unmount())
}
console.log('saison-ansicht-neujahr: ok')
