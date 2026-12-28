/**
 * Das Such-Paket (`such-varianten.ts`, 28.12.2026) lädt nur, wenn jemand sucht, und die Liste rechnet danach von selbst neu: „naruto deutsch“ aus einer
 * geteilten Adresse zeigt am Ende Naruto, in der Datenbank wie im Kalender. Scheitert der Abruf, bleibt die wörtliche Suche, und die nächste Eingabe
 * versucht es wieder. Das Antippen des Suchfelds holt das Paket vorab. Die echten Hooks und das echte Feld laufen auf dem Mini-DOM.
 * Aufruf: npx tsx pipeline/check-such-paket-lauf.ts
 */
import { registerHooks } from 'node:module'
import { act, createElement as h } from 'react'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import { attrappeUhr, feuere, installiereMiniDom, zeitscheibeSofort, type MiniKnoten } from '../tools/mini-dom.ts'
import type { Dataset } from '../web/src/lib/data.ts'

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  const gut = JSON.stringify(ist) === JSON.stringify(soll)
  if (!gut) fehler++
  console.log(`${gut ? '✓' : '✖'} ${name}${gut ? '' : ` — ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`}`)
}

/* Zählt die Abrufe des Pakets; `offline` lässt sie scheitern wie ein fehlendes Netz. */
const netz = { offline: true, abrufe: 0 }
registerHooks({
  resolve(ziel, kontext, weiter) {
    if (!ziel.endsWith('/such-varianten.ts')) return weiter(ziel, kontext)
    netz.abrufe++
    if (netz.offline) throw new Error('kein Netz')
    return weiter(ziel, kontext)
  },
})

const fenster = { ...attrappeUhr(), navigator: { userAgent: 'mini-dom' }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }
const dom = installiereMiniDom(fenster, () => ({}))
/* Ohne „oninput“ hält React den Browser für uralt und fragt beim Fokus nach „attachEvent“. */
Object.assign(document, { oninput: null })
const zurueck = zeitscheibeSofort()
const { createRoot } = await import('react-dom/client')
const { useKalenderTermine, useTitelAnsicht } = await import('../web/src/lib/app-ansicht.ts')
const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')
const { sucheMitFundstellen } = await import('../web/src/lib/search.ts')
const { Suchfeld } = await import('../web/src/components/Suchfeld.tsx')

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
  for (let i = 0; i < (netz.offline ? 5 : 100) && suche && !paketDa(); i++) await act(() => new Promise<void>((weiter) => setImmediate(weiter)))
  await act(async () => {})
  return { ...stand }
}

pruefe('ohne Suche stehen alle da', await zeige(''), { datenbank: [1, 2, 3], kalender: [1, 2, 3] })
await new Promise((weiter) => setImmediate(weiter))
pruefe('ohne Suche lädt das Paket nicht', netz.abrufe, 0)

/* Ohne Netz */
pruefe('Abruf scheitert: der Name trifft weiter wörtlich', await zeige('naruto'), { datenbank: [2], kalender: [2] })
pruefe('ein Abruf je Ansicht, nicht in Schleife', netz.abrufe, 2)
pruefe('Abruf scheitert: ein Nebenwort trifft nichts, nichts bricht', await zeige('naruto deutsch'), { datenbank: [], kalender: [] })
pruefe('die nächste Eingabe versucht es wieder', netz.abrufe, 4)

/* Antippen des Suchfelds */
{
  const knoten = document.createElement('div') as unknown as MiniKnoten
  const feldWurzel = createRoot(knoten as unknown as Element)
  await act(async () => feldWurzel.render(h(Suchfeld, { wert: '', setzen: nichts, platzhalter: 'Suche', className: '' })))
  const feld = knoten.finde((k) => k.tagName === 'INPUT')[0]!
  pruefe('das Feld allein lädt nichts', netz.abrufe, 4)
  await act(async () => feuere(knoten, 'focusin', feld))
  pruefe('Antippen lädt das Paket vorab', netz.abrufe, 5)
  await act(async () => feldWurzel.unmount())
}

/* Netz wieder da */
netz.offline = false
pruefe('die Suche lädt es und rechnet danach neu', await zeige('naruto german'), { datenbank: [2], kalender: [2] })
pruefe('die nächste Suche rechnet gleich damit', await zeige('op'), { datenbank: [3], kalender: [3] })
pruefe('Suche geleert: alle stehen wieder da', await zeige(''), { datenbank: [1, 2, 3], kalender: [1, 2, 3] })

await act(async () => wurzel.unmount())
zurueck()
dom.entferne()
console.log(`${fehler ? '✖' : '✓'} Such-Paket: ${fehler} Fehler`)
process.exit(fehler ? 1 : 0)
