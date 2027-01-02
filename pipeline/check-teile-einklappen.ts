/**
 * Zusicherung (02.01.2027, Naruto Shippuden: 20 Prime-Seiten, 1.080 px am Handy): Ab vier Teilen eines Anbieters steht zuerst eine Zeile mit allen Folgen,
 * die Teile klappen darunter auf.
 * - Die Zeile nennt nur Folgen, die ein Teil führt; je Zugang, Kanal und Sprache steht eine eigene.
 * - Sichtbar bleibt, was kein Teil ist: eine Seite ohne Folgen, mit Termin oder mit der ganzen Serie.
 * - Neben Teilen trägt eine Seite ohne Bereich keine Folgenzahl.
 * - Die vorgerenderten Titelseiten folgen derselben Regel.
 * Feste Zeit, keine Uhr, eigene Beispieldaten. Aufruf: `npm run check:logic`.
 */
import { act, createElement as h, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { ignoriereCss, installiereMiniDom, klicke } from '../tools/mini-dom.ts'
ignoriereCss()
await import('../web/src/lib/i18n-spaet.ts')
const { KastenPillen } = await import('../web/src/components/detail/antwort-kasten-teile.tsx')
const { dubZeilenVon } = await import('../web/src/components/detail/dub-zeilen.ts')
const { folgenAuskunft } = await import('../web/src/components/detail/folgen-angabe.ts')
const { zeilenGruppen } = await import('../web/src/components/detail/legende-zeilen.ts')
const { gruppeVon } = await import('../web/src/components/detail/stream-pillen.ts')
const { falteTeile, nebenTeilen, teilFolgen } = await import('../shared/teile-falten.ts')
const { sortiereNachZugang } = await import('../web/src/components/detail/wege-sortieren.ts')
const { streamZeilen } = await import('../web/src/components/detail/wege-zeilen.tsx')
const { translate } = await import('../web/src/lib/i18n.tsx')
const { body } = await import('./lib/termin-seite.ts')
const { titelInhalt } = await import('./lib/titel-seite.ts')
const { wegeEintraege } = await import('./lib/wege-liste.ts')

let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.log(`  ✗ ${name}\n      ist:  ${JSON.stringify(ist)}\n      soll: ${JSON.stringify(soll)}`)
}

const HEUTE = '2027-01-02'
const JETZT = new Date(`${HEUTE}T12:00:00Z`)
const seite = (asin: string): string => `https://www.amazon.de/gp/video/detail/${asin}`
const weg = (asin: string, rest: Partial<StreamLink> = {}): StreamLink => ({ platform: 'primevideo', url: seite(asin), dub: true, zugang: 'abo', ...rest }) as StreamLink
/** `von`–`bis`, mehrere Spannen hintereinander: `teil('A', 1, 13)`, `teil('B', 40, 47, 49, 52)`. */
const teil = (asin: string, ...grenzen: number[]): StreamLink => weg(asin, { dubRanges: Array.from({ length: grenzen.length / 2 }, (_, i) => ({ from: grenzen[2 * i]!, to: grenzen[2 * i + 1]!, dub: true })) })
const titel = (streams: StreamLink[], rest: Partial<Title> = {}): Title => ({ id: 900877, slug: 'probe', titleRomaji: 'Probe', titleDe: 'Probe', format: 'TV', jpYear: 2006, jpEnd: '2007-03-28', episodes: 47, genres: [], streams, ...rest }) as unknown as Title

/** Der Bereichskasten, verdrahtet wie im Panel. */
function kasten(title: Title, releases: Release[] = []): ReactNode {
  const sortiert = sortiereNachZugang({ title })
  const je = new Map(releases.map((r) => [r.platform as string, r]))
  const pillen = streamZeilen({
    sortiertNachZugang: sortiert,
    title,
    t: translate,
    today: HEUTE,
    folgenAngabeFuer: folgenAuskunft({ releases, title, t: translate, releaseJePlattform: je, today: HEUTE, jetzt: JETZT }),
    dubZeilen: dubZeilenVon({ title, t: translate, releases, today: HEUTE }),
    releaseJePlattform: je,
    streamReleases: [],
    releases,
    tvVorbei: [],
    jetzt: `${HEUTE}T13:00`,
  })
  const gruppen = new Map(zeilenGruppen(sortiert, title, releases))
  return h(KastenPillen, { pillen, mitBereichen: true, gruppeVon: (p: ReactNode) => gruppeVon(gruppen, p), kostenlosKopf: undefined, T: translate as never })
}

