/**
 * Karte „Handlung“ im Detail-Panel (26.12.2026): nur unser Satz, nie der lange Text einer Quelle, kein Knopf „mehr anzeigen“, kein geliehener Text
 * eines anderen Teils; ohne Satz der Hinweis. Rendert das echte `DetailPanel` mit Gruppendateien, wie sie bis dahin ausgeliefert wurden (`de`, `en`
 * neben `satz`): Auch wenn ein Text ankäme, zeigte ihn die Karte nicht. Anime und Cartoons. Aufruf: `npm run check:logic`.
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'
import { synopsenDatei } from '../shared/synopsis-gruppe.ts'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HINWEIS = 'Zu diesem Titel liegt uns noch keine Handlung vor. Sobald es Infos gibt, tragen wir sie nach.'
const lang = (wer: string): string => `Langtext ${wer}. ${'Beide wollen Magier-Kaiser werden und trainieren jahrelang in verschiedenen Orden. '.repeat(6)}ENDEVOLL`
const quelle = { name: 'anisearch.de', url: 'https://www.anisearch.de/anime/1,x' }

/* Kennungen: Reihe 900100 (Staffel 1 bis 3), zwei Titel nur mit Englisch, zwei Cartoons, zwei Katalogtitel, einer mit gesperrter Datei. */
const [S1, S2, S3, NUR_EN, NUR_EN_2, KATALOG, KATALOG_MIT, GESPERRT] = [900100, 900101, 900102, 900113, 900114, 900125, 900126, 900137]
const [CARTOON, CARTOON_OHNE] = [-900110, -900111]
const EINTRAEGE: Record<number, object> = {
  [S1]: { de: lang('S1'), en: lang('en S1'), deSource: quelle, satz: 'Satz von Staffel 1.' },
  [S3]: { en: 'Sequel to Season 2.' },
  [NUR_EN]: { en: lang('en') },
  [NUR_EN_2]: { en: lang('en'), satz: 'Satz zum englischen Text.' },
  [KATALOG_MIT]: { de: lang('Katalog'), deSource: quelle },
  [CARTOON]: { de: lang('Cartoon'), deSource: { name: 'themoviedb.org', url: 'https://www.themoviedb.org/tv/1' }, satz: 'Satz des Cartoons.' },
  [CARTOON_OHNE]: { de: lang('Cartoon 2'), deSource: { name: 'themoviedb.org', url: 'https://www.themoviedb.org/tv/2' } },
}
const DATEIEN: Record<string, Record<number, object>> = {}
for (const [id, e] of Object.entries(EINTRAEGE)) (DATEIEN[`${synopsenDatei(Number(id))}.json`] ??= {})[Number(id)] = e
const GESPERRTE_DATEI = `${synopsenDatei(GESPERRT)}.json`

const ort = { hash: '', pathname: '/', search: '', href: 'http://x/', origin: 'http://x' }
const speicher = new Map<string, string>()
const lager = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => void speicher.set(k, w), removeItem: (k: string) => void speicher.delete(k) }
class Beobachter {
  observe() {}
  unobserve() {}
  disconnect() {}
}
async function netz(adresse: unknown) {
  const datei = /synopses\/([^?]+)/.exec(String(adresse))?.[1] ?? ''
  const rumpf = DATEIEN[datei]
  const status = datei === GESPERRTE_DATEI ? 403 : rumpf ? 200 : 404
  return { ok: status === 200, status, json: async () => rumpf ?? {}, text: async () => '' }
}
Object.assign(globalThis, { IntersectionObserver: Beobachter, ResizeObserver: Beobachter, history: { replaceState() {}, pushState() {}, state: null }, location: ort, localStorage: lager, sessionStorage: lager })
Object.assign(globalThis, { fetch: netz, cancelAnimationFrame() {}, requestAnimationFrame: () => 0 })
ignoriereCss()
const { DetailPanel } = await import('../web/src/components/DetailPanel.tsx')

const dom = installiereMiniDom(
  { ...attrappeUhr(), matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), location: ort, scrollTo() {}, innerWidth: 400, getComputedStyle: () => ({}) } as never,
  () => ({}),
)
Object.assign(document, { querySelector: () => null, querySelectorAll: () => [], title: 'Start' })
Object.assign(Object.getPrototypeOf(dom.wurzel), { querySelector: () => null, closest: () => null })

const titel = (id: number, mehr: object = {}): Title =>
  ({ id, slug: `t-${id}`, al: Math.abs(id), format: 'TV', jpYear: 2020, titleDe: `Titel ${id}`, genres: [], keywords: [], streams: [], watchLinks: [], ...mehr }) as unknown as Title
