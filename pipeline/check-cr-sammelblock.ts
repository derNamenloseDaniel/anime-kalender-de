/**
 * Zusicherungen für Crunchyroll-Blöcke, die mehrere unserer Titel tragen (`lib/cr-sammelblock.ts`, `alleTermine`): geteilt wird an den
 * Folgenzahlen, und nur, wenn alles restlos aufgeht. Dazu der überholte Abruf derselben Serie unter einer zweiten Adresse (Psyren).
 * Namen, Folgenzahlen und Tage aus `data/crunchyroll-dub.json` (22.12.2026); „jetzt“ ist fest.
 *
 * Aufruf: npx tsx pipeline/check-cr-sammelblock.ts
 */
import type { Release, Title } from '../shared/types.ts'
import { legeTermineAn } from './bau/09-4-4-termine.ts'
import type { CrSerie } from './lib/crunchyroll-dub.ts'
import type { WocheBelege } from './lib/cr-zeit-woche.ts'
import { alleTermine, ausgelassen } from './lib/crunchyroll-termine.ts'
import { belegteTitel, juengsterAbruf, juengsterStand, teileSammelbloecke } from './lib/cr-sammelblock.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const JETZT = Date.parse('2026-12-22T05:00:00Z')
const TAG = 86_400_000
type Folge = { nummer?: number; laufend?: number; guid: string; verfuegbarAb?: string }

/** `n` Folgen ab `ab`, alle `schritt` Tage eine; Nummern ab `erste`. */
const folgen = (ab: string, n: number, schritt = 7, erste = 1): Folge[] =>
  Array.from({ length: n }, (_, i) => ({ nummer: erste + i, laufend: erste + i, guid: `g${erste + i}`, verfuegbarAb: new Date(Date.parse(`${ab}T16:00:00Z`) + i * schritt * TAG).toISOString() }))
const block = (name: string, deutscheFolgen: Folge[], mehr: object = {}) => ({ name, folgen: deutscheFolgen.length, deutsch: deutscheFolgen.length, deutscheFolgen, ...mehr })
const serie = (url: string, seriesId: string, staffeln: object[], geprueftAm = '2026-12-21'): CrSerie => ({ url, seriesId, katalog: 'de', geprueftAm, staffeln }) as unknown as CrSerie
const titel = (id: number, url: string, episodes: number, jpEnd: string | undefined, mehr: object = {}): Title =>
  ({ id, titleEn: `T${id}`, episodes, jpEnd, jpYear: Number((jpEnd ?? '2021').slice(0, 4)), format: 'TV', franchiseId: 900001, streams: [{ platform: 'crunchyroll', url, dub: true }], ...mehr }) as unknown as Title

function lauf(serien: CrSerie[], alle: Title[], belege?: WocheBelege) {
  const nachUrl = new Map<string, Title[]>()
  for (const t of alle) for (const s of t.streams) nachUrl.set(s.url!, [...(nachUrl.get(s.url!) ?? []), t])
  const vorher = ausgelassen.length
  const termine = alleTermine(serien, nachUrl, JETZT, belege)
  return { termine, eintraege: ausgelassen.slice(vorher), kurz: termine.map((t) => `${t.titleId} ${t.firstEpisodeDate} ${t.lastEpisodeDate} ${t.episodeCount} ${t.rhythmus}`), gruende: ausgelassen.slice(vorher).map((a) => `${a.titel ?? ''} ${a.grund}`) }
}

