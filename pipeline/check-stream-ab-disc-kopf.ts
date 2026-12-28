/**
 * Zusicherung (Daniel, 09.12.2026, Banana Fish):
 *  - Kein Stream mit Deutsch, aber ein künftiger Stream-Termin, und die Disc liegt schon auf Deutsch vor: die Überschrift des Kastens
 *    nennt beides („Im Stream ab ≈ 10.12.2026 · auf Disc schon auf Deutsch“). Ohne Disc-Beleg oder ohne künftigen Termin bleibt sie.
 *  - Eine Vorschaufolge (`nurFolge`, Akibapass-Dub-Preview Folge 1) zählt nicht als „schon im Stream“: weder im Kasten noch im
 *    Filter „verfügbar“; sie bleibt als Weg sichtbar.
 * Gerendert wird das echte `DetailPanel` (echter Übersetzer, echte Antwortrechnung) bei fester Uhr. Aufruf: `npm run check:logic`.
 */
import { act, createElement as h } from 'react'
import { createRoot } from 'react-dom/client'
import type { Release, Title } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { istVorschauFolge } from '../shared/vorschau-folge.ts'
import { ignoriereCss, installiereMiniDom, type MiniKnoten } from '../tools/mini-dom.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import { EMPTY_FILTERS, filterTitles } from '../web/src/lib/filters.ts'

festeUhr('2026-12-09T11:00:00Z')
const speicher = new Map<string, string>()
const ort = { hash: '', pathname: '/', search: '', href: 'http://x/', origin: 'http://x' }
class Beobachter {
  observe() {}
  unobserve() {}
  disconnect() {}
}
const lager = { getItem: (k: string) => speicher.get(k) ?? null, setItem: (k: string, w: string) => void speicher.set(k, w), removeItem: (k: string) => void speicher.delete(k) }
Object.assign(globalThis, { IntersectionObserver: Beobachter, history: { replaceState() {}, pushState() {}, state: null }, location: ort, localStorage: lager, sessionStorage: lager })
Object.assign(globalThis, { fetch: async () => ({ ok: false, status: 404, json: async () => ({}) }) })
ignoriereCss()
const { DetailPanel } = await import('../web/src/components/DetailPanel.tsx')
const { naechsterStreamStart, discSchonDeutsch } = await import('../web/src/components/detail/antwort-stream-disc.ts')
const { antwortKopf } = await import('../web/src/components/detail/antwort-kopf.tsx')
const { berechneAntwort } = await import('../web/src/components/detail/antwort-berechnen.ts')
const { translate } = await import('../web/src/lib/i18n.tsx')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/* Banana Fish, wörtlich aus dem Datenstand vom 09.12.2026 (Kennung auf Testbereich gesetzt, Bilder weggelassen). */
const AKIBA = 'https://www.akibapass.tv/exklusive-dub-previews/videos/banana-fish-s1e01-ein-idealer-tag-fur-bananenfische-de'
const bananaFish = (extra: Partial<Title> = {}): Title =>
  ({
    id: 900388,
    slug: 'banana-fish-900388',
    titleRomaji: 'BANANA FISH',
    titleDe: 'Banana Fish',
    format: 'TV',
    episodes: 24,
    jpYear: 2018,
    jpEnd: '2018-12-21',
    genres: [],
    keywords: [],
    dubConfidence: 'normal',
    streams: [],
    watchLinks: [
      { name: 'Akibapass', url: AKIBA, kind: 'stream', nurFolge: 1, zugang: 'abo' },
      { name: 'aniSearch', url: 'https://www.anisearch.de/article/204654,banana-fish-vol-2-2-limited-edition-blu-ray', kind: 'buy', zugang: 'kauf' },
    ],
    deErstausgabe: { von: '2026-08-21', publisher: 'peppermint anime', synchro: true },
    ...extra,
  }) as unknown as Title