const REIHE = [S1, S2, S3].map((id, i) => titel(id, { franchiseId: S1, jpYear: 2020 + i, titleDe: `Probe Staffel ${i + 1}` }))

/** Die Karte „Handlung“ im echten Panel des Titels, `undefined` ohne Karte; `vorher` ist im selben Panel zuerst offen. */
async function karte(alle: Title[], id: number, vorher?: number): Promise<{ text: string; knoepfe: string[]; links: (string | null)[]; hinweis: boolean } | undefined> {
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const data = { titles: alle, titleById: new Map(alle.map((t) => [t.id, t])), releases: [], releaseBySlug: new Map(), events: [], eventsByDate: new Map(), nurUntertitelByTitle: new Map(), releasesByTitle: new Map(), meta: {} }
  const e = { data, favorites: new Set<number>(), hidden: new Set(), onToggleFavorite() {}, onToggleHidden() {}, onClose() {}, onFilterBy() {}, onOpenTitle() {} }
  for (const titleId of vorher === undefined ? [id] : [vorher, id]) {
    await act(async () => wurzel.render(h(DetailPanel as never, { ...e, titleId } as never)))
    await act(async () => void (await new Promise((fertig) => setTimeout(fertig, 5))))
  }
  const s = dom.wurzel.finde((k) => k.tagName === 'SECTION' && k.getAttribute('aria-label') === 'Handlung')[0]
  const stand = s && {
    text: s.textContent,
    knoepfe: s.finde((k) => k.tagName === 'BUTTON').map((k) => k.textContent),
    links: s.finde((k) => k.tagName === 'A').map((k) => k.getAttribute('href')),
    hinweis: s.finde((k) => k.getAttribute('data-handlung-offen') !== null).length > 0,
  }
  await act(async () => wurzel.unmount())
  return stand
}

for (const [name, alle, id, satz] of [
  ['Staffel 1 mit Satz und Langtext', REIHE, S1, 'Satz von Staffel 1.'],
  ['Cartoon mit Satz und TMDB-Text', [titel(CARTOON)], CARTOON, 'Satz des Cartoons.'],
  ['englischer Text und Satz', [titel(NUR_EN_2)], NUR_EN_2, 'Satz zum englischen Text.'],
] as const) {
  const k = await karte([...alle], id)
  pruefe(`${name}: der Satz steht da, kein Langtext, kein Hinweis`, !!k && k.text.includes(satz) && !k.text.includes('Langtext') && !k.text.includes('ENDEVOLL') && !k.hinweis, k)
  pruefe(`${name}: einziger Knopf ist die Quellenangabe, kein Link nach außen`, k?.knoepfe.join() === 'anime-kalender.de ⓘ' && k.links.length === 0, k)
}

for (const [name, alle, id] of [
  ['nur englischer Text', [titel(NUR_EN)], NUR_EN],
  ['Staffel 2 ohne Eintrag', REIHE, S2],
  ['Staffel 3 mit „Sequel to …“', REIHE, S3],
  ['Cartoon nur mit TMDB-Text', [titel(CARTOON_OHNE)], CARTOON_OHNE],
  ['Katalogtitel mit Text einer Quelle', [titel(KATALOG_MIT, { ohneSynchro: true })], KATALOG_MIT],
] as const) {
  const k = await karte([...alle], id)
  pruefe(`${name}: der Hinweis und sonst nichts`, k?.text === `Handlung${HINWEIS}` && k.hinweis && k.knoepfe.length === 0 && k.links.length === 0, k)
}

pruefe('Katalogtitel ohne deutsche Synchro und ohne Eintrag: keine Karte', (await karte([titel(KATALOG, { ohneSynchro: true })], KATALOG)) === undefined)
pruefe('Datei nicht ladbar: keine Karte, auch kein Hinweis (wir wissen es nicht)', (await karte([titel(GESPERRT)], GESPERRT)) === undefined)

/* Wechsel im offenen Panel */
const nachWechsel = await karte([...REIHE], S2, S1)
pruefe('Wechsel von Staffel 1 zu Staffel 2: der Hinweis, nicht mehr der Satz von Staffel 1', !!nachWechsel?.hinweis && !nachWechsel.text.includes('Satz von'), nachWechsel)
const nachFehlschlag = await karte([...REIHE, titel(GESPERRT)], GESPERRT, S1)
pruefe('Wechsel zu einem Titel, dessen Datei fehlschlägt: der Satz des vorigen steht nicht mehr da', nachFehlschlag === undefined, nachFehlschlag)

dom.entferne()
console.log(`check-handlung-satz-anzeige: ${verletzt === 0 ? 'alle Fälle grün' : `${verletzt} verletzt`}`)
process.exit(verletzt === 0 ? 0 : 1)
