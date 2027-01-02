/**
 * Zusicherungen zu „aniSearch ist schon weiter“ (N254, 02.01.2027, `lib/disc-anisearch-weiter.ts`): Nannte die Seite einer Ausgabe unseren Tag früher selbst
 * und nennt heute einen späteren, gilt der spätere, auch gegen eine jüngere Tabelle und auch bei Gesamtausgaben ohne Nummer. Tage nach Takamine (Tabelle vom
 * 19.12.: 15.01., 19.02., 19.03.; aniSearch: 05.02., 19.03., 14.05.), Café Terrace und Virgin Road; Kennungen erfunden. Läuft in `check:logic`.
 */
import type { Release } from '../shared/types.ts'
import { aniSearchDatumAnwenden, aniSearchGewinnt, aniSearchTermin, discTerminFehler, veroeffentlichungstage, verschiebungstage } from './lib/disc-anisearch-datum.ts'
import { istUeberholt, ueberholteMeldungen, weitererTag } from './lib/disc-anisearch-weiter.ts'
import type { DiscAusgabeRoh, DiscIndex } from './lib/disc-ean.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const HEUTE = '2027-01-02'
const TABELLE = 'https://www.anime2you.de/news/9187082/verschoben/'
const ALT = 'https://www.anime2you.de/news/9172337/verschoben/'

interface Seite { kurz?: string; datum: string; vorher?: string[]; seit?: string; audio?: string[]; format?: string; ohneUrl?: true }
/** Ein Titel (900001) mit seinen Artikelseiten; `n` ist die Artikelnummer. */
function index(seiten: Record<number, Seite>): DiscIndex {
  const url = (n: string): string => `https://www.anisearch.de/article/${n},probe`
  const ausgaben = Object.entries(seiten).map(([n, s]): DiscAusgabeRoh => ({ edition: `Takane ${s.kurz ?? 'Gesamtausgabe'}`, kurz: s.kurz ?? 'Gesamtausgabe', datum: s.datum, format: s.format ?? 'Blu-ray', ...(s.ohneUrl ? {} : { url: url(n) }) }))
  const artikel = Object.fromEntries(Object.entries(seiten).map(([n, s]) => [n, { tag: s.datum, tagSeit: s.seit ?? '2026-12-13', audio: s.audio ?? ['Japanisch', 'Deutsch'], ...(s.vorher ? { tageVorher: s.vorher } : {}), fetchedAt: '2026-12-31T05:00:00Z' }]))
  return { ausgaben: { 900001: ausgaben, 900002: [{ datum: '2027-02-05', format: 'DVD' }] }, artikel }
}
const disc = (name: string, tag: string, sources = [TABELLE], mehr: Partial<Release> = {}): Release =>
  ({ slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), titleId: 900001, name, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: tag }, year: 2027, sources, ...mehr }) as Release
const tag = (r: Release, seiten: Record<number, Seite>): string | undefined => weitererTag(r, index(seiten))?.datum