/* Der Netflix-Termin aus demselben Datenstand. */
const netflix = (schedule: object = {}): Release =>
  ({
    slug: 'banana-fish-netflix',
    titleId: 900388,
    name: 'BANANA FISH',
    platform: 'netflix',
    platformUrl: 'https://www.netflix.com/title/81218604',
    releaseType: 'batch',
    dateMeaning: 'available-from',
    sprache: 'offen',
    schedule: { firstEpisodeDate: '2026-12-10', episodeCount: 24, episodeCountAssumed: true, estimated: true, ...schedule },
    year: 2026,
    sources: ['https://www.nudlaug.eu/2026/11/banana-fish-voraussichtlich-ab-10-dezember-bei-netflix-in-oesterreich-und-deutschland/'],
  }) as unknown as Release
/* Die Akibapass-Vorschau mit belegtem Deutsch für Folge 1 (Stand nach dem Akibapass-Sammler, 09.12.2026). */
const mitVorschauBeleg = (t: Title): Title => ({
  ...t,
  watchLinks: t.watchLinks!.map((w) => (w.url === AKIBA ? { ...w, dubRanges: [{ from: 1, to: 1, dub: true }], zugang: 'kostenlos' as const } : w)),
})

const dom = installiereMiniDom(
  { setTimeout, clearTimeout, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }), location: ort, scrollTo() {}, innerWidth: 390, getComputedStyle: () => ({}) } as never,
  () => ({}),
)
Object.assign(document, { querySelector: () => null, querySelectorAll: () => [], title: 'Start' })
const wurzel = createRoot(dom.wurzel as unknown as Element)
async function kopfVon(title: Title, releases: Release[]): Promise<{ kopf: string; text: string; w: MiniKnoten }> {
  const data = { titles: [title], titleById: new Map([[title.id, title]]), releases, releaseBySlug: new Map(releases.map((r) => [r.slug, r])), events: [], eventsByDate: new Map(), nurUntertitelByTitle: new Map(), releasesByTitle: new Map([[title.id, releases]]), meta: {} }
  const e = { data, titleId: title.id, favorites: new Set(), hidden: new Set(), onToggleFavorite() {}, onToggleHidden() {}, onClose() {}, onFilterBy() {}, onOpenTitle() {} }
  await act(async () => wurzel.render(h(DetailPanel as never, e as never)))
  await act(async () => void (await new Promise((fertig) => setTimeout(fertig, 5))))
  const text = dom.wurzel.textContent
  /* Die Überschrift steht vor dem Umschalter „Stream / Disc“. */
  const kopf = text.slice(text.indexOf('1 weitere Schreibweise') + '1 weitere Schreibweise'.length, text.indexOf('StreamDisc'))
  return { kopf, text, w: dom.wurzel }
}
const BEIDES = 'Im Stream ab ≈ 10.12.2026 · auf Disc schon auf Deutsch'

console.log('\nBanana Fish: Stream ab 10.12. (geschätzt), Disc seit 21.08. auf Deutsch')
{
  const { kopf, w } = await kopfVon(bananaFish(), [netflix()])
  pruefe('Überschrift nennt Stream-Start und Disc', kopf === BEIDES, kopf)
  const blase = w.finde((k) => k.getAttribute?.('data-ab-blase') != null)
  pruefe('Netflix-Pille trägt das Abzeichen „ab ≈ 10.12.“', blase.length === 1 && blase[0]!.textContent === 'ab ≈ 10.12.', blase.map((b) => b.textContent))
}
{
  const { kopf } = await kopfVon(bananaFish(), [netflix({ estimated: false })])
  pruefe('belegter Tag: ohne ≈', kopf === 'Im Stream ab 10.12.2026 · auf Disc schon auf Deutsch', kopf)
}

