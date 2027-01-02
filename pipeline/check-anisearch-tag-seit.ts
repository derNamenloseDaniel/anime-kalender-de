/**
 * Zusicherungen zur Erstsichtung des aniSearch-Tags je Artikel (N194, 28.12.2026, `lib/anisearch-tag-seit.ts`): das Fortschreiben, der Sammler, der es
 * aufruft (Prozess mit Attrappe für den Abruf), und die Regel „eine spätere Verschiebung schlägt den aniSearch-Tag“ bei einem Termin ohne eigene Belege.
 * Tage nach dem Fall Takamine Vol. 3 (aniSearch seit dem 13.12. „14.05.“, Tabelle vom 19.12. „19.03.“); Kennungen erfunden.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Quelle, Release } from '../shared/types.ts'
import { tageFortschreiben, tagStand, type TagStand } from './lib/anisearch-tag-seit.ts'
import { aniSearchDatumAnwenden, aniSearchTermin, discTerminFehler, veroeffentlichungstage, verschiebungstage } from './lib/disc-anisearch-datum.ts'
import type { DiscIndex } from './lib/disc-ean.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const HEUTE = '2026-12-28'
console.log('Fortschreiben je Artikel')
gleich('neuer Artikel: seit heute', tagStand(undefined, '2027-03-19', HEUTE), { tag: '2027-03-19', tagSeit: HEUTE })
gleich('derselbe Tag: die Erstsichtung bleibt', tagStand({ tag: '2027-03-19', tagSeit: '2026-12-13' }, '2027-03-19', HEUTE), { tag: '2027-03-19', tagSeit: '2026-12-13' })
gleich('anderer Tag: beginnt heute neu, der alte bleibt gemerkt', tagStand({ tag: '2027-03-19', tagSeit: '2026-12-13' }, '2027-05-14', HEUTE), { tag: '2027-05-14', tagSeit: HEUTE, tageVorher: ['2027-03-19'] })
const MIT = { tag: '2027-04-02', tagSeit: '2026-12-06', tageVorher: ['2027-02-19', '2027-03-19'] }
gleich('unveränderter Tag: die früheren bleiben stehen', tagStand(MIT, '2027-04-02', HEUTE), MIT)
gleich('weiterer Wechsel: der letzte kommt hinten dazu', tagStand(MIT, '2027-05-14', HEUTE).tageVorher, ['2027-02-19', '2027-03-19', '2027-04-02'])
gleich('zurück auf einen früheren Tag: er zählt nicht mehr als früherer, keiner doppelt', [tagStand(MIT, '2027-03-19', HEUTE).tageVorher, tagStand({ ...MIT, tageVorher: ['2027-04-02'] }, '2027-05-14', HEUTE).tageVorher], [['2027-02-19', '2027-04-02'], ['2027-04-02']])
gleich('nur unvollständig gemerkt: kein früherer Tag ohne bekannten Tag', tagStand({ tag: '2027-03-19', tageVorher: ['2027-02-19'] }, '2027-03-19', HEUTE), { tag: '2027-03-19', tageVorher: ['2027-02-19'] })
gleich('Artikel ohne gemerkten Tag: seit wann, bleibt offen', tagStand({}, '2027-03-19', HEUTE), { tag: '2027-03-19' })
gleich('… auch im nächsten Lauf', tagStand({ tag: '2027-03-19' }, '2027-03-19', '2026-12-29'), { tag: '2027-03-19' })
gleich('30 Tage nach dem Tag noch gemerkt, am 31. nicht mehr', [tagStand(undefined, '2026-11-28', HEUTE), tagStand(undefined, '2026-11-27', HEUTE)], [{ tag: '2026-11-28', tagSeit: HEUTE }, {}])
gleich('kein Tag: nichts', tagStand({ tag: '2027-03-19', tagSeit: '2026-12-13' }, undefined, HEUTE), {})
const vorher: Record<string, TagStand & { ean?: string }> = { 1: { tag: '2027-01-15', tagSeit: '2026-12-01', tageVorher: ['2026-12-18'], ean: 'a' }, 2: { tag: '2026-01-15', tagSeit: '2025-12-01', ean: 'b' }, 3: { ean: 'c' }, 5: { tag: '2027-02-05', tagSeit: '2026-11-25' }, 7: { tag: '2027-02-12', tagSeit: '2026-11-25' } }
const bestand: typeof vorher = { 1: { tageVorher: ['2020-01-01'], ean: 'a' }, 2: { ...vorher[2] }, 3: { ean: 'c' }, 4: { ean: 'd' }, 5: { ...vorher[5] }, 7: {} }
const n = tageFortschreiben(vorher, bestand, new Map([['1', { datum: '2027-01-29' }], ['2', { datum: '2026-01-15' }], ['3', { datum: '2027-01-29' }], ['4', { datum: '2027-01-29' }], ['5', { datum: '2027-02-05' }], ['6', { datum: '2027-01-29' }], ['7', { datum: '2027-02-26' }]]), HEUTE)
gleich('alle Artikel: Wechsel, vergangen, unbekannt, neu, unverändert; der Tag steht vorn, nichts kommt dazu', bestand, { 1: { tag: '2027-01-29', tagSeit: HEUTE, tageVorher: ['2026-12-18', '2027-01-15'], ean: 'a' }, 2: { ean: 'b' }, 3: { tag: '2027-01-29', ean: 'c' }, 4: { tag: '2027-01-29', tagSeit: HEUTE, ean: 'd' }, 5: { tag: '2027-02-05', tagSeit: '2026-11-25' }, 7: { tag: '2027-02-26', tagSeit: HEUTE, tageVorher: ['2027-02-12'] } })
gleich('gezählt werden nur Wechsel eines bekannten Tags', n, 2)

console.log('Sammler')
const wurzel = fileURLToPath(new URL('..', import.meta.url))
const ak = mkdtempSync(join(tmpdir(), 'tag-seit-'))
try {
  mkdirSync(join(ak, 'data'), { recursive: true })
  const url = (nr: number): string => `https://www.anisearch.de/article/${nr},probe-${nr}`
  writeFileSync(join(ak, 'data', 'disc-ausgaben.json'), JSON.stringify({ 900001: [{ datum: '2999-05-14', url: url(900011) }, { datum: '2999-03-19', url: url(900012) }, { datum: '2999-06-11', url: url(900013) }] }))
  writeFileSync(join(ak, 'data', 'anisearch-artikel.json'), JSON.stringify({ 900011: { tag: '2999-05-14', tagSeit: '2026-12-13', ean: '1', enthalten: [], fetchedAt: '2026-12-25T00:00:00Z', stand: 1 }, 900012: { tag: '2999-02-19', tagSeit: '2026-12-06', enthalten: [], fetchedAt: '2026-12-25T00:00:00Z', stand: 1 }, 900013: { tag: '2999-06-11', tagSeit: '2026-12-01', enthalten: [], fetchedAt: '2026-12-25T00:00:00Z', stand: 0 } }))
  writeFileSync(join(ak, 'attrappe.mjs'), "globalThis.fetch = async () => new Response('Produktinformationen <span>EAN:</span> 4000000900013')\n")
  const lauf = spawnSync(process.execPath, [createRequire(join(wurzel, 'package.json')).resolve('tsx/cli'), join(wurzel, 'pipeline/fetch-anisearch-artikel.ts'), '--limit', '1'], { cwd: ak, env: { ...process.env, AK_ROOT: ak, NODE_OPTIONS: `--import ${pathToFileURL(join(ak, 'attrappe.mjs')).href}` }, encoding: 'utf8', timeout: 60_000, windowsHide: true })
  const danach = JSON.parse(readFileSync(join(ak, 'data', 'anisearch-artikel.json'), 'utf8')) as Record<string, TagStand & { ean?: string }>
  gleich('Lauf: eine neu geholte Seite behält die Erstsichtung ihres Tags', [danach[900013]?.ean, danach[900013]?.tag, danach[900013]?.tagSeit], ['4000000900013', '2999-06-11', '2026-12-01'])
  gleich('Lauf ohne Abruf: unveränderter Tag behält die Erstsichtung, der gewechselte beginnt neu', [lauf.status, danach[900011]?.tag, danach[900011]?.tagSeit, danach[900012]?.tag, /^20\d\d-\d\d-\d\d$/.test(danach[900012]?.tagSeit ?? '') && danach[900012]?.tagSeit !== '2026-12-06'], [0, '2999-05-14', '2026-12-13', '2999-03-19', true])
  gleich('Lauf: die Zahl der Wechsel steht im Protokoll', /1 Ausgaben mit neuem Tag/.test(lauf.stdout), true)
} finally {
  rmSync(ak, { recursive: true, force: true })
}

console.log('Regel: Verschiebung gegen aniSearch bei einem neuen Eintrag')
const TABELLE = 'https://www.anime2you.de/news/9187082/verschoben/'
const ausgabe = (nr: number, format: string, datum = '2027-05-14') => ({ edition: 'Takane - Vol. 3/3', kurz: 'Vol. 3/3', datum, format, url: `https://www.anisearch.de/article/${nr},takane-vol-3-${nr}` })
const index = (a: TagStand, b: TagStand = {}): DiscIndex => ({ ausgaben: { 900001: [ausgabe(1, 'DVD'), ausgabe(2, 'Blu-ray')] }, artikel: { 1: { ...a, fetchedAt: '2026-12-25T05:00:00Z' }, 2: { ...b, fetchedAt: '2026-12-25T05:00:00Z' } } })
const neu = (quellen?: Quelle[]): Release => ({ slug: 'takane-vol3', titleId: 900001, name: 'Takane – Vol. 3', platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2027-03-19' }, year: 2027, sources: [TABELLE], ...(quellen ? { quellen } : {}) }) as Release
const artikel = [{ articleUrl: TABELLE, publishedAt: '2026-12-19', verschiebungen: [{ titel: 'Takane – Vol. 3', alt: '2027-02-19', neu: '2027-03-19' }] }]
const tag = (i: DiscIndex, historie: Record<string, Quelle[]> = {}): string => {
  const liste = [neu()]
  aniSearchDatumAnwenden(liste, i, veroeffentlichungstage(artikel), HEUTE, historie, verschiebungstage(artikel))
  return liste[0]!.schedule.firstEpisodeDate!
}
const T = '2027-05-14'
gleich('aniSearch nannte den Tag schon vor der Tabelle: die Tabelle gilt (an der Basis: 14.05.)', tag(index({ tag: T, tagSeit: '2026-12-13' })), '2027-03-19')
gleich('aniSearch nennt ihn erst seit danach oder seit dem Artikeltag: aniSearch gilt (Strike Witches Staffel 2 Vol. 3)', [tag(index({ tag: T, tagSeit: '2026-12-20' })), tag(index({ tag: T, tagSeit: '2026-12-19' }))], [T, T])
gleich('unbekannt, seit wann: wie bisher aniSearch', [tag(index({ tag: T })), tag(index({}))], [T, T])
gleich('gemerkt ist ein anderer Tag: die Erstsichtung gilt nicht für den heutigen', tag(index({ tag: '2027-04-02', tagSeit: '2026-12-06' })), T)
gleich('zwei Formate: die frühere Sichtung zählt', [tag(index({ tag: T, tagSeit: '2026-12-20' }, { tag: T, tagSeit: '2026-12-13' })), aniSearchTermin(neu(), index({ tag: T, tagSeit: '2026-12-20' }, { tag: T, tagSeit: '2026-12-13' }))?.seit], ['2027-03-19', '2026-12-13'])
const beleg = (gesehenAm: string): Record<string, Quelle[]> => ({ 'takane-vol3': [{ url: 'https://www.anisearch.de/article/2,takane-vol-3-2', name: 'anisearch.de', gesehenAm, sagt: T, stand: 'aktuell' }] })
gleich('Beleg des Termins und Artikel: die frühere der beiden zählt', [tag(index({ tag: T, tagSeit: '2026-12-20' }), beleg('2026-12-06')), tag(index({ tag: T, tagSeit: '2026-12-13' }), beleg('2026-12-24'))], ['2027-03-19', '2027-03-19'])
const wache = (i: DiscIndex): number => discTerminFehler([neu()], HEUTE, { index: i, veroeffentlicht: veroeffentlichungstage(artikel), verschoben: verschiebungstage(artikel) }).length
gleich('der Wächter am Bauende urteilt gleich', [wache(index({ tag: T, tagSeit: '2026-12-13' })), wache(index({ tag: T, tagSeit: '2026-12-20' }))], [0, 1])

console.log(`Erstsichtung des aniSearch-Tags: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