const text = (html: string): string => html.replace(/<span[^>]*sr-only[^>]*>.*?<\/span>/gs, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
/** Die Zeilen der Klappe und die sichtbaren Seiten-Knöpfe daneben, als Text. */
function bild(html: string): { klappe: string[]; seiten: string[] } {
  const [vor, ...rest] = html.split('<div data-seite')
  const knopf = /<button[^>]*data-teile-klappe.*?<\/button>/s.exec(vor!)?.[0] ?? ''
  return { klappe: knopf.split('<span data-teile-zeile').slice(1).map((z) => text(`<i${z}`).replace(/ ▾$/, '')), seiten: rest.map((s) => text(`<i${s}`)) }
}
const bildVon = (t: Title, releases: Release[] = []): ReturnType<typeof bild> => bild(renderToStaticMarkup(kasten(t, releases)))
const kanal = (s: StreamLink, name: string): StreamLink => ({ ...s, kanal: name })

console.log('Im Kasten')
const NANA = [teil('B0N1', 1, 12), teil('B0N2', 13, 24), teil('B0N3', 25, 36), teil('B0N4', 37, 47)]
gleich('vier Teile: eine Zeile mit allen Folgen, kein Teil sichtbar', bildVon(titel(NANA)), { klappe: ['Fg. 1–47 in 4 Teilen'], seiten: [] })
gleich('drei Teile bleiben einzeln', bildVon(titel(NANA.slice(0, 3))), { klappe: [], seiten: ['Fg. 1–12', 'Fg. 13–24', 'Fg. 25–36'] })
gleich('ein fehlender Teil und eine fehlende Folge bleiben Lücken', bildVon(titel([teil('B0L1', 1, 13), teil('B0L2', 27, 39), teil('B0L3', 40, 47, 49, 52), teil('B0L4', 53, 65)], { episodes: 65 })).klappe, ['Fg. 1–13, 27–47, 49–65 in 4 Teilen'])
gleich(
  'je Zugang eine Zeile',
  bildVon(titel([teil('B0Z1', 1, 12), teil('B0Z2', 13, 24), kanal(teil('B0Z3', 25, 36), 'Aniverse'), kanal(teil('B0Z4', 37, 47), 'aniverse')].map((s) => (s.kanal ? s : { ...s, imPrimeAbo: true })))).klappe,
  ['In Prime enthalten Fg. 1–24 in 2 Teilen', 'Aniverse-Kanal Fg. 25–47 in 2 Teilen'],
)
gleich('je Kanal eine Zeile', bildVon(titel(NANA.map((s, i) => kanal(s, i < 2 ? 'Aniverse' : 'ADN')))).klappe, ['Aniverse-Kanal Fg. 1–24 in 2 Teilen', 'ADN-Kanal Fg. 25–47 in 2 Teilen'])
gleich('Deutsch laut JustWatch am Weg steht bei den belegten', bildVon(titel(NANA.map((s, i) => (i % 2 ? { ...s, dub: undefined, dubQuelle: 'justwatch' as const, dubStand: '2026-12-01' } : s)))).klappe, ['Fg. 1–47 in 4 Teilen'])
gleich('ohne andere Seiten steht kein leeres Raster da', /<div class="grid[^"]*"><\/div>/.test(renderToStaticMarkup(kasten(titel(NANA)))), false)

const staffel = (asin: string, von: number, bis: number, dub?: true): StreamLink => weg(asin, { dub, teilBereich: { von, bis }, ...(dub ? { dubRanges: [{ from: von, to: bis, dub }] } : {}) })
const gemischt = [staffel('B0S1', 1, 12, true), staffel('B0S2', 13, 24, true), staffel('B0S3', 25, 36), staffel('B0S4', 37, 47, true)]
gleich('ein Teil mit offener Sprache ist zugeklappt zu sehen und zählt nicht als deutsch', bildVon(titel(gemischt)).klappe, ['Deutsch Fg. 1–24, 37–47 in 3 Teilen', 'Fg. 25–36 Sprache offen'])

const STEHT_AUS = { slug: 'probe-teil', titleId: 900877, platform: 'primevideo', platformUrl: seite('B0N4'), releaseType: 'weekly', schedule: { firstEpisodeDate: '2027-01-09', firstEpisodeNumber: 48, episodeCount: 2 }, sources: ['https://example.org/'] } as unknown as Release
const mitTermin = bildVon(titel([...NANA.slice(0, 3), teil('B0N3B', 30, 34), kanal(NANA[3]!, 'Aniverse')]), [{ ...STEHT_AUS, kanal: 'Aniverse' }])
gleich('eine Seite mit Kalenderknopf bleibt sichtbar', [mitTermin.klappe, mitTermin.seiten.length], [['Fg. 1–36 in 4 Teilen'], 1])
gleich(
  'derselbe Teil im Abo und zum Kauf: je Zugang eine Zeile',
  bildVon(titel(NANA.flatMap((s) => [{ ...s, imPrimeAbo: true }, { ...s, zugang: 'kauf' as const }]))).klappe,
  ['In Prime enthalten Fg. 1–47 in 4 Teilen', 'Kauf / Leihe Fg. 1–47 in 4 Teilen'],
)
gleich('unter „Kauf / Leihe“ steht der Zugang nicht noch einmal', bildVon(titel(NANA.map((s) => ({ ...s, zugang: 'kauf' as const })))).klappe, ['Fg. 1–47 in 4 Teilen'])
gleich('die Reihenfolge der Kanäle trennt nicht', bildVon(titel(NANA.map((s, i) => ({ ...s, kanaele: i % 2 ? ['Aniverse', 'ADN'] : ['ADN', 'Aniverse'] })))).klappe, ['ADN-Kanal Aniverse-Kanal Fg. 1–47 in 4 Teilen'])
const kommt = { ...STEHT_AUS, platformUrl: seite('B0S3'), schedule: { firstEpisodeDate: '2027-02-01', firstEpisodeNumber: 25, episodeCount: 12 } } as unknown as Release
gleich('ein Teil, der erst startet, bleibt sichtbar', bildVon(titel([...gemischt, staffel('B0S5', 48, 59, true)], { episodes: 59 }), [kommt]), { klappe: ['Deutsch Fg. 1–24, 37–59 in 4 Teilen'], seiten: ['ab 01.02. Flg. 25–36'] })
const imKauf = [1, 2, 3, 4].map((n) => ({ ...staffel(`B0V${n}`, n * 10, n * 10 + 9), zugang: 'kauf' as const }))
gleich('Teile mit „ab …“ statt einer Sprachangabe bleiben einzeln', bildVon(titel(imKauf), [{ ...kommt, platformUrl: undefined, schedule: { firstEpisodeDate: '2027-02-01', episodeCount: 47 } } as unknown as Release]), { klappe: [], seiten: [1, 2, 3, 4].map((n) => `Kauf / Leihe ab 01.02. Flg. ${n}0–${n}9`) })
const laeuft = { ...STEHT_AUS, platformUrl: undefined, schedule: { firstEpisodeDate: '2026-12-19', firstEpisodeNumber: 49, episodeCount: 2, estimated: true } } as unknown as Release
gleich('geschätzte Folgen („≈“) stehen nie als belegte in der Zeile', bildVon(titel([...NANA, { ...teil('B0N5', 48, 50), ergaenzteFolgen: [50] } as StreamLink], { episodes: 60, jpEnd: undefined, jpYear: undefined }), [laeuft]), { klappe: ['Fg. 1–47 in 4 Teilen'], seiten: ['≈ Fg. 48–50'] })
gleich('ein Teil ohne Adresse bleibt sichtbar („Link folgt“)', bildVon(titel([...NANA.slice(0, 3), teil('B0N5', 48, 50), weg('', { url: '', dubRanges: NANA[3]!.dubRanges })], { episodes: 50 })), { klappe: ['Fg. 1–36, 48–50 in 4 Teilen'], seiten: ['Fg. 37–47 Link folgt'] })
const OHNE = [weg('B0X1'), ...NANA]
gleich('eine Seite ohne Folgen bleibt sichtbar und trägt keine Zahl', bildVon(titel(OHNE)), { klappe: ['Fg. 1–47 in 4 Teilen'], seiten: ['Prime Video'] })
gleich('eine Seite mit der ganzen Serie bleibt sichtbar', bildVon(titel([teil('B0G1', 1, 47), ...NANA])), { klappe: ['Fg. 1–47 in 4 Teilen'], seiten: ['Fg. 1–47'] })
gleich('ohne Teile daneben bleibt die Zahl des Titels', text(renderToStaticMarkup(kasten(titel([weg('B0X1')])))).includes('≈ 47 Fg.'), true)

console.log('Bedienung')
{
  const dom = installiereMiniDom({ matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) } as never, () => ({}))
  const wurzel = createRoot(dom.wurzel as unknown as Element)
  const knopf = () => dom.wurzel.finde((k) => k.getAttribute('data-teile-klappe') !== null)[0]!
  const links = () => dom.wurzel.finde((k) => k.tagName === 'A').map((a) => /B0\w+/.exec(a.getAttribute('href')!)?.[0])
  const pfeil = () => knopf().textContent!.slice(-1)
  const lage = () => [knopf().getAttribute('aria-expanded'), links()]
  const zeige = (t: Title) => act(async () => wurzel.render(kasten(t)))
  await zeige(titel(NANA))
  gleich('zu Beginn zu, ohne Links der Teile', lage(), ['false', []])
  gleich('`aria-controls` zeigt auf ein vorhandenes Element', dom.wurzel.finde((k) => k.getAttribute('id') === knopf().getAttribute('aria-controls')).length, 1)
  gleich('der Knopf ist mindestens 44 px hoch', (knopf().getAttribute('class') ?? '').split(' ').includes('min-h-11'), true)
  gleich('kein Link und kein zweites Bedienelement im Knopf', knopf().finde((k) => k.tagName === 'A' || k.tagName === 'BUTTON' || k.getAttribute('tabindex') !== null).length, 0)
  await act(async () => klicke(dom.wurzel, knopf()))
  gleich('aufgeklappt zeigt der Pfeil nach oben', pfeil(), '▴')
  gleich('Antippen zeigt jeden Teil mit seinem Link', lage(), ['true', ['B0N1', 'B0N2', 'B0N3', 'B0N4']])
  await act(async () => klicke(dom.wurzel, knopf()))
  gleich('der Pfeil zeigt nach dem zweiten Antippen wieder nach unten', pfeil(), '▾')
  gleich('noch einmal klappt zu', lage(), ['false', []])
  await act(async () => klicke(dom.wurzel, knopf()))
  await zeige(titel(NANA.map((s) => ({ ...s, url: s.url.replace('B0N', 'B0M') }))))
  gleich('der nächste Titel im selben Panel startet zugeklappt', lage(), ['false', []])
  await zeige(titel(gemischt))
  gleich('auch das Schild „Deutsch Fg. …“ bringt kein zweites Bedienelement in den Knopf', knopf().finde((k) => k.getAttribute('tabindex') !== null).length, 0)
  await act(async () => wurzel.unmount())
  dom.entferne()
}