console.log('\nAnaloge Fälle: nichts behaupten, was nicht belegt ist')
{
  const { kopf } = await kopfVon(bananaFish({ deErstausgabe: { von: '2026-08-21', publisher: 'peppermint anime' } }), [netflix()])
  pruefe('Disc ohne Synchro-Beleg: kein „auf Disc schon auf Deutsch“', !kopf.includes('auf Disc schon'), kopf)
}
{
  const { kopf } = await kopfVon(bananaFish({ deErstausgabe: { von: '2026-12-10', publisher: 'peppermint anime', synchro: true } }), [netflix()])
  pruefe('Disc erst morgen: nicht „schon auf Deutsch“', !kopf.includes('auf Disc schon'), kopf)
}
{
  const { kopf } = await kopfVon(bananaFish(), [netflix({ firstEpisodeDate: '2026-12-09' })])
  pruefe('Stream startet heute: kein „Im Stream ab“', !kopf.includes('Im Stream ab'), kopf)
}
{
  const { kopf } = await kopfVon(bananaFish({ deErstausgabe: { von: '2026-08-21', publisher: 'Netflix', synchro: true } }), [netflix()])
  pruefe('Erstausgabe bei einem Streamingdienst ist keine Disc', !kopf.includes('auf Disc schon'), kopf)
}

console.log('\nVorschaufolge (nur Folge 1, Deutsch belegt) zählt nicht als „schon im Stream“')
{
  const { kopf, text } = await kopfVon(mitVorschauBeleg(bananaFish()), [netflix()])
  pruefe('Überschrift wie ohne Vorschau-Beleg', kopf === BEIDES, kopf)
  pruefe('kein „Alle 24 Folgen“ und kein „1 von 24“ im Kopf', !/Alle 24|1 von 24 Folgen auf/.test(kopf), kopf)
  pruefe('die Vorschau bleibt als Weg sichtbar („nur Folge 1“)', text.includes('Akibapass') && text.includes('nur Folge 1'), text.slice(0, 400))
}
{
  /* Ohne Erstausgabe: Die Überschrift ist dieselbe wie ohne Beleg an der Vorschau. */
  const ohne = bananaFish({ deErstausgabe: undefined })
  const mit = await kopfVon(mitVorschauBeleg(ohne), [netflix()])
  const vergleich = await kopfVon(ohne, [netflix()])
  pruefe('ohne Disc-Beleg: der Beleg an der Vorschau ändert die Überschrift nicht', mit.kopf === vergleich.kopf && !/von 24/.test(mit.kopf), [mit.kopf, vergleich.kopf])
}

console.log('\nFilter „verfügbar“: eine Vorschaufolge macht einen Titel nicht streambar')
{
  const nurVorschau = mitVorschauBeleg(bananaFish({ id: 900389 }))
  const mitStream = bananaFish({ id: 900390, watchLinks: [{ name: 'Akibapass', url: `${AKIBA}-ganz`, kind: 'stream', zugang: 'abo' }] } as Partial<Title>)
  const data = { releasesByTitle: new Map(), titleById: new Map(), releases: [], events: [] } as unknown as Dataset
  const ids = filterTitles([nurVorschau, mitStream], data, { ...EMPTY_FILTERS, availableOnly: true }, '2026-12-09', new Set()).map((t) => t.id)
  pruefe('nur der Titel mit ganzem Stream-Weg ist „verfügbar“', ids.join() === '900390', ids)
  const aus = filterTitles([nurVorschau, mitStream], data, { ...EMPTY_FILTERS, availableExcluded: true }, '2026-12-09', new Set()).map((t) => t.id)
  pruefe('„nicht verfügbar“ zeigt den Titel mit Vorschau allein', aus.join() === '900389', aus)
}