console.log('Dead Mount Death Play: 24 Folgen in einem Block, zwei Titel zu je 12')
const DM = 'https://www.crunchyroll.com/de/series/G3KHEV04J/dead-mount-death-play'
const DM2 = 'https://www.crunchyroll.com/de/dead-mount-death-play'
const dmBlock = block('Dead Mount Death Play', [...folgen('2023-05-02', 12), ...folgen('2023-10-31', 12, 7, 13)])
const dm1 = titel(900001, DM, 12, '2023-06-27')
const dm2 = titel(900002, DM, 12, '2023-12-26')
const DM_SOLL = ['900001 2023-05-02 2023-07-18 12 weekly', '900002 2023-10-31 2024-01-16 12 weekly']
const dm = lauf([serie(DM, 'G3KHEV04J', [dmBlock])], [dm2, dm1])
pruefe('jeder Cour bekommt seine Folgen, der frühere die ersten', dm.kurz.join() === DM_SOLL.join(), dm.kurz)
pruefe('nichts verworfen, der Blockname steht am Termin', dm.gruende.length === 0 && dm.termine.every((t) => t.blockName === 'Dead Mount Death Play'), dm)
pruefe('der zweite Cour zählt ab 1 (beobachtete Tage)', dm.termine[1]?.beobachtet[1] === '2023-10-31' && dm.termine[1]?.beobachtet[12] === '2024-01-16', dm.termine[1]?.beobachtet)
const zweiAdressen = lauf([serie(DM, 'G3KHEV04J', [dmBlock]), serie(DM2, 'G3KHEV04J', [dmBlock])], [dm1, titel(900002, DM2, 12, '2023-12-26')])
pruefe('Titel an zwei Adressen derselben Serie: beide Termine, je einmal, nichts verworfen', zweiAdressen.kurz.join() === DM_SOLL.join() && zweiAdressen.gruende.length === 0, zweiAdressen)
const nurErste = block('Dead Mount Death Play', folgen('2023-05-02', 12))
pruefe('gerechnet wird mit dem jüngsten Abruf, egal in welcher Reihenfolge', lauf([serie(DM, 'G3KHEV04J', [dmBlock]), serie(DM2, 'G3KHEV04J', [nurErste], '2026-09-01')], [dm1, dm2]).kurz.join() === DM_SOLL.join())
pruefe('ein Titel ohne Folgenzahl an der Adresse stört nicht', lauf([serie(DM, 'G3KHEV04J', [dmBlock])], [dm1, dm2, titel(900003, DM, undefined as never, '2025-01-01')]).kurz.join() === DM_SOLL.join())
const WOCHE = { k: { seriesId: 'G3KHEV04J', datum: '2023-10-31', zeit: '18:30', artikel: 'https://a/woche' } }
const woche = lauf([serie(DM, 'G3KHEV04J', [dmBlock])], [dm1, dm2], WOCHE)
pruefe('die belegte Uhrzeit aus dem Wochenprogramm gilt auch hier', woche.termine[1]?.time === '18:30' && woche.termine[1].zeitQuelle === 'https://a/woche', woche.termine[1])

console.log('\nSpy × Family: drei Blöcke, vier Titel an zwei Adressen')
const SF = 'https://www.crunchyroll.com/de/spy-x-family'
const SF2 = 'https://www.crunchyroll.com/de/series/G4PH0WXVJ/spy-x-family'
const sfEins = [...folgen('2022-04-16', 12), ...folgen('2022-10-22', 13, 7, 13)]
const sf = [block('Season 2', folgen('2023-11-04', 12, 7, 26)), block('OVA', []), block('SPY x FAMILY Staffel 3', folgen('2025-10-25', 13, 7, 38)), block('Season 1', [...sfEins].reverse())]
const sfTitel = [titel(900024, SF, 12, '2022-06-25'), titel(900023, SF2, 13, '2022-12-24'), titel(900022, SF2, 12, '2023-12-23'), titel(900021, SF2, 13, '2025-12-27')]
const spy = lauf([serie(SF, 'G4PH0WXVJ', sf), serie(SF2, 'G4PH0WXVJ', sf)], sfTitel)
pruefe('geteilt wird nur Staffel 1, die anderen bleiben ganz; Reihenfolge nach Tagen, nicht nach Liste oder Kennung', spy.kurz.join() === '900024 2022-04-16 2022-07-02 12 weekly,900023 2022-10-22 2023-01-14 13 weekly,900022 2023-11-04 2024-01-20 12 weekly,900021 2025-10-25 2026-01-17 13 weekly' && spy.gruende.length === 0, spy.kurz)
const film = block('Film', folgen('2024-03-01', 1))
const mitFilm = lauf([serie(DM, 'G3KHEV04J', [dmBlock, film])], [dm1, dm2, titel(900003, DM, 1, '2024-01-10', { format: 'MOVIE' })])
pruefe('ein eigener Block mit einer Folge (Film) zählt mit', mitFilm.kurz.join() === [...DM_SOLL, '900003 2024-03-01 2024-03-01 1 batch'].join(), mitFilm)