console.log('Regeln')
type Probe = { f?: [number, number][]; g?: string }
const falte = (seiten: Probe[][]): unknown => {
  const r = falteTeile(seiten, (w) => w.f && { folgen: w.f.map(([from, to]) => ({ from, to })), gruppe: w.g ?? '' })
  return r && { teile: r.teile.length, rest: r.rest.map((s) => seiten.indexOf(s)), zeilen: r.zeilen.map((z) => [z.folgen.map((x) => `${x.from}-${x.to}`).join(), z.anzahl]) }
}
const einzeln = (...f: [number, number][]): Probe[][] => f.map((x) => [{ f: [x] }])
const VIER = einzeln([1, 5], [6, 10], [11, 15], [16, 20])
gleich('mehr als halb so viele Zeilen wie Teile: nicht einklappen', falte(VIER.map(([w], i) => [{ ...w, g: ['a', 'b', 'c', 'c'][i] }])), undefined)
gleich('genau halb so viele: einklappen', falte(VIER.map(([w], i) => [{ ...w, g: i % 2 ? 'a' : 'b' }])), { teile: 4, rest: [], zeilen: [['1-5,11-15', 2], ['6-10,16-20', 2]] })
gleich('zwei Wege auf einer Seite zählen als ein Teil', falte([[{ f: [[1, 5]] }, { f: [[6, 10]] }], ...einzeln([11, 15], [16, 20], [21, 25])]), { teile: 4, rest: [], zeilen: [['1-25', 4]] })
gleich('eine Seite mit einem Weg ohne Folgen bleibt ganz draußen', falte([...VIER, [{ f: [[21, 25]] }, {}]]), { teile: 4, rest: [4], zeilen: [['1-20', 4]] })
gleich('die ganze Serie zählt nicht als vierter Teil', falte(einzeln([1, 15], [1, 5], [6, 10], [11, 15])), undefined)
gleich('ungeordnete und überlappende Teile', falte(einzeln([16, 20], [1, 6], [5, 10], [12, 15])), { teile: 4, rest: [], zeilen: [['1-10,12-20', 4]] })