console.log('\nAnbieter-Pille im Panel: Netflix-Verweis ohne Urteil, belegter Start morgen')
{
  const NF = 'https://www.netflix.com/title/81218604'
  const titel = bananaFish({ streams: [{ platform: 'netflix', url: NF, kind: 'stream', zugang: 'abo' }] } as unknown as Partial<Title>)
  const { w } = await kopfVon(titel, [netflix({ estimated: false })])
  const blase = w.finde((k) => k.getAttribute?.('data-ab-blase') != null)
  pruefe('die Anbieter-Pille trägt „ab 10.12.“ als Abzeichen', blase.length === 1 && blase[0]!.textContent === 'ab 10.12.', blase.map((b) => b.textContent))
  const titelDe = bananaFish({ streams: [{ platform: 'netflix', url: NF, kind: 'stream', zugang: 'abo', dub: true }] } as unknown as Partial<Title>)
  const de = await kopfVon(titelDe, [netflix({ estimated: false })])
  pruefe('mit belegtem Deutsch: kein Abzeichen, kein Schild, der Kasten sagt „mit deutscher Synchro“', !de.w.finde((k) => k.getAttribute?.('data-ab-blase') != null).length && !de.text.includes('✓ Deutsch') && de.text.includes('mit deutscher Synchro'), de.text.slice(0, 300))
}

console.log('\nGanzer Stream-Weg mit Beleg zählt weiter (nur die Vorschau fällt heraus)')
{
  const ganz = bananaFish({ watchLinks: [{ name: 'Akibapass', url: `${AKIBA}-ganz`, kind: 'stream', zugang: 'abo', dubRanges: [{ from: 1, to: 24, dub: true }] }] } as Partial<Title>)
  const { kopf } = await kopfVon(ganz, [netflix()])
  pruefe('kein „Sprache offen“ und kein Disc-Satz, wenn ein ganzer Weg Deutsch belegt', !kopf.includes('Sprache offen') && !kopf.includes('auf Disc schon'), kopf)
}

console.log('\nVorschau und ganzer Weg beim selben Anbieter (eine Gruppe je Host), beide Reihenfolgen')
{
  const vorschau = { name: 'Akibapass', url: AKIBA, kind: 'stream', zugang: 'abo', nurFolge: 1, dubRanges: [{ from: 1, to: 1, dub: true }] }
  const ganzOffen = { name: 'Akibapass', url: `${AKIBA}-ganz`, kind: 'stream', zugang: 'abo' }
  const ganzDe = { ...ganzOffen, dubRanges: [{ from: 1, to: 24, dub: true }] }
  for (const [name, links, offen] of [
    ['Vorschau zuerst, ganzer Weg belegt', [vorschau, ganzDe], false],
    ['ganzer Weg zuerst, belegt', [ganzDe, vorschau], false],
    ['Vorschau zuerst, ganzer Weg ohne Urteil', [vorschau, ganzOffen], true],
    ['ganzer Weg zuerst, ohne Urteil', [ganzOffen, vorschau], true],
  ] as const) {
    const { kopf } = await kopfVon(bananaFish({ watchLinks: links } as unknown as Partial<Title>), [netflix()])
    pruefe(`${name}: ${offen ? 'Kopf sagt Stream ab … · Disc' : 'kein „Sprache offen“'}`, offen ? kopf.startsWith(BEIDES) : !kopf.includes('Sprache offen') && !kopf.includes('auf Disc schon'), kopf)
  }
  /* Ein Weg, dessen Deutsch nur über den Verweis mit derselben Adresse (`title.streams`) kommt, Kanal-Pille daneben. */
  const kanal = 'https://www.amazon.de/gp/video/detail/B0KANAL'
  const ueberVerweis = bananaFish({ streams: [{ platform: 'primevideo', url: kanal, kind: 'stream', zugang: 'abo', dub: true, kanal: 'Crunchyroll' }], watchLinks: [{ name: 'Amazon Prime (Crunchyroll)', url: kanal, kind: 'stream', zugang: 'abo' }] } as unknown as Partial<Title>)
  const k = await kopfVon(ueberVerweis, [netflix()])
  pruefe('Weg mit Deutsch über den Verweis derselben Adresse: kein „Sprache offen“', !k.kopf.includes('Sprache offen') && !k.kopf.includes('auf Disc schon'), k.kopf)
}