console.log('\nSpace Dandy: ein Block, zwei Staffeln und ein Picture Drama (Special) an einer Kennung')
const SD = 'https://www.crunchyroll.com/de/space-dandy'
const SD2 = 'https://www.crunchyroll.com/de/series/G63K4W296/space-dandy'
const sdBlock = block('Space Dandy', folgen('2022-05-10', 26, 0))
const sd1 = titel(900057, SD, 13, '2014-03-27')
const sd2 = titel(900066, SD, 13, '2014-09-25')
const drama = (mehr: object = {}) => titel(900072, SD2, 3, '2015-01-28', { format: 'SPECIAL', ...mehr })
const sdLauf = (b: object, extra: Title) => lauf([serie(SD, 'G63K4W296', [b], '2026-11-23'), serie(SD2, 'G63K4W296', [b])], [sd1, sd2, extra])
const SD_SOLL = '900057 2022-05-10 2022-05-10 13 batch,900066 2022-05-10 2022-05-10 13 batch'
pruefe('beide Staffeln bekommen den 10.05.2022, das Special keinen Termin', sdLauf(sdBlock, drama()).kurz.join() === SD_SOLL, sdLauf(sdBlock, drama()))
pruefe('eine kurze TV-Serie zählt mit: nichts geraten', sdLauf(sdBlock, drama({ format: 'TV' })).termine.length === 0)
pruefe('auch eine OVA ohne Platz im Block bleibt ohne Termin', sdLauf(sdBlock, drama({ format: 'OVA' })).kurz.join() === SD_SOLL)
const P5 = 'https://www.crunchyroll.com/de/persona5-the-animation'
const p5 = lauf(
  [serie(P5, 'G6VDWKM76', [block('PERSONA5', folgen('2022-06-15', 26, 0)), block('THE DAY BREAKERS', folgen('2022-06-15', 2, 0))])],
  [titel(900093, P5, 26, '2018-09-30'), titel(900106, P5, 1, '2018-12-31', { format: 'SPECIAL' }), titel(900107, P5, 1, '2019-03-23', { format: 'SPECIAL' }), titel(900109, P5, 1, '2019-05-29', { format: 'OVA' }), titel(900110, P5, 1, '2019-06-26', { format: 'OVA' })],
)
pruefe('Persona 5: ein Block, dessen Titel nicht feststehen, wird nicht auf die OVAs verteilt', p5.termine.every((x) => ![900106, 900107, 900109, 900110].includes(x.titleId)), p5.kurz)
const mitDrama = sdLauf(block('Space Dandy', folgen('2022-05-10', 29, 0)), drama())
pruefe('trägt der Block das Special mit (29 Folgen), bekommt es seinen Teil', mitDrama.kurz.join() === `${SD_SOLL},900072 2022-05-10 2022-05-10 3 batch`, mitDrama.kurz)

console.log('\nNichts wird geraten')
const nichts = (name: string, serien: CrSerie[], alle: Title[]) => {
  const r = lauf(serien, alle)
  pruefe(name, r.termine.length === 0 && r.gruende.length > 0, r)
}
const eine = (b: object) => [serie(DM, 'G3KHEV04J', [b])]
nichts('Summe geht nicht auf (12 + 11 gegen 24)', eine(dmBlock), [dm1, titel(900002, DM, 11, '2023-12-26')])
nichts('Summe geht nicht auf (12 + 13 gegen 24)', eine(dmBlock), [dm1, titel(900002, DM, 13, '2023-12-26')])
nichts('ein Titel bleibt übrig (12 + 12 + 1 gegen 24)', eine(dmBlock), [dm1, dm2, titel(900003, DM, 1, '2024-03-01')])
nichts('verschiedene Reihen teilen keinen Block', eine(dmBlock), [dm1, titel(900002, DM, 12, '2023-12-26', { franchiseId: 900002 })])
nichts('ohne japanisches Ende keine Reihenfolge', eine(dmBlock), [dm1, titel(900002, DM, 12, undefined, { jpYear: 2023 })])
nichts('ein Titel ohne belegtes Deutsch zählt nicht mit', eine(dmBlock), [dm1, titel(900002, DM, 12, '2023-12-26', { streams: [{ platform: 'crunchyroll', url: DM }] })])
const mitLuecke = [...folgen('2023-05-02', 12), ...folgen('2023-10-31', 12, 7, 14)]
nichts('Lücke in der Zählung', eine(block('Lücke', mitLuecke)), [dm1, dm2])
nichts('so viele Titel wie Blöcke, auf zwei Adressen verteilt: weiter der Weg je Adresse', [serie(DM, 'G3KHEV04J', [nurErste, block('Zwei', folgen('2023-10-31', 12))]), serie(DM2, 'G3KHEV04J', [nurErste, block('Zwei', folgen('2023-10-31', 12))])], [dm1, titel(900002, DM2, 12, '2023-12-26')])
nichts('US-Katalog', [{ ...serie(DM, 'G3KHEV04J', [dmBlock]), katalog: 'us' } as CrSerie, serie(DM, 'G3KHEV04X', [block('x', folgen('2023-05-02', 5))])], [dm1, dm2])
const ohneNummer = [{ ...folgen('2023-05-02', 1)[0]!, nummer: undefined }, ...folgen('2023-05-09', 11, 7, 1).map((f) => ({ ...f, laufend: f.nummer! + 1 })), ...folgen('2023-10-31', 12, 7, 12).map((f) => ({ ...f, laufend: f.nummer! + 1 }))]
pruefe('eine Folge 0 ohne Nummer (Mushoku Tensei Staffel 2): die Stelle im Block zählt', lauf(eine(block('Null', ohneNummer)), [dm1, dm2]).kurz.join() === DM_SOLL.join())