gleich('belegte Folgen gehen vor dem Ausschnitt', teilFolgen({ dubRanges: [{ from: 2, to: 3, dub: true }], teilBereich: { von: 1, bis: 9 } }), [{ from: 2, to: 3, dub: true }])
gleich('mit einer Folge ohne deutschen Ton nennt der Weg sie selbst', teilFolgen({ dubRanges: [{ from: 1, to: 3, dub: true }, { from: 4, to: 5, dub: false }], teilBereich: { von: 1, bis: 5 } }), undefined)
gleich('ohne Angabe keine Folgen', teilFolgen({ dubRanges: [] }), undefined)

const neben = (s: Partial<StreamLink>, w: StreamLink, folgen: number | undefined = 47): boolean => nebenTeilen(weg('B0X1', s), [w], folgen)
gleich('andere Seite mit einem Teil', neben({}, NANA[0]!), true)
gleich('andere Seite mit allen Folgen', neben({}, teil('B0G1', 1, 47)), false)
gleich('andere Seite ohne deutschen Ton', neben({}, { ...NANA[0]!, dub: undefined }), false)
gleich('Teile nur im Kauf sagen nichts über das Abo', neben({}, { ...NANA[0]!, zugang: 'kauf' }), false)
gleich('ein Weg ohne Zugang zählt wie das Abo', neben({ zugang: undefined }, NANA[0]!), true)
gleich('Teile eines anderen Kanals sagen nichts', neben({}, kanal(NANA[0]!, 'Aniverse')), false)
gleich('derselbe Kanal in anderer Schreibweise', neben({ kanal: 'aniverse' }, kanal(NANA[0]!, 'Aniverse')), true)
gleich('dieselbe Seite', neben({ url: NANA[0]!.url }, NANA[0]!), false)
gleich('anderer Anbieter', neben({ platform: 'netflix' }, NANA[0]!), false)
gleich('ohne Adresse', neben({ url: undefined }, NANA[0]!), false)
gleich('unbekannte Folgenzahl: kein Urteil über Teile', neben({}, NANA[0]!, 0), false)
gleich('ohne Wege', nebenTeilen(weg('B0X1'), undefined, 47), false)

