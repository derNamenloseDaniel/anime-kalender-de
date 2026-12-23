/**
 * „Demnächst“ nach Erscheinungsart (Issue 7902, Variante B): echte Liste (`ordneListe`), echtes Raster (`DbRaster`) und die echte Ansicht
 * (`DatabaseView`) auf dem Mini-DOM. Geprüft: Bereiche und Reihenfolge, Zahlen, Abzeichen statt Pille, Streifen „Synchro angekündigt“,
 * eigene Karte je angekündigter Staffel, Anbieter zum gezeigten Termin, Überschriften und Listen. Aufruf: `npm run check:logic`.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release, Title } from '../shared/types.ts'
import { attrappeUhr, ignoriereCss, installiereMiniDom } from '../tools/mini-dom.ts'
ignoriereCss()
const { ordneListe } = await import('../web/src/lib/db-liste.ts')
const { DbRaster } = await import('../web/src/components/db-bedienung.tsx')
const { spanne } = await import('../web/src/components/db-demnaechst.tsx')
const { abzeichenVon, erscheinungsArt, terminPlattform } = await import('../web/src/lib/db-demnaechst.ts')
const { emptyLists } = await import('../web/src/lib/filters.ts')

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-10-11'
const t = (id: number, titleDe: string, mehr: object = {}) => ({ id, titleDe, format: 'TV', jpYear: 2026, jpSeason: 'FALL', streams: [], watchLinks: [], genres: [], coverImage: `https://bild.invalid/${id}.jpg`, ...mehr }) as unknown as Title
const termin = (titleId: number, platform: string, releaseType: string, tag: string) =>
  ({ slug: `r-${titleId}-${platform}-${tag}`, titleId, name: `T${titleId}`, platform, releaseType, schedule: { firstEpisodeDate: tag, episodeCount: 1 } }) as unknown as Release
const ank = { platform: 'crunchyroll', omuAb: '2026-10-03', synchro: 'angekuendigt', quellen: ['https://beleg.invalid/de'], stand: '2026-09-15' }

const titel = [
  t(1, 'Strom', {}), t(2, 'Lichtspiel', { streams: [{ platform: 'primevideo' }] }), t(3, 'Scheibe'), t(5, 'Beides'), t(6, 'Sendung'),
  t(7, 'Angesagt', { os: true, ankuendigung: ank }),
  t(8, 'Verlag', { os: true, synchroAnkuendigung: { anbieter: 'KSM', zeitraum: '2027', quelle: 'https://beleg.invalid/ksm', stand: '2026-08-02' } }),
  t(9, 'Nur Untertitel', { os: true, ankuendigung: { ...ank, synchro: 'offen' } }),
  t(10, 'Längst da', { franchiseId: 10, deErstausgabe: { von: '2020-01-01', bis: '2020-03-01' } }),
  t(11, 'Längst da Staffel 2', { franchiseId: 10, os: true, ankuendigung: ank }),
  t(12, 'Ohne Beleg', { os: true, ankuendigung: { ...ank, quellen: [] } }),
  t(20, 'Geplant ohne Ton', { os: true }),
  t(21, 'Angesagt mit Ton', { ankuendigung: ank, streams: [{ platform: 'netflix' }] }),
]
const releasesByTitle = new Map<number, Release[]>()
for (const r of [
  termin(1, 'netflix', 'weekly', '2027-01-06'), termin(2, 'primevideo', 'batch', '2026-12-30'), termin(2, 'kino', 'movie', '2026-10-15'), termin(2, 'disc', 'disc', '2026-12-18'),
  termin(3, 'disc', 'disc', '2026-12-04'), termin(5, 'adn', 'batch', '2026-11-27'), termin(5, 'disc', 'disc', '2026-11-27'), termin(6, 'tv', 'movie', '2026-12-25'),
  termin(20, 'disc', 'disc', '2026-12-20'),
]) releasesByTitle.set(r.titleId, [...(releasesByTitle.get(r.titleId) ?? []), r])

const gruppen = (zusammen: boolean) => {
  const reihen = new Map<number, Title[]>()
  for (const x of titel) reihen.set((zusammen && x.franchiseId) || x.id, [...(reihen.get((zusammen && x.franchiseId) || x.id) ?? []), x])
  return [...reihen.values()].map((members) => ({ main: members[0]!, members }))
}
const { liste, zahlen } = ordneListe(gruppen(true), 'relevanz', '', releasesByTitle, HEUTE)
const bald = liste.filter((e) => e.art === 'bald')

console.log('\nListe: Bereiche unter „Demnächst“')
pruefe('feste Reihenfolge Stream, Kino, Disc, Fernsehen, Ohne Termin; je Bereich nächster Termin zuerst, ohne Termin nach Namen',
  bald.map((e) => `${e.bereich}:${e.main.id}`).join() === 'stream:5,stream:1,kino:2,disc:3,disc:20,tv:6,angekuendigt:7,angekuendigt:21,angekuendigt:11,angekuendigt:8', bald.map((e) => `${e.bereich}:${e.main.id}`))
pruefe('Zahlen: „Demnächst“ samt Bereichen, die umgezogenen fehlen unter „Ohne bekannten Termin“', zahlen.bald === 10 && zahlen.stream === 2 && zahlen.kino === 1 && zahlen.disc === 2 && zahlen.tv === 1 && zahlen.angekuendigt === 4 && zahlen.unbekannt === 2, zahlen)
pruefe('nur Untertitel und ohne Quelle bleiben unter „Ohne bekannten Termin“', liste.filter((e) => e.art === 'unbekannt').map((e) => e.main.id).sort().join() === '12,9')
pruefe('die erschienene Reihe bleibt unter „Schon erschienen“, die angekündigte Staffel hat ihre eigene Karte ohne doppelte Staffelmarke (der Name trägt sie schon)',
  liste.some((e) => e.art === 'erschienen' && e.main.id === 10) && bald.find((e) => e.main.id === 11)?.staffel === undefined && bald.find((e) => e.main.id === 11)?.members.length === 1)
{
  const namen = [t(30, 'Reihe', { franchiseId: 30 }), t(31, 'Reihe: Nachschlag', { franchiseId: 30, os: true, ankuendigung: ank }), t(32, 'Reihe: Drittes', { franchiseId: 30, format: 'TV' })]
  const r = ordneListe([{ main: namen[0]!, members: namen }], 'relevanz', '', new Map(), HEUTE).liste
  const eigene = r.find((e) => e.bereich === 'angekuendigt')!
  pruefe('Reihe ohne Termin: die angekündigte Staffel zieht um, die Reihe behält die übrigen Teile', eigene.main.id === 31 && r.find((e) => e.art === 'unbekannt')?.members.map((m) => m.id).join() === '30,32', r.map((e) => [e.art, e.members.map((m) => m.id)]))
  pruefe('die eigene Karte nennt ihre Staffel', /^Staffel/.test(eigene.staffel ?? ''), eigene.staffel)
}
pruefe('ohne Zusammenfassung dieselben Karten unter „Demnächst“', ordneListe(gruppen(false), 'relevanz', '', releasesByTitle, HEUTE).liste.filter((e) => e.art === 'bald').map((e) => e.main.id).join() === bald.map((e) => e.main.id).join())
pruefe('andere Sortierung und Suche: keine Bereiche', ordneListe(gruppen(true), 'titel', '', releasesByTitle, HEUTE).liste.every((e) => !e.bereich) && ordneListe(gruppen(true), 'relevanz', 'x', releasesByTitle, HEUTE).liste.every((e) => !e.bereich))

console.log('\nRegel')
pruefe('Stream und Disc am selben Tag: Stream mit „+ Disc“', JSON.stringify(erscheinungsArt(releasesByTitle.get(5)!, '2026-11-27', HEUTE)) === '{"art":"stream","auchDisc":true}')
pruefe('Abzeichen: Jahr nur, wenn es ein anderes ist', abzeichenVon({ ab: '2027-01-06' }, HEUTE)?.haupt === '06.01.27' && abzeichenVon({ ab: '2026-12-04' }, HEUTE)?.haupt === '04.12.')
pruefe('Anbieter zum Termin: Kino, nicht der frühere Stream; ausgeschlossen: keiner', terminPlattform(releasesByTitle.get(2)!, '2026-10-15', 'kino', HEUTE, () => true) === 'kino' && terminPlattform(releasesByTitle.get(2)!, '2026-10-15', 'kino', HEUTE, () => false) === undefined)
pruefe('Spalten: kurze Bereiche teilen sich die Reihe, volle nehmen die Breite', spanne(1) === 'col-span-1' && spanne(2) === 'col-span-2' && spanne(5).endsWith('lg:col-span-5') && spanne(6) === 'col-span-full')

console.log('\nRaster: Markup')
const rest = { data: { releasesByTitle } as never, today: HEUTE, grouped: true, favorites: new Set<number>(), hidden: new Set<number>(), onToggleFavorite() {}, onToggleHidden() {}, onOpenTitle() {}, share: async () => {}, copiedSlug: undefined }
const html = renderToStaticMarkup(h(DbRaster, { liste, zahlen, ...rest })).replaceAll('<!-- -->', '')
const ueberschriften = [...html.matchAll(/<h([23])[^>]*>([^<]*)/g)].map((m) => `${m[1]} ${m[2]!.trim()}`)
pruefe('Überschriften in Reihenfolge: h2 Demnächst, dann h3 je Bereich, dann die nächsten Gruppen', ueberschriften.join('|') === '2 Demnächst|3 Stream|3 Kino|3 Disc|3 Fernsehen|3 Ohne Termin|2 Schon erschienen|2 Ohne bekannten Termin', ueberschriften)
pruefe('je Bereich eine Liste, jede Karte ein Eintrag', (html.match(/<ul /g) ?? []).length === 5 && (html.match(/<li /g) ?? []).length === 10)
const bereich = (art: string) => new RegExp(`data-bereich="${art}"[\\s\\S]*?</section>`).exec(html)![0]
pruefe('Abzeichen statt Pille „ab …“: Datum, „+ Disc“, anderes Jahr', !/>ab \d\d\.\d\d\./.test(html) && bereich('stream').includes('27.11. + Disc') && bereich('stream').includes('06.01.27') && bereich('tv').includes('25.12.'))
pruefe('Zeitraum der Quelle im Abzeichen', bereich('angekuendigt').includes('>2027<'))
pruefe('„Ohne Termin“: Streifen „Synchro angekündigt“, keine Marke „angekündigt“, Hinweis „merken“ bleibt',
  (bereich('angekuendigt').match(/>Synchro angekündigt</g) ?? []).length === 3 && !bereich('angekuendigt').includes('>angekündigt<') && !bereich('angekuendigt').includes('keine deutsche Synchro') && bereich('angekuendigt').includes('merken → Bescheid bei Synchro'))
pruefe('„Ohne Termin“ wiederholt „Termin unbekannt“ nicht', !bereich('angekuendigt').includes('Termin unbekannt'))
pruefe('anderswo bleibt der Streifen „keine deutsche Synchro“', bereich('disc').includes('keine deutsche Synchro') && !bereich('disc').includes('Synchro angekündigt'))
pruefe('Abzeichen steht über dem Streifen (ein Stapel)', bereich('disc').indexOf('data-abzeichen') < bereich('disc').indexOf('keine deutsche Synchro'))
pruefe('Kino-Karte nennt Kino, nicht Prime Video', bereich('kino').includes('Kino') && !bereich('kino').includes('Prime Video'), bereich('kino').slice(-300))
pruefe('Ausschlüsse gelten auch für den Anbieter zum Termin', !renderToStaticMarkup(h(DbRaster, { liste, zahlen, ...rest, ausgeschlossen: { ...emptyLists(), platforms: ['kino'] } })).includes('>Kino</span>'))
{
  const erste = renderToStaticMarkup(h(DbRaster, { liste: liste.slice(0, 1), zahlen, ...rest })).replaceAll('<!-- -->', '')
  pruefe('erste Seite aus der Kopfdatei: Zahl und Breite des Bereichs gelten schon für die ganze Liste', /Stream <span[^>]*>· 2</.test(erste) && /data-bereich="stream" class="[^"]*col-span-2/.test(erste), erste.slice(0, 500))
}

console.log('\nAnsicht: DatabaseView bindet das Raster ein')
const uhr = attrappeUhr()
const dom = installiereMiniDom({ ...uhr, matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) }, () => ({ src: '', srcset: '', sizes: '', decode: () => Promise.resolve() }))
{
  const { DatabaseView } = await import('../web/src/components/DatabaseView.tsx')
  const { EMPTY_FILTERS } = await import('../web/src/lib/filters.ts')
  const { todayIso } = await import('../shared/time.ts')
  /* Die Ansicht rechnet mit „heute“: die Termine liegen weit vorn. */
  const weit = new Map<number, Release[]>([[1, [termin(1, 'netflix', 'weekly', '2999-01-06')]], [6, [termin(6, 'tv', 'movie', '2999-12-25')]]])
  const nichts = () => {}
  const props = { data: { releasesByTitle: weit, meta: {}, titles: titel, releases: [] } as never, titles: [titel[0]!, titel[4]!], grouped: true, onGroupedChange: nichts, ohneSynchro: false, onOhneSynchroChange: nichts, ohneSynchroLaedt: false, favorites: new Set<number>(), hidden: new Set<number>(), onToggleFavorite: nichts, onToggleHidden: nichts, onOpenTitle: nichts, suche: '', onSortChange: nichts, filters: EMPTY_FILTERS, onFiltersChange: nichts, onHinweisLoesen: nichts }
  const ansicht = renderToStaticMarkup(h(DatabaseView, props)).replaceAll('<!-- -->', '')
  pruefe(`Vorgabe (Relevanz ohne Suche, heute ${todayIso()}): die Ansicht zeigt Bereiche mit Abzeichen`, ansicht.includes('data-bereich="stream"') && ansicht.includes('data-bereich="tv"') && ansicht.includes('06.01.99'), ansicht.slice(-1500))
  pruefe('nach Titel sortiert: keine Bereiche', !renderToStaticMarkup(h(DatabaseView, { ...props, gewaehlt: 'titel' as const })).includes('data-bereich='))
}
dom.entferne()

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\n„Demnächst“ nach Erscheinungsart: alles in Ordnung.')