console.log('\nSerie und OVA im selben Block (Sound! Euphonium, 13 + 1)')
const ova = titel(900004, DM, 1, '2015-12-16', { format: 'OVA' })
const tv = titel(900003, DM, 13, '2015-07-01')
pruefe('alles an einem Tag: beide „im Angebot seit“ diesem Tag', lauf(eine(block('Season 1', folgen('2026-08-01', 14, 0))), [tv, ova]).kurz.join() === '900003 2026-08-01 2026-08-01 13 batch,900004 2026-08-01 2026-08-01 1 batch')
const uhrzeiten = folgen('2026-08-01', 14, 0).map((f, i) => ({ ...f, verfuegbarAb: `2026-08-01T${i < 13 ? '16' : '02'}:00:00Z` }))
pruefe('ein Tag, zwei Uhrzeiten (Armed Girl’s Machiavellism): auch das ist ein Tag', lauf(eine(block('Season 1', uhrzeiten)), [tv, ova]).termine.length === 2)
nichts('über Wochen verteilt: welche Folge die OVA ist, ist offen', eine(block('Season 1', folgen('2021-07-03', 14))), [tv, ova])

console.log('\nThe Garden of Sinners: zwei Filme heißen gleich und kommen am selben Tag')
const filme = [titel(900031, DM, 1, '2007-12-29', { format: 'MOVIE', titleDe: 'Mordverdacht' }), titel(900032, DM, 1, '2008-02-09', { format: 'MOVIE', titleDe: 'Leerer Tempel' }), titel(900033, DM, 1, '2009-08-08', { format: 'MOVIE', titleDe: 'Mordverdacht' })]
const filmTermine = lauf(eine(block('the Garden of sinners', folgen('2021-12-08', 3, 0))), filme).termine
const slugsNach = (vorhanden: Release[]) => {
  const releases = [...vorhanden]
  legeTermineAn(filmTermine, { titles: new Map(filme.map((t) => [t.id, t])), anisearch: {}, releases })
  return releases.map((r) => r.slug).join()
}
pruefe('jeder Film hat seine eigene Adresse', slugsNach([]) === 'mordverdacht-crunchyroll-de-2021-12-08,leerer-tempel-crunchyroll-de-2021-12-08,mordverdacht-crunchyroll-de-2021-12-08-900033', slugsNach([]))
pruefe('auch gegen einen schon vorhandenen Termin eines anderen Titels', slugsNach([{ slug: 'leerer-tempel-crunchyroll-de-2021-12-08', titleId: 900040, platform: 'crunchyroll' } as Release]).endsWith(',leerer-tempel-crunchyroll-de-2021-12-08-900032,mordverdacht-crunchyroll-de-2021-12-08-900033'))