console.log('Vorgerenderte Seiten')
const umfeld = { krumenHtml: '', krumenJsonLd: '', aehnlichHtml: '' } as never
const listeAus = (html: string): string => text(/auf Deutsch läuft<\/h2>\s*<ul[^>]*>(.*?)<\/ul>\s*(?:<|$)/s.exec(html.replace(/<\/ul><\/details>/g, '</details>'))?.[1] ?? '')
const ohneTermin = (t: Title): string => titelInhalt(t, undefined, [], umfeld)
const NETFLIX = weg('', { platform: 'netflix', url: 'https://www.netflix.com/title/1' })
gleich('Titelseite: Teile unter einem Eintrag, je Link seine Folgen', listeAus(ohneTermin(titel([NETFLIX, ...NANA]))), 'Netflix Prime Video: Folgen 1–47 in 4 Teilen Prime Video — Folgen 1–12 Prime Video — Folgen 13–24 Prime Video — Folgen 25–36 Prime Video — Folgen 37–47')
gleich('Titelseite: kein leerer Eintrag für die eingeklappten Wege', wegeEintraege([NETFLIX, ...NANA], () => '').length, 2)
gleich('Titelseite: die Klappe steht an der Stelle des ersten Teils', listeAus(ohneTermin(titel([NANA[0]!, NETFLIX, ...NANA.slice(1)]))).startsWith('Prime Video: Folgen 1–47 in 4 Teilen'), true)
gleich('Titelseite: eingeklappt wird mit `<details>`', ohneTermin(titel(NANA)).split('<details>').length, 2)
gleich('Titelseite: zwei Teile bleiben offen und nennen ihre Folgen', [listeAus(ohneTermin(titel(NANA.slice(0, 2)))), ohneTermin(titel(NANA.slice(0, 2))).includes('<details>')], ['Prime Video — Folgen 1–12 Prime Video — Folgen 13–24', false])
gleich('Titelseite: ein einzelner Weg nennt nur den Anbieter', listeAus(ohneTermin(titel([NANA[0]!, NETFLIX]))), 'Prime Video Netflix')
gleich('Titelseite: eine einzelne Folge, eine Lücke', listeAus(ohneTermin(titel([teil('B0E1', 1, 1), teil('B0E2', 2, 5, 7, 9)]))), 'Prime Video — Folge 1 Prime Video — Folgen 2–5, Folgen 7–9')
gleich('Titelseite: dieselbe Seite je Staffel ist ein Teil, keine Klappe', ohneTermin(titel([1, 2, 3, 4].map((n) => staffel('B0S1', n * 10, n * 10 + 9, true)))).includes('<details>'), false)
const release = { ...STEHT_AUS, name: 'Probe', platform: 'netflix', platformUrl: NETFLIX.url, schedule: { firstEpisodeDate: '2027-01-09', episodeCount: 2 } } as unknown as Release
const mitTerminSeite = (t: Title): string => listeAus(body(release, t, undefined, HEUTE, [], t.id, 'probe', umfeld))
gleich('Terminseite: eingeklappt, und eine Seite ohne Bereich behauptet nicht alle Folgen', mitTerminSeite(titel(OHNE)), 'Prime Video — auf Deutsch Prime Video: Folgen 1–47 in 4 Teilen Prime Video — Folgen 1–12 auf Deutsch Prime Video — Folgen 13–24 auf Deutsch Prime Video — Folgen 25–36 auf Deutsch Prime Video — Folgen 37–47 auf Deutsch')
gleich('Terminseite: ein Weg für die ganze Serie sagt es weiter', mitTerminSeite(titel([NETFLIX])), 'Netflix — alle 47 Folgen auf Deutsch')
gleich('Terminseite: ein einteiliges Werk', mitTerminSeite(titel([NETFLIX], { episodes: 1 })), 'Netflix — die Folge auf Deutsch')
gleich('Terminseite: unbekannte Folgenzahl', mitTerminSeite(titel([NETFLIX], { episodes: undefined })), 'Netflix — auf Deutsch')

if (verletzt) {
  console.error(`check-teile-einklappen: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-teile-einklappen: in Ordnung')