console.log('\nEine Gruppe aus Vorschau und ganzem Weg zählt nach dem ganzen Weg, nicht nach dem ersten Eintrag')
{
  const { alleOhneSprachbeleg } = await import('../web/src/components/detail/legende-zeilen.ts')
  const eintrag = (url: string, extra: object = {}) => ({ name: 'Akibapass', url, kind: 'stream', zugang: 'abo', ...extra })
  const vorschau = (extra: object = {}) => eintrag(AKIBA, { nurFolge: 1, ...extra })
  const ganz = (extra: object = {}) => eintrag(`${AKIBA}-ganz`, extra)
  const de = { dubRanges: [{ from: 1, to: 24, dub: true }] }
  const ohne = (eintraege: object[]) => alleOhneSprachbeleg([{ plattformen: [], streamWege: [{ shop: 'Akibapass', eintraege }], shops: [] }] as never, bananaFish(), [])
  pruefe('Vorschau mit Deutsch vorn, ganzer Weg ohne Urteil: ohne Sprachbeleg', ohne([vorschau(de), ganz()]))
  pruefe('Vorschau ohne Urteil vorn, ganzer Weg mit Deutsch: belegt', !ohne([vorschau(), ganz(de)]))
}

console.log('\nRegeln einzeln: nächster Stream-Start, Disc schon deutsch, Kopf ohne Datum oder „laut Anbieter“')
{
  const r = (platform: string, datum: string, extra: object = {}): Release => ({ ...netflix({ firstEpisodeDate: datum }), slug: `${platform}-${datum}`, platform, ...extra }) as Release
  const start = naechsterStreamStart([r('tv', '2026-12-10'), r('kino', '2026-12-10'), r('disc', '2026-12-10', { releaseType: 'disc' }), r('crunchyroll', '2026-12-11', { sprache: 'omu' }), r('crunchyroll', '2026-12-11', { sprache: 'erwartet' }), r('netflix', '2026-12-20'), r('prime', '2026-12-15'), r('joyn', '2026-12-09'), r('crunchyroll', '2026-12-31')], '2026-12-09')
  pruefe('frühester künftiger Stream-Termin ohne TV, Kino, Disc, OmU, erwartet und heute', start?.slug === 'prime-2026-12-15', start?.slug)
  pruefe('Disc am heutigen Tag erschienen zählt', discSchonDeutsch(bananaFish({ deErstausgabe: { von: '2026-12-09', publisher: 'peppermint anime', synchro: true } }), '2026-12-09'))
  const kauf = (kind: string) => bananaFish({ deErstausgabe: undefined, watchLinks: [{ name: 'Amazon', url: 'https://www.amazon.de/dp/B0H26RZXLW', kind, zugang: 'kauf', dubRanges: [{ from: 1, to: 12, dub: true }] }] } as Partial<Title>)
  pruefe('Kaufweg mit deutscher Spanne belegt die Disc', discSchonDeutsch(kauf('buy'), '2026-12-09'))
  pruefe('Stream-Weg mit deutscher Spanne ist keine Disc', !discSchonDeutsch(kauf('stream'), '2026-12-09'))
  const band = (datum: string, adresse: 'buyUrl' | 'platformUrl') => ({ ...r('disc', datum, { releaseType: 'disc' }), [adresse]: 'https://www.amazon.de/dp/B0H26RZXLW' }) as Release
  pruefe('Kaufweg, dessen Band erst morgen erscheint: noch nicht „schon auf Deutsch“', !discSchonDeutsch(kauf('buy'), '2026-12-09', [band('2026-12-10', 'buyUrl')]))
  pruefe('dasselbe über platformUrl', !discSchonDeutsch(kauf('buy'), '2026-12-09', [band('2026-12-10', 'platformUrl')]))
  pruefe('Band heute erschienen: zählt', discSchonDeutsch(kauf('buy'), '2026-12-09', [band('2026-12-09', 'buyUrl')]))
  pruefe('künftiger Band unter anderer Adresse hält den Kaufweg nicht auf', discSchonDeutsch(kauf('buy'), '2026-12-09', [{ ...band('2026-12-10', 'buyUrl'), buyUrl: 'https://www.amazon.de/dp/ANDERS' } as Release]))
  const kopfMitBand = await kopfVon(kauf('buy'), [netflix(), band('2026-12-20', 'buyUrl')])
  pruefe('Kasten: Kaufweg mit künftigem Band sagt nicht „auf Disc schon“', !kopfMitBand.kopf.includes('auf Disc schon'), kopfMitBand.kopf)
  const T = translate as never
  const eingabe = { antwort: { art: 'fertig', gesamt: 24 } as never, relativImSatz: (d: string) => d, T, betont: (x: string) => x, releases: [netflix()], folgenZahl: undefined, deSeitNeben: '', title: bananaFish() }
  pruefe('mit heute: der Kopf nennt beides', antwortKopf({ ...eingabe, ohneSprachbeleg: true, today: '2026-12-09' }).haupt === BEIDES)
  pruefe('ohne heute: alte Überschrift', antwortKopf({ ...eingabe, ohneSprachbeleg: true }).haupt === 'Anbieter, Sprache offen')
  const mitKauf = { ...eingabe, title: kauf('buy'), ohneSprachbeleg: true as const, today: '2026-12-09' }
  pruefe('Kopf: Kaufweg mit erschienenem Band nennt beides', antwortKopf({ ...mitKauf, releases: [netflix(), band('2026-12-01', 'buyUrl')] }).haupt === BEIDES)
  pruefe('Kopf: Kaufweg mit künftigem Band bleibt „Sprache offen“', antwortKopf({ ...mitKauf, releases: [netflix(), band('2026-12-20', 'buyUrl')] }).haupt === 'Anbieter, Sprache offen')
  pruefe('„Deutsch laut Anbieter“ bleibt', antwortKopf({ ...eingabe, ohneSprachbeleg: 'anbieter', today: '2026-12-09' }).haupt === 'Deutsch laut Anbieter')
}