console.log('\nTage, die kein deutscher Verlauf sind')
const orient = lauf(eine(block('ORIENT', [...folgen('2022-01-05', 12), ...folgen('2022-07-11', 12, 7, 13)])), [titel(900001, DM, 12, '2022-03-24'), titel(900002, DM, 12, '2022-09-27')])
pruefe('Orient: Takt endet einen Tag neben dem japanischen Ende, beide verworfen und gezählt', orient.termine.length === 0 && orient.gruende.join() === '900001 Katalogdatum ist das japanische Sendedatum,900002 Katalogdatum ist das japanische Sendedatum', orient)
pruefe('der Eintrag nennt Serie und Tage', orient.eintraege[0]?.serie === DM && orient.eintraege[0].zahl === '2022-01-05 bis 2022-03-23 gegen Ende 2022-03-24', orient.eintraege[0])
const zuFrueh = lauf(eine(dmBlock), [dm1, titel(900002, DM, 12, '2024-03-26')])
pruefe('ein Teil vor der japanischen Ausstrahlung verwirft die ganze Serie, mit Adresse', zuFrueh.termine.length === 0 && zuFrueh.gruende.join() === '900002 deutscher Termin vor der japanischen Ausstrahlung' && zuFrueh.eintraege[0]?.serie === DM, zuFrueh)
const zweiTage = lauf(eine(dmBlock), [titel(900001, DM, 12, '2023-07-16'), dm2])
pruefe('zwei Tage neben dem japanischen Ende: bleibt', zweiTage.termine.length === 2, zweiTage)
const amSelbenTag = lauf(eine(block('Filme', folgen('2023-06-27', 24, 0))), [dm1, dm2])
pruefe('alle Folgen am Tag des japanischen Endes: der Teil fällt weg, der andere bleibt', amSelbenTag.kurz.join() === '900002 2023-06-27 2023-06-27 12 batch' && amSelbenTag.gruende.join() === '900001 Katalogdatum ist das japanische Sendedatum', amSelbenTag)
const persona = lauf(eine(block('PERSONA5 the Animation -THE DAY BREAKERS-', [{ ...folgen('2018-12-30', 1)[0]! }, { ...folgen('2019-03-23', 1, 7, 2)[0]! }])), [titel(900041, DM, 1, '2018-12-31', { format: 'SPECIAL' }), titel(900042, DM, 1, '2019-03-23', { format: 'SPECIAL' })])
pruefe('Persona 5: zwei Specials am japanischen Sendetag sind kein deutscher Termin', persona.termine.length === 0 && persona.gruende.length === 2, persona)
const rueck = [...folgen('2023-02-24', 12, 0), { ...folgen('2020-12-26', 1, 7, 13)[0]! }, ...folgen('2023-11-01', 11, 0, 14)]
const yashahime = lauf(eine(block('Yashahime', [...folgen('2019-01-01', 12), ...rueck.map((f) => ({ ...f, nummer: f.nummer! + 12 }))])), [titel(900001, DM, 12, '2018-03-20'), titel(900002, DM, 24, '2020-06-20')])
pruefe('Yashahime: Folge 13 trägt einen früheren Tag als Folge 1, dieser Teil fällt weg, der andere bleibt', yashahime.kurz.join() === '900001 2019-01-01 2019-03-19 12 weekly' && yashahime.gruende.join() === '900002 Folgentage laufen rückwärts', yashahime)

