/**
 * Das Such-Paket (`such-varianten.ts`, 28.12.2026) lädt nur, wenn jemand sucht, und die Liste rechnet danach von selbst neu: „naruto deutsch“ aus einer
 * geteilten Adresse zeigt am Ende Naruto, in der Datenbank wie im Kalender. Die echten Hooks laufen auf dem Mini-DOM.
 * Aufruf: npx tsx pipeline/check-such-paket-lauf.ts
 */
import { act, createElement as h } from 'react'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { attrappeUhr, installiereMiniDom, zeitscheibeSofort } from '../tools/mini-dom.ts'
import type { Dataset } from '../web/src/lib/data.ts'

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  const gut = JSON.stringify(ist) === JSON.stringify(soll)
  if (!gut) fehler++
  console.log(`${gut ? '✓' : '✖'} ${name}${gut ? '' : ` — ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`}`)
}

const fenster = { ...attrappeUhr(), navigator: { userAgent: 'mini-dom' }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }
const dom = installiereMiniDom(fenster, () => ({}))
const zurueck = zeitscheibeSofort()
const { createRoot } = await import('react-dom/client')
const { useKalenderTermine, useTitelAnsicht } = await import('../web/src/lib/app-ansicht.ts')
const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')
const { sucheMitFundstellen } = await import('../web/src/lib/search.ts')

const titel = (id: number, titleDe: string) => ({ id, slug: `t-${id}`, titleDe, format: 'TV', genres: [], keywords: [], streams: [], dubConfidence: 'high' }) as unknown as Title
const TITEL = [titel(900001, 'Bleach'), titel(900002, 'Naruto'), titel(900003, 'One Piece')]
const RELEASES = TITEL.map((t) => ({ slug: `r-${t.id}`, titleId: t.id, name: t.titleDe, platform: 'crunchyroll', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-12-28' } }) as unknown as Release)
const data = {
  titles: TITEL,
  titleById: new Map(TITEL.map((t) => [t.id, t])),
  releases: RELEASES,
  releasesByTitle: new Map(RELEASES.map((r) => [r.titleId, [r]])),
  events: RELEASES.map((r) => ({ releaseSlug: r.slug, titleId: r.titleId, date: '2026-12-28', platform: 'crunchyroll', releaseType: 'weekly' }) as unknown as ReleaseEvent),
  nurUntertitelByTitle: new Map(),
} as unknown as Dataset
const FAVORITEN = new Set<number>()
const nichts = (): void => {}
const NACHGELADEN = { allTitles: TITEL, startTitel: undefined, ohneSynchro: undefined, cartoons: undefined, teil: undefined } as Parameters<typeof useTitelAnsicht>[0]['nachgeladen']

/** Ist das Paket da? Nur mit ihm trifft ein Nebenwort. */
const paketDa = (): boolean => sucheMitFundstellen(['Naruto'], 'naruto deutsch', () => [], (n) => [n]).length > 0

const stand = { datenbank: [] as number[], kalender: [] as number[] }
function Probe({ suche }: { suche: string }) {
  /* Je Eingabe ein Filterobjekt, wie es die Adresse liefert. */
  const filters = FILTER[suche] ??= { ...EMPTY_FILTERS, search: suche }
  stand.datenbank = useTitelAnsicht({ data, filters, today: '2026-12-28', favorites: FAVORITEN, grouped: false, setGrouped: nichts, zeigeOhneSynchro: false, setZeigeOhneSynchro: nichts, nachgeladen: NACHGELADEN }).titles.liste.map((t) => t.id - 900000)
  stand.kalender = useKalenderTermine(data, data, filters, '2026-12-28', FAVORITEN, false, true).eventListe.map((e) => e.titleId - 900000)
  return null
}
const FILTER: Record<string, typeof EMPTY_FILTERS> = {}
const wurzel = createRoot(dom.wurzel as unknown as Element)
const zeige = async (suche: string) => {
  await act(async () => wurzel.render(h(Probe, { suche })))
  /* Der Abruf des Pakets braucht echte Zeit. */
  for (let i = 0; i < 100 && suche && !paketDa(); i++) await act(() => new Promise<void>((weiter) => setImmediate(weiter)))
  await act(async () => {})
  return { ...stand }
}

pruefe('ohne Suche stehen alle da', await zeige(''), { datenbank: [1, 2, 3], kalender: [1, 2, 3] })
await new Promise((weiter) => setImmediate(weiter))
pruefe('ohne Suche lädt das Paket nicht', paketDa(), false)
pruefe('die Suche lädt es und rechnet danach neu', await zeige('naruto deutsch'), { datenbank: [2], kalender: [2] })
pruefe('die nächste Suche rechnet gleich damit', await zeige('op'), { datenbank: [3], kalender: [3] })
pruefe('Suche geleert: alle stehen wieder da', await zeige(''), { datenbank: [1, 2, 3], kalender: [1, 2, 3] })

await act(async () => wurzel.unmount())
zurueck()
dom.entferne()
console.log(`${fehler ? '✖' : '✓'} Such-Paket: ${fehler} Fehler`)
process.exit(fehler ? 1 : 0)