console.log('\nistVorschauFolge: genau die Wege mit nurFolge')
pruefe('nurFolge 1 ist Vorschau', istVorschauFolge({ nurFolge: 1 }))
pruefe('nurFolge 0 ist auch eine gesetzte Angabe', istVorschauFolge({ nurFolge: 0 }))
pruefe('ohne nurFolge keine Vorschau', !istVorschauFolge({}))

console.log('\nAntwortrechnung: die Vorschau mit Beleg ändert Art und Zählung nicht')
{
  const ohne = berechneAntwort({ title: bananaFish(), releases: [netflix()], today: '2026-12-09', jetzt: new Date('2026-12-09T11:00:00Z') })
  const mit = berechneAntwort({ title: mitVorschauBeleg(bananaFish()), releases: [netflix()], today: '2026-12-09', jetzt: new Date('2026-12-09T11:00:00Z') })
  pruefe('gleiche Antwort mit und ohne Beleg an der Vorschau', JSON.stringify(mit) === JSON.stringify(ohne), [mit?.art, ohne?.art])
  /* Ein ganzer Weg mit Teilbereich zählt weiter: 12 von 24 (Gegenfall zu einem zu breiten Ausschluss). */
  const teil = bananaFish({ watchLinks: [{ name: 'Akibapass', url: `${AKIBA}-ganz`, kind: 'stream', zugang: 'abo', dubRanges: [{ from: 1, to: 12, dub: true }] }] } as Partial<Title>)
  const a = berechneAntwort({ title: teil, releases: [], today: '2026-12-09', jetzt: new Date('2026-12-09T11:00:00Z') }) as { art: string; raus?: number; gesamt?: number }
  pruefe('ganzer Weg Folge 1–12: „teilweise“, 12 von 24', a?.art === 'teilweise' && a.raus === 12 && a.gesamt === 24, a)
}

await act(async () => wurzel.unmount())
if (verletzt) {
  console.error(`\n✖ ${verletzt} Verletzung(en)`)
  process.exit(1)
}
console.log('\n✓ Kasten-Kopf Stream/Disc und Vorschaufolge in Ordnung')