console.log('\nPsyren: der ältere Abruf unter der zweiten Adresse ist überholt')
const PS_ALT = 'https://www.crunchyroll.com/de/series/GT00371866/psyren'
const PS_NEU = 'https://www.crunchyroll.com/de/series/GT00371866'
const psTage = ['2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-30', '2026-12-07']
const ps = psTage.map((tag, i) => ({ nummer: i + 1, laufend: i + 1, guid: `GE0038425${i + 2}DEDE`, verfuegbarAb: `${tag}T15:30:00Z` }))
const psyren = titel(900010, PS_ALT, 10, '2026-12-28', { streams: [PS_ALT, PS_NEU].map((url) => ({ platform: 'crunchyroll', url, dub: true })) })
const psAlt = serie(PS_ALT, 'GT00371866', [block('Staffel 1', ps.slice(0, 2), { folgen: 4 })], '2026-11-02')
const psNeu = serie(PS_NEU, 'GT00371866', [block('Staffel 1', ps, { folgen: 8 })])
const psLauf = lauf([psAlt, psNeu], [psyren])
pruefe('nichts verworfen, der Termin läuft weiter mit 10 Folgen', psLauf.gruende.length === 0 && psLauf.termine.every((t) => t.episodeCount === 10 && t.lastEpisodeDate === undefined && t.datiert === 6) && psLauf.termine.length > 0, psLauf)
const nurAlt = lauf([psAlt, psNeu], [titel(900010, PS_ALT, 10, '2026-12-28')])
pruefe('hängt der Titel nur an der alten Adresse, bekommt er den Stand der jüngeren', nurAlt.kurz.join() === '900010 2026-10-26 undefined 10 weekly' && nurAlt.termine[0]?.datiert === 6 && nurAlt.gruende.length === 0, nurAlt)
const fertig = lauf([psAlt, serie(PS_NEU, 'GT00371866', [block('Staffel 1', [...ps, ...folgen('2026-12-14', 4, 1, 7)])])], [titel(900010, PS_ALT, 10, '2026-12-28')])
pruefe('auch wenn die Staffel im jüngeren Abruf schon vollständig ist', fertig.kurz.join() === '900010 2026-10-26 2026-12-17 10 weekly' && fertig.gruende.length === 0, fertig)
pruefe('gleicher Abruftag: keiner ist der jüngere', lauf([psAlt, { ...psNeu, geprueftAm: '2026-11-02' }], [titel(900010, PS_ALT, 10, '2026-12-28')]).gruende.length === 1)
const andereFolgen = serie(PS_NEU, 'GT00371866', [block('Staffel 1', ps.map((f) => ({ ...f, guid: `x${f.guid}` })), { folgen: 8 })])
pruefe('kennt der jüngere Abruf die alten Folgen nicht, bleibt der alte Stand maßgeblich', lauf([psAlt, andereFolgen], [psyren]).gruende.length === 1)
const jungLeer = serie(PS_NEU, 'GT00371866', [block('Staffel 1', ps.slice(0, 2), { folgen: 4 })])
pruefe('ein jüngerer Abruf ohne neue Folge ändert nichts', lauf([psAlt, jungLeer], [psyren]).gruende.length === 1)
pruefe('ein älterer Abruf mit mehr Folgen verdrängt den jüngeren nicht', lauf([{ ...psAlt, geprueftAm: '2026-12-22' }, psNeu], [psyren]).gruende.length === 1)

console.log('\nDie Bausteine einzeln')
const geteilt = teileSammelbloecke([dmBlock as never], [dm2, dm1])
pruefe('teileSammelbloecke: 24 Folgen auf zwei Titel, jeder Teil zählt 12 und ab 1', geteilt?.map((g) => `${g.titel.id} ${g.block.deutsch} ${g.block.deutscheFolgen?.[0]?.nummer} ${g.block.deutscheFolgen?.[0]?.guid}`).join() === '900001 12 1 g1,900002 12 1 g13', geteilt)
pruefe('teileSammelbloecke: ein Titel je Block, nichts zu teilen', teileSammelbloecke([nurErste as never], [dm1]) === null)
pruefe('juengsterAbruf: der jüngste Tag gewinnt, ohne Einträge undefined', juengsterAbruf([psNeu, psAlt])?.url === PS_NEU && juengsterAbruf([]) === undefined)
const stand = juengsterStand(psAlt, [psAlt, psNeu])
pruefe('juengsterStand: eigene Adresse, Staffeln und Tag des jüngeren Abrufs', stand.url === PS_ALT && stand.geprueftAm === '2026-12-21' && stand.staffeln?.[0]?.deutsch === 6, stand)
pruefe('juengsterStand: ohne jüngeren Abruf derselbe Eintrag', juengsterStand(psNeu, [psAlt, psNeu]) === psNeu)
const ohneDub = titel(900003, DM, 12, '2025-01-01', { streams: [{ platform: 'crunchyroll', url: DM }] })
const belegt = belegteTitel([serie(DM, 'G3KHEV04J', []), serie(DM2, 'G3KHEV04J', [])], new Map([[DM, [dm1, ohneDub, titel(900004, DM, 0, '2025-01-01')]], [DM2, [titel(900002, DM2, 12, '2023-12-26')]]]))
pruefe('belegteTitel: beide Adressen, nur mit belegtem Deutsch und Folgenzahl', belegt.map((t) => t.id).join() === '900001,900002', belegt.map((t) => t.id))

if (fehler) {
  console.error(`\n✖ ${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlles grün.')
