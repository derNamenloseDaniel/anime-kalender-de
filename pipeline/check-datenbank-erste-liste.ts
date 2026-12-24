/**
 * **Die Liste der Datenbank erscheint nie aus dem Kern** (24.12.2026, Lauf 51528339665: Titelseite `#/datenbank?t=21` mit CLS 0,293).
 * Bis die geladenen Titel (Kopfdatei, Kacheln, `titles.json`) durchgerechnet sind, hält `useTitelAnsicht` noch die Rechnung aus dem Kern. Galt die Ansicht
 * da schon als geladen, zeichnete sie einen Augenblick lang die Karten des Kerns; führt der Kern vorn einen Titel, den die Liste nicht zeigt, sprangen alle Karten.
 * Der echte Hook läuft auf dem Mini-DOM; jeder Durchlauf wird mitgeschrieben, denn der Fehler steht nur in einem einzelnen.
 * Aufruf: `npx tsx pipeline/check-datenbank-erste-liste.ts`; Tor: `tools/check-logic-liste.txt`.
 */
import { act, createElement as h } from 'react'
import type { Title } from '../shared/types.ts'
import { attrappeUhr, installiereMiniDom, zeitscheibeSofort } from '../tools/mini-dom.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import type { FilterState } from '../web/src/lib/filters.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const fenster = { ...attrappeUhr(), navigator: { userAgent: 'mini-dom' }, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }
const dom = installiereMiniDom(fenster, () => ({}))
const zurueck = zeitscheibeSofort()
const { createRoot } = await import('react-dom/client')
const { useTitelAnsicht } = await import('../web/src/lib/app-ansicht.ts')
const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')

const titel = (id: number, genre = 'Action') => ({ id, slug: `t-${id}`, titleRomaji: `Titel ${id}`, format: 'TV', genres: [genre], keywords: [], streams: [], dubConfidence: 'high' }) as unknown as Title
/* 900001 und 900002 stehen nur im Kern (wie 202282 am 24.12.2026), 900005 und 900006 nur in der geladenen Liste. */
const KERN = [900001, 900002, 900003, 900004].map((id) => titel(id))
const KOPF = [titel(900003), titel(900004, 'Drama'), titel(900005), titel(900006, 'Drama')]
const VOLL = [...KOPF, titel(900007), titel(900008, 'Drama')]
const data = { titles: KERN, titleById: new Map(KERN.map((t) => [t.id, t])), releasesByTitle: new Map(), events: [], nurUntertitelByTitle: new Map() } as unknown as Dataset
const zahlen = { ergebnisse: 6, mitSynchro: 6, zahlen: {} }
const FAVORITEN = new Set<number>()
const nichts = (): void => {}

type Nachgeladen = Parameters<typeof useTitelAnsicht>[0]['nachgeladen']
const OHNE = { allTitles: undefined, startTitel: undefined, ohneSynchro: undefined, cartoons: undefined, teil: undefined } as Nachgeladen
/** Je Durchlauf, was die Seite zeichnet: `laedt` oder die Kennungen der Karten. */
const verlauf: string[] = []
function Probe({ nachgeladen, filters }: { nachgeladen: Nachgeladen; filters: FilterState }) {
  const a = useTitelAnsicht({ data, filters, today: '2026-12-24', favorites: FAVORITEN, grouped: false, setGrouped: nichts, zeigeOhneSynchro: false, setZeigeOhneSynchro: nichts, nachgeladen })
  verlauf.push(a.geladen ? a.titles.liste.map((t) => t.id - 900000).join() : 'laedt')
  return null
}
const starte = () => {
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const zeige = async (nachgeladen: Nachgeladen, filters: FilterState = EMPTY_FILTERS): Promise<string[]> => {
    verlauf.length = 0
    await act(async () => wurzel.render(h(Probe, { nachgeladen, filters })))
    return verlauf.filter((z, i) => z !== verlauf[i - 1])
  }
  return { zeige, ende: () => act(async () => wurzel.unmount()) }
}
const DRAMA = { ...EMPTY_FILTERS, genres: ['Drama'] }

console.log('\nOffenes Panel: Kern, Kopfdatei, volle Titel')
{
  const { zeige, ende } = starte()
  const kern = await zeige(OHNE)
  pruefe('nur der Kern: die Ansicht lädt', kern.join('|') === 'laedt', kern)
  const kopf = await zeige({ ...OHNE, startTitel: KOPF, teil: zahlen })
  pruefe('Kopfdatei da: laden, dann ihre Karten, nie die des Kerns', kopf.join('|') === 'laedt|3,4,5,6', kopf)
  const voll = await zeige({ ...OHNE, allTitles: VOLL })
  pruefe('volle Titel da: die Karten bleiben stehen, bis die neue Liste gerechnet ist (keine Ladeanzeige dazwischen)', voll.join('|') === '3,4,5,6|3,4,5,6,7,8', voll)
  const gefiltert = await zeige({ ...OHNE, allTitles: VOLL }, DRAMA)
  pruefe('ein Filter: die alte Liste bleibt stehen, bis die neue da ist', gefiltert.join('|') === '3,4,5,6,7,8|4,6,8', gefiltert)
  await ende()
}

console.log('\nFilter, solange nur die Kopfdatei da ist')
{
  const { zeige, ende } = starte()
  await zeige(OHNE)
  await zeige({ ...OHNE, startTitel: KOPF, teil: zahlen })
  const wartet = await zeige({ ...OHNE, startTitel: KOPF, teil: zahlen }, DRAMA)
  pruefe('die Kopfdatei trägt den Filter nicht: die Ansicht lädt', wartet.join('|') === 'laedt', wartet)
  const voll = await zeige({ ...OHNE, allTitles: VOLL }, DRAMA)
  pruefe('volle Titel da: laden, dann die gefilterte Liste, nie die Rechnung davor', voll.join('|') === 'laedt|4,6,8', voll)
  await ende()
}

console.log('\nTitel schon beim ersten Zeichnen da')
{
  const { zeige, ende } = starte()
  const sofort = await zeige({ ...OHNE, allTitles: VOLL })
  pruefe('am Ende stehen alle Karten, davor nie andere', sofort.at(-1) === '3,4,5,6,7,8' && sofort.every((z) => ['laedt', '3,4,5,6,7,8'].includes(z)), sofort)
  await ende()
}

zurueck()
dom.entferne()
if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-datenbank-erste-liste: ok (Kopfdatei, volle Titel, Filter, erstes Zeichnen)')
