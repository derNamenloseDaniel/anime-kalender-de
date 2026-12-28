/**
 * Verdrahtung im Bau (N186, 28.12.2026): `ergaenzeTermineAusNewsUndTv` macht aus Zeilen von Monatsübersicht und Verschiebungstabelle neue Disc-Termine,
 * schreibt die übrigen mit Grund nach `data/proposals/nicht-zugeordnet.json` und lässt Handeinträge in Ruhe. An der Basis entstand kein Termin und keine
 * Meldung. Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`); die Tage liegen im Jahr 2999, damit die echte Uhr des Bauschritts nichts ändert.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'disc-uebersicht-'))
process.env.AK_ROOT = wurzel

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const UEBERSICHT = 'https://www.anime2you.de/news/9186157/disc-neuheiten-januar-2999/'
const TABELLE = 'https://www.anime2you.de/news/9187082/termine-verschoben/'
const SHOP = 'https://animoon-publishing.de/products/'
const kopf = { publishedAt: '2998-12-25', category: 'disc', platforms: [], dates: [], dub: 'unklar' }
const zeile = (titel: string) => ({ datum: '2999-01-25', titel, label: 'animoon-publishing', format: 'serie', medium: 'blu-ray', edition: '', kauf: `${SHOP}a` })
const VORSCHLAEGE = [
  { ...kopf, articleTitle: 'Anime-Neuheiten im Januar 2999', articleUrl: UEBERSICHT, discZeilen: [zeile('Unbekanntes Werk'), zeile('Nukiwelt – Vol. 2'), zeile('Nukiwelt – Vol. 1')] },
  { ...kopf, articleTitle: 'Zwei Blu-ray-Termine verschoben', articleUrl: TABELLE, verschiebungen: [{ titel: 'Hexen – Vol. 1', alt: '2999-01-11', neu: '2999-02-08', verlag: 'KSM Anime', kauf: `${SHOP}h1` }, { titel: 'Hexen – Vol. 3', alt: '2999-02-08', neu: '2999-03-08', verlag: 'KSM Anime', kauf: `${SHOP}h3` }] },
]
const FEED = { ...kopf, category: 'streaming', platforms: ['netflix'], dub: 'zugesagt', articleTitle: '»Anderes Werk« startet bei Netflix', articleUrl: 'https://www.anime2you.de/news/9000002/anderes-werk/', dates: [{ iso: '2999-01-20', context: '»Anderes Werk« startet am 20. Januar 2999 mit deutscher Synchronisation bei Netflix.' }] }
const FEED2 = { ...FEED, articleTitle: '»Zweites Werk« startet bei Netflix', articleUrl: 'https://www.anime2you.de/news/9000003/zweites-werk/', dates: [{ iso: '2999-01-21', context: '»Zweites Werk« startet am 21. Januar 2999 mit deutscher Synchronisation bei Netflix.' }] }
const titel = (id: number, name: string): [number, Title] => [id, { id, franchiseId: id, titleDe: name, format: 'TV', jpYear: 2998 } as Title]
const hand = (slug: string, titleId: number, name: string, tag: string): Release =>
  ({ slug, titleId, name, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: tag }, year: 2999, sources: ['https://www.anime2you.de/news/9000001/alt/'], buyUrl: `${SHOP}hand` }) as Release

async function main(): Promise<void> {
  mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data', 'proposals', 'anime2you.json'), JSON.stringify({ proposals: [...VORSCHLAEGE, FEED, FEED2] }))
  /* aniSearch hat Vol. 3 später gelesen als die Meldung, und den Termin gab es schon in einem früheren Bau: derselbe Schritt wie für Handeinträge. */
  writeFileSync(join(wurzel, 'data', 'quellen-historie.json'), JSON.stringify({ 'auto-uebersicht-900012-vol3': [{ url: TABELLE, name: 'anime2you.de', gesehenAm: '2998-12-25', sagt: '2999-03-08', stand: 'aktuell' }] }))
  writeFileSync(join(wurzel, 'data', 'disc-ausgaben.json'), JSON.stringify({ 900012: [{ edition: 'Hexen - Vol. 3/3 [Blu-ray]', datum: '2999-03-15', url: 'https://www.anisearch.de/article/900013,hexen-vol-3', format: 'Blu-ray', kurz: 'Vol. 3/3' }] }))
  writeFileSync(join(wurzel, 'data', 'anisearch-artikel.json'), JSON.stringify({ 900013: { ean: '4000000900013', publisher: 'KSM', umfang: 'Einzelnes Vol.', fetchedAt: '2998-12-28T05:00:00.000Z' } }))
  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')
  const releases = [hand('nuki-vol1', 900011, 'Nukiwelt – Vol. 1', '2999-01-25'), hand('hexen-vol1', 900012, 'Hexen – Vol. 1', '2999-01-11')]
  try {
    ergaenzeTermineAusNewsUndTv({ titles: new Map([titel(900010, 'Anderes Werk'), titel(900014, 'Zweites Werk'), titel(900011, 'Nukiwelt'), titel(900012, 'Hexen')]), releases })
  } finally {
    console.log = alt
  }
  gleich('Bau: die Feed-Meldung steht weiter im Protokoll', zeilen.find((z) => z.includes('automatisch aus Anime2You'))?.replace(/^.*?(\d+ Termine)/, '$1'), '2 Termine automatisch aus Anime2You übernommen: Anderes Werk (netflix, 2999-01-20), Zweites Werk (netflix, 2999-01-21)')
  gleich('Bau: zwei neue Termine, die Handeinträge bleiben, die Verschiebung greift zuerst, aniSearch danach', releases.filter((r) => r.platform === 'disc').map((r) => [r.slug, r.schedule.firstEpisodeDate, r.publisher ?? '', r.buyUrl]), [
    ['nuki-vol1', '2999-01-25', '', `${SHOP}hand`],
    ['hexen-vol1', '2999-02-08', '', `${SHOP}hand`],
    ['auto-uebersicht-900011-vol2', '2999-01-25', 'AniMoon Publishing', `${SHOP}a`],
    ['auto-uebersicht-900012-vol3', '2999-03-15', 'KSM Anime', `${SHOP}h3`],
  ])
  const { eintraege } = JSON.parse(readFileSync(join(wurzel, 'data', 'proposals', 'nicht-zugeordnet.json'), 'utf8')) as { eintraege: { titel: string; artikel: string; grund?: string }[] }
  gleich('Bau: die nicht zuordenbare Zeile steht mit Grund in der Liste', eintraege.map((e) => [e.titel, e.artikel, e.grund?.split(':')[0]]), [['Unbekanntes Werk', UEBERSICHT, 'ohneTitel']])
  const { discsAusListenImBau } = await import('./lib/disc-aus-uebersicht.ts')
  const nur = [hand('nuki-vol1', 900011, 'Nukiwelt – Vol. 1', '2999-01-25')]
  console.log = () => undefined
  const offen = discsAusListenImBau(nur, new Map([titel(900011, 'Nukiwelt')]), VORSCHLAEGE, {})
  console.log = alt
  gleich('Aufruf allein: hängt den neuen Termin an und gibt nur die offenen Zeilen zurück', [nur.map((r) => r.slug), offen.map((o) => o.titel)], [['nuki-vol1', 'auto-uebersicht-900011-vol2'], ['Unbekanntes Werk', 'Hexen – Vol. 1', 'Hexen – Vol. 3']])
  gleich('Bau: Protokollzeile mit allen Zahlen', zeilen.find((z) => z.includes('aus Übersichten'))?.replace(/^.*?(\d+ Disc-Termine aus)/, '$1'), '2 Disc-Termine aus Übersichten und Verschiebungstabellen: Nukiwelt – Vol. 2 (2999-01-25), Hexen – Vol. 3 (2999-03-08) — gelesen 5, aeltererArtikel 0, ohneTitel 1, gedeckt 2, neu 2')
}

try {
  await main()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`Disc-Termine aus Übersicht und Tabelle im Bau: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