console.log('Der spätere Tag einer Ausgabe')
const BOX = { 1: { datum: '2027-04-02', vorher: ['2026-11-20', '2027-02-05'] } }
gleich('Gesamtausgabe ohne Nummer: aniSearch nannte unseren Tag und ist weiter', weitererTag(disc('Takane – Staffel 1', '2027-02-05'), index(BOX)), { datum: '2027-04-02', url: 'https://www.anisearch.de/article/1,probe' })
gleich('auch ein älterer der früheren Tage zählt, ein fremder nicht', [tag(disc('Takane', '2026-11-20'), BOX), tag(disc('Takane', '2027-02-12'), BOX)], ['2027-04-02', undefined])
gleich('ohne Gedächtnis keine Aussage', tag(disc('Takane', '2027-02-05'), { 1: { datum: '2027-04-02' } }), undefined)
gleich('nie auf einen früheren Tag', tag(disc('Takane', '2027-02-05'), { 1: { datum: '2027-01-15', vorher: ['2027-02-05'] } }), undefined)
gleich('kein Platzhalter (31.12., Monat ohne Tag)', [tag(disc('Takane', '2027-02-05'), { 1: { datum: '2027-12-31', vorher: ['2027-02-05'] } }), tag(disc('Takane', '2027-02-05'), { 1: { datum: '2027-03-00', vorher: ['2027-02-05'] } })], [undefined, undefined])
gleich('der 31. eines anderen Monats ist ein Tag', tag(disc('Takane', '2027-02-05'), { 1: { datum: '2027-03-31', vorher: ['2027-02-05'] } }), '2027-03-31')
gleich('ein Shop oder Verlag in den Quellen behält recht', [tag(disc('Takane', '2027-02-05', [TABELLE, 'https://shop.polyband.de/Takane']), BOX), tag(disc('Takane', '2027-02-05', [TABELLE, 'https://www.anisearch.de/article/1,probe']), BOX)], [undefined, '2027-04-02'])
gleich('ohne deutschen Ton keine deutsche Ausgabe', [tag(disc('Takane', '2027-02-05'), { 1: { ...BOX[1], audio: ['Englisch', 'Japanisch'] } }), tag(disc('Takane', '2027-02-05'), { 1: { ...BOX[1], audio: ['Deutsch (Dolby Digital 5.1)'] } })], [undefined, '2027-04-02'])
gleich('eine andere Ausgabe steht noch auf unserem Tag: bleibt', tag(disc('Takane', '2027-02-05'), { ...BOX, 2: { datum: '2027-02-05' } }), undefined)
gleich('zwei Ausgaben mit verschiedenen Zielen: bleibt', tag(disc('Takane', '2027-02-05'), { ...BOX, 2: { datum: '2027-06-18', vorher: ['2027-02-05'] } }), undefined)
gleich('DVD und Blu-ray mit demselben Ziel: die Blu-ray-Seite, sonst die DVD', [weitererTag(disc('Takane', '2027-02-05'), index({ 1: { ...BOX[1], format: 'DVD' }, 2: BOX[1] }))?.url, weitererTag(disc('Takane', '2027-02-05'), index({ 1: { ...BOX[1], format: 'DVD' } }))?.url], ['https://www.anisearch.de/article/2,probe', 'https://www.anisearch.de/article/1,probe'])
gleich('ohne Adresse oder ohne Tag keine Aussage', [tag(disc('Takane', '2027-02-05'), { 1: { ...BOX[1], ohneUrl: true } }), tag(disc('Takane', undefined as unknown as string), BOX), weitererTag(disc('Takane', '2027-02-05', [TABELLE], { titleId: 900003 }), index(BOX))], [undefined, undefined, undefined])

