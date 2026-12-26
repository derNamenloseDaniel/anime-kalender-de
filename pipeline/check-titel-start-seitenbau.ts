/**
 * Zusicherungen zum Seitenbau der Titelseiten (N58, 25.12.2026): Der echte Aufrufer `schreibeTitelSeiten` (`pipeline/build-share-pages.ts`) legt jeder Seite die
 * Startdaten ihres Titels bei, gelesen aus den ausgelieferten Dateien unter `dist/data/`, und nennt den Titel in der Marke im Kopf (`pipeline/lib/titel-start-seite.ts`).
 * Kulisse über `AK_ROOT`: eine Reihe aus einem Titel mit Termin (Kern) und einem ohne, dazu zwei Cartoons (Name in der Adresse, negative Kennung).
 * Aufruf: `npm run check:logic` (steckt darin) oder `tsx pipeline/check-titel-start-seitenbau.ts`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { TitelStartDaten } from '../shared/titel-start.ts'
import type { Release, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number, slug: string, mehr: object = {}): Title =>
  ({ id, slug, titleDe: `Titel ${slug}`, format: 'TV', jpYear: 2020, genres: ['Action'], keywords: [], streams: [], dubConfidence: 'high', ...mehr }) as unknown as Title
/* Texte mit `$&` und `</script>`: Ersatzmuster und Elementende dürfen die Seite nicht verändern. */
const MIT = titel(900001, '900001', { franchiseId: 900001, titleEn: 'Preis $& </script>' })
const OHNE = titel(900002, '900002', { franchiseId: 900001 })
const COMIC = [titel(-900020, 'comic-eins-900020', { westlich: true }), titel(-900021, 'comic-zwei-900021', { westlich: true })]
const RELEASE = { slug: 'r-900001', titleId: 900001, name: 'Titel 900001', platform: 'netflix', releaseType: 'weekly', sources: [], schedule: { firstEpisodeDate: '2027-02-05', episodeCount: 1 } } as unknown as Release
const DATEN: Record<string, unknown> = { 'titles-core': [MIT], titles: [MIT, OHNE], cartoons: COMIC, releases: [RELEASE], events: [{ id: 'r-900001@2027-02-05', releaseSlug: 'r-900001', titleId: 900001, date: '2027-02-05' }], franchises: { 900001: [{ id: 900001, name: 'A', cover: 'a.jpg' }, { id: 900002, name: 'B' }] } }

const wurzel = mkdtempSync(join(tmpdir(), 'titel-start-'))
try {
  process.env.AK_ROOT = wurzel
  mkdirSync(join(wurzel, 'dist/data'), { recursive: true })
  for (const [name, inhalt] of Object.entries(DATEN)) writeFileSync(join(wurzel, 'dist/data', `${name}.json`), JSON.stringify(inhalt))
  const { schreibeTitelSeiten } = await import('./build-share-pages.ts')
  const { ladeTitelStartBauer, titelStartMangel, trenneTitelStart } = await import('./lib/titel-start-seite.ts')
  const seiten = [MIT, OHNE, ...COMIC].map((t) => ({ t, ak: t.id, adresse: t.slug }))
  schreibeTitelSeiten(
    seiten,
    { before: '<html><head>', after: '<script>vorladen(); var koepfe = {"news":[]}, kopfBilder = {"news":[]}, pakete = [[["news"],["/assets/News.js"]]], nimm = voll</script></head><body><div id="root"></div></body></html>', rootTag: '<div id="root"></div>', today: '2026-12-25', synopses: { '900001': { satz: 'Handlung mit $& und Ende.' } } as never, jeTitel: new Map([[900001, [RELEASE]]]), standardKennung: 'k', masse: new Map() },
    { anime: [MIT, OHNE], cartoons: COMIC, adresseVon: new Map(seiten.map((s) => [s.t.id, s.adresse])), imVerzeichnis: new Set(seiten.map((s) => s.t.id)) },
  )
  const seite = (adresse: string) => readFileSync(join(wurzel, 'dist/t', adresse, 'index.html'), 'utf8')
  const daten = (adresse: string) => JSON.parse(trenneTitelStart(seite(adresse)).daten!) as TitelStartDaten
  for (const s of seiten) pruefe(`${s.adresse}: Daten und Marke des eigenen Titels`, titelStartMangel(seite(s.adresse), s.t.id) === undefined, titelStartMangel(seite(s.adresse), s.t.id))
  const mit = daten('900001')
  pruefe('Titel mit Termin: sein Release, sein Termin und die Reihe stehen dabei', mit.releases[0]?.slug === 'r-900001' && mit.events[0]?.date === '2027-02-05' && mit.reihe.length === 2 && mit.titles.length === 1, mit)
  pruefe('Titel ohne Termin: die ganze Reihe, nur der erste Teil im Kern', daten('900002').titles.map((t) => t.id).join() === '900001,900002' && daten('900002').kern.join() === '900001')
  pruefe('Cartoon: der eigene Titel', daten('comic-zwei-900021').titles.map((t) => t.id).join() === '-900021')
  pruefe('die Seite trägt genau, was der Bauer aus `dist/data/` schneidet; eine fremde Kennung ergibt nichts', JSON.stringify(ladeTitelStartBauer()(900002)) === JSON.stringify(daten('900002')) && ladeTitelStartBauer()(900099) === undefined)
  const html = seite('900001')
  pruefe('`$&` in Daten und Handlung bleibt Text', (mit.titles[0] as { titleEn?: string }).titleEn === 'Preis $& </script>' && html.includes('Handlung mit $&amp; und Ende.'), html.slice(html.indexOf('Handlung mit'), html.indexOf('Handlung mit') + 60))
  pruefe('das Vorlade-Skript steht dort ohne die Listen der Reiter', html.includes('koepfe = {}, kopfBilder = {}, pakete = [], nimm = voll') && !html.includes('News.js'))
  pruefe('die Marke steht vor dem Vorlade-Skript, die Daten hinter der Wurzel', html.indexOf('window.__akTitelStart = 900001') < html.indexOf('vorladen()') && html.indexOf('window.__akTitelStart = 900001') > 0 && html.indexOf('id="ak-titel-start"') > html.indexOf('<div id="root">'))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nTitelstart im Seitenbau: alle Zusicherungen halten.')
process.exitCode = verletzt ? 1 : 0