console.log('Bände')
const BAENDE: Record<number, Seite> = {
  1: { kurz: 'Vol. 1/3', datum: '2027-02-05', vorher: ['2026-12-18', '2027-01-15'], seit: '2027-01-01' },
  2: { kurz: 'Vol. 2/3', datum: '2027-03-19', vorher: ['2027-01-15', '2027-02-19'] },
  3: { kurz: 'Vol. 3/3', datum: '2027-05-14', vorher: ['2027-02-19', '2027-04-02'] },
}
gleich('der Band im Namen entscheidet, nicht der gemeinsame frühere Tag', [tag(disc('Takane – Vol. 1', '2027-01-15'), BAENDE), tag(disc('Takane – Vol. 2', '2027-01-15'), BAENDE), tag(disc('Takane – Box 1', '2027-01-15'), BAENDE)], ['2027-02-05', '2027-03-19', undefined])
const drei = (): Release[] => [disc('Takane – Vol. 1', '2027-01-15'), disc('Takane – Vol. 2', '2027-02-19'), disc('Takane – Vol. 3', '2027-03-19')]
const meldungen = [{ articleUrl: TABELLE, publishedAt: '2026-12-19', verschiebungen: [{ titel: 'x', alt: 'a', neu: 'b' }] }, { articleUrl: ALT, publishedAt: '2026-12-18', verschiebungen: [{ titel: 'x', alt: 'a', neu: 'b' }] }]
const nachher = (rs: Release[], seiten: Record<number, Seite>): string[] => {
  aniSearchDatumAnwenden(rs, index(seiten), veroeffentlichungstage(meldungen), HEUTE, {}, verschiebungstage(meldungen))
  return rs.map((r) => r.schedule.firstEpisodeDate!)
}
gleich('Takamine: Vol. 1 und 2 sind weiter, damit ist die Tabelle auch für Vol. 3 überholt', nachher(drei(), BAENDE), ['2027-02-05', '2027-03-19', '2027-05-14'])
gleich('die Reihenfolge im Bestand ändert nichts', nachher(drei().reverse(), BAENDE), ['2027-05-14', '2027-03-19', '2027-02-05'])
const nur3 = { 3: { kurz: 'Vol. 3/3', datum: '2027-05-14', vorher: ['2027-02-19', '2027-04-02'] } }
gleich('Virgin Road: kein Band ist weiter als die Tabelle, sie gilt', nachher(drei(), nur3), ['2027-01-15', '2027-02-19', '2027-03-19'])
gleich('eine andere Tabelle desselben Titels bleibt gültig', nachher([...drei().slice(0, 2), disc('Takane – Vol. 3', '2027-03-19', [ALT])], BAENDE), ['2027-02-05', '2027-03-19', '2027-03-19'])
const vol3 = disc('Takane – Vol. 3', '2027-03-19')
const termin3 = aniSearchTermin(vol3, index(nur3))!
gleich('ohne Angabe überholter Meldungen gilt jede Tabelle, ohne Tabellen gilt aniSearch', [aniSearchGewinnt(vol3, termin3, new Map(), HEUTE, undefined, verschiebungstage(meldungen)), aniSearchGewinnt(vol3, termin3, veroeffentlichungstage(meldungen), HEUTE)], [false, true])
gleich('nur Discs', nachher([disc('Takane', '2027-02-05', [TABELLE], { releaseType: 'batch', platform: 'netflix' })], BOX), ['2027-02-05'])

console.log('Belege und Wächter')
const box = [disc('Takane – Staffel 1', '2027-02-05', [ALT])]
nachher(box, BOX)
gleich('die Seite steht bei den Quellen, die Meldung ist überholt', [box[0]!.sources, box[0]!.quellen?.map((q) => [q.stand, q.sagt])], [[ALT, 'https://www.anisearch.de/article/1,probe'], [['ueberholt', '2027-02-05'], ['aktuell', '2027-04-02']]])
const menge = ueberholteMeldungen([...drei(), disc('Takane', '2027-02-19', ['https://www.anime2you.de/news/1/'], { releaseType: 'batch' })], index(BAENDE))
gleich('überholt ist die Meldung nur für den Titel, mit und ohne Schrägstrich', [istUeberholt(menge, 900001, TABELLE), istUeberholt(menge, 900001, TABELLE.slice(0, -1)), istUeberholt(menge, 900002, TABELLE), istUeberholt(menge, 900001, ALT), istUeberholt(menge, 900001, 'https://www.anime2you.de/news/1/')], [true, true, false, false, false])
const wache = (rs: Release[]): string[] => discTerminFehler(rs, HEUTE, { index: index(BAENDE), veroeffentlicht: veroeffentlichungstage(meldungen), verschoben: verschiebungstage(meldungen) })
const gebaut = drei()
nachher(gebaut, BAENDE)
gleich('der Wächter am Bauende meldet alle drei vorher, nachher keinen', [wache(drei()).length, wache(gebaut)], [3, []])
gleich('er nennt beide Tage', wache(drei().slice(0, 1))[0]?.includes('angezeigt 2027-01-15, aniSearch nannte diesen Tag früher selbst und jetzt 2027-02-05'), true)

console.log(`aniSearch ist schon weiter: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
