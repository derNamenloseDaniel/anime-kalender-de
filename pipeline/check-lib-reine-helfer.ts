/**
 * Direkte Tests für acht reine Helfer aus `pipeline/lib/`, die bisher nur mittelbar über ihre Aufrufer liefen (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib):
 * `doppelteKennungen`, `komplettstartZahl`, `artikelNamen`, `titelNamen`, `nameTrifft`, `ohneWiderlegte`, `urteilDarfBelegen`, `discErschienen`.
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 */
import type { Quelle } from '../shared/quelle-typ.ts'
import type { StreamLink, Title } from '../shared/types.ts'
import { doppelteKennungen, gruppiereJeKennung } from './lib/je-kennung.ts'
import { komplettstartZahl } from './lib/komplettstart-zahl.ts'
import { artikelNamen, nameTrifft, titelNamen } from './lib/titel-name-trifft.ts'
import { ohneWiderlegte } from './lib/quellen-ruecknahme.ts'
import { urteilDarfBelegen } from './lib/urteil-weg.ts'
import { discErschienen } from './lib/ohne-weg-belege.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

// doppelteKennungen: nur Gruppen mit MEHR als einem Eintrag, in Reihenfolge der Gruppen
const gruppen = new Map<string, number[]>([
  ['a', [1]],
  ['b', [2, 3]],
  ['c', [4, 5, 6]],
  ['d', []],
])
gleich('doppelteKennungen: zwei und drei Einträge ja, einer und keiner nein', doppelteKennungen(gruppen), ['b', 'c'])
gleich('doppelteKennungen: leere Gruppenliste', doppelteKennungen(new Map()), [])
gleich('doppelteKennungen: nur Einzelne', doppelteKennungen(new Map([['x', [1]], ['y', [2]]])), [])
const roh = [{ k: 'p', n: 1 }, { k: 'q', n: 2 }, { k: 'p', n: 3 }, { k: undefined, n: 4 }]
gleich('doppelteKennungen mit gruppiereJeKennung: Kennung p doppelt, Eintrag ohne Kennung fällt weg', doppelteKennungen(gruppiereJeKennung(roh, (e) => e.k)), ['p'])

// komplettstartZahl: KATALOG_MIN_FOLGEN = 3, vier Bedingungen, je eine allein entscheidend
type Treffer = Pick<Title, 'episodes' | 'format' | 'jpEnd'>
const ona = (episodes: number | undefined, jpEnd = '2026-11-26'): Treffer => ({ episodes, format: 'ONA', jpEnd })
gleich('komplettstartZahl: 12 Folgen am Starttag', komplettstartZahl('batch', '2026-11-26', ona(12), 'netflix'), 12)
gleich('komplettstartZahl: genau 3 Folgen zählen', komplettstartZahl('batch', '2026-11-26', ona(3), 'netflix'), 3)
gleich('komplettstartZahl: 2 Folgen sind kein Komplettstart', komplettstartZahl('batch', '2026-11-26', ona(2), 'netflix'), undefined)
gleich('komplettstartZahl: Folgenzahl 0', komplettstartZahl('batch', '2026-11-26', ona(0), 'netflix'), undefined)
gleich('komplettstartZahl: Folgenzahl unbekannt', komplettstartZahl('batch', '2026-11-26', ona(undefined), 'netflix'), undefined)
gleich('komplettstartZahl: Art weekly', komplettstartZahl('weekly', '2026-11-26', ona(12), 'netflix'), undefined)
gleich('komplettstartZahl: Art movie', komplettstartZahl('movie', '2026-11-26', ona(12), 'netflix'), undefined)
gleich('komplettstartZahl: Anbieter crunchyroll', komplettstartZahl('batch', '2026-11-26', ona(12), 'crunchyroll'), undefined)
gleich('komplettstartZahl: Anbieter fehlt', komplettstartZahl('batch', '2026-11-26', ona(12), undefined), undefined)
gleich('komplettstartZahl: Format TV', komplettstartZahl('batch', '2026-11-26', { episodes: 12, format: 'TV', jpEnd: '2026-11-26' }, 'netflix'), undefined)
gleich('komplettstartZahl: Ende nicht am Starttag', komplettstartZahl('batch', '2026-11-26', ona(12, '2026-11-27'), 'netflix'), undefined)
gleich('komplettstartZahl: Ende fehlt', komplettstartZahl('batch', '2026-11-26', { episodes: 12, format: 'ONA' }, 'netflix'), undefined)

// artikelNamen: Titel in »Guillemets«, mindestens ein Zeichen dazwischen
gleich('artikelNamen: zwei Namen', artikelNamen('Automatisch übernommen aus »Fool Night« und »Zweiter Titel«'), ['Fool Night', 'Zweiter Titel'])
gleich('artikelNamen: ein Name', artikelNamen('Aus »Eins« übernommen'), ['Eins'])
gleich('artikelNamen: keine Guillemets', artikelNamen('Ohne Anführung'), [])
gleich('artikelNamen: leere Guillemets zählen nicht', artikelNamen('»« und »X«'), ['X'])
gleich('artikelNamen: nur gerade Anführungszeichen zählen nicht', artikelNamen('"Fool Night"'), [])

// titelNamen: Reihenfolge De, En, Romaji; fehlende und leere Namen fallen weg
const titel = (t: Partial<Title>) => t as Title
gleich('titelNamen: alle drei in Reihenfolge', titelNamen(titel({ titleDe: 'D', titleEn: 'E', titleRomaji: 'R' })), ['D', 'E', 'R'])
gleich('titelNamen: Lücke in der Mitte', titelNamen(titel({ titleDe: 'D', titleRomaji: 'R' })), ['D', 'R'])
gleich('titelNamen: leerer Name fällt weg', titelNamen(titel({ titleDe: '', titleEn: 'E' })), ['E'])
gleich('titelNamen: kein Name', titelNamen(titel({})), [])

// nameTrifft: Teilstring in beide Richtungen, auf Buchstaben und Ziffern normiert
const fool = titel({ titleDe: 'Fool Night', titleRomaji: 'Fuuru Naito' })
pruefe('nameTrifft: Artikelname enthält den Titelnamen', nameTrifft(fool, 'Fool Night: Der Film'))
pruefe('nameTrifft: Titelname enthält den Artikelnamen', nameTrifft(titel({ titleDe: 'Fool Night: Der Film' }), 'Fool Night'))
pruefe('nameTrifft: Schreibweise und Satzzeichen egal', nameTrifft(fool, 'fool-night!'))
pruefe('nameTrifft: anderer Name des Titels (Romaji) trifft', nameTrifft(fool, 'FUURU NAITO'))
pruefe('nameTrifft: fremder Name trifft nicht', !nameTrifft(fool, 'Ganz Anderer Titel'))
pruefe('nameTrifft: zweiter Titel mit anderem Namen trifft nicht', !nameTrifft(titel({ titleDe: 'Eins', titleEn: 'Two' }), 'Drei'))
pruefe('nameTrifft: Titelname ohne Buchstaben und Ziffern trifft nichts', !nameTrifft(titel({ titleDe: '!!!' }), 'abc'))
pruefe('nameTrifft: Titel ohne Namen trifft nichts', !nameTrifft(titel({}), 'abc'))

// ohneWiderlegte: nur Quellen, die für DIESEN Titel in der Entfernt-Liste stehen
const q = (url: string): Quelle => ({ url, name: 'beispiel.test', gesehenAm: '2026-10-01' })
const entfernt = [
  { anilistId: 10, url: 'https://beispiel.test/falsch', grund: 'g', entferntAm: '2026-10-01' },
  { anilistId: 10, url: 'https://beispiel.test/auch-falsch', grund: 'g', entferntAm: '2026-10-01' },
  { anilistId: 20, url: 'https://beispiel.test/nur-zwanzig', grund: 'g', entferntAm: '2026-10-01' },
]
const historie = [q('https://beispiel.test/falsch'), q('https://beispiel.test/richtig'), q('https://beispiel.test/auch-falsch'), q('https://beispiel.test/nur-zwanzig')]
gleich('ohneWiderlegte: beide Einträge der Kennung 10 fallen weg, fremde bleibt', ohneWiderlegte(historie, 10, entfernt).map((x) => x.url), ['https://beispiel.test/richtig', 'https://beispiel.test/nur-zwanzig'])
gleich('ohneWiderlegte: für Kennung 20 fällt nur der eigene Eintrag weg', ohneWiderlegte(historie, 20, entfernt).map((x) => x.url), ['https://beispiel.test/falsch', 'https://beispiel.test/richtig', 'https://beispiel.test/auch-falsch'])
gleich('ohneWiderlegte: Kennung ohne Eintrag verliert nichts', ohneWiderlegte(historie, 30, entfernt).length, 4)
gleich('ohneWiderlegte: leere Liste verliert nichts', ohneWiderlegte(historie, 10, []).length, 4)
gleich('ohneWiderlegte: Schreibweise der Adresse (Protokoll, www, Schrägstrich) zählt nicht', ohneWiderlegte([q('http://www.beispiel.test/falsch/')], 10, entfernt).length, 0)
gleich('ohneWiderlegte: leere Historie', ohneWiderlegte([], 10, entfernt), [])

// urteilDarfBelegen: Prime-Kanal und gekennzeichneter Anbieter verbieten das Urteil
const KANAL_URL = 'https://www.amazon.de/dp/B0ABCDEFGH'
const kanal = new Set(['7|amazon:b0abcdefgh'])
const keine = new Set<string>()
const weg = (w: Partial<StreamLink> & Pick<StreamLink, 'platform'>) => ({ url: undefined as unknown as string, ...w })
pruefe('urteilDarfBelegen: Prime ohne Kanal darf', urteilDarfBelegen(7, weg({ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0ZZZZZZZZ' }), kanal, keine))
pruefe('urteilDarfBelegen: Prime auf Kanal-Adresse darf nicht', !urteilDarfBelegen(7, weg({ platform: 'primevideo', url: KANAL_URL }), kanal, keine))
pruefe('urteilDarfBelegen: Kanal-Adresse in anderer Schreibweise (/gp/video/detail) darf nicht', !urteilDarfBelegen(7, weg({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0ABCDEFGH?ref=x' }), kanal, keine))
pruefe('urteilDarfBelegen: Kanal-Adresse nur in `seite` darf nicht', !urteilDarfBelegen(7, weg({ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0ZZZZZZZZ', seite: KANAL_URL }), kanal, keine))
pruefe('urteilDarfBelegen: Weg mit Feld `kanal` darf nicht', !urteilDarfBelegen(7, weg({ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0ZZZZZZZZ', kanal: 'ADN' }), keine, keine))
pruefe('urteilDarfBelegen: dieselbe Adresse bei anderem Titel darf', urteilDarfBelegen(8, weg({ platform: 'primevideo', url: KANAL_URL }), kanal, keine))
pruefe('urteilDarfBelegen: Kanal-Adresse bei Netflix zählt nicht', urteilDarfBelegen(7, weg({ platform: 'netflix', url: KANAL_URL }), kanal, keine))
pruefe('urteilDarfBelegen: ohne Adresse und Seite darf', urteilDarfBelegen(7, weg({ platform: 'primevideo' }), kanal, keine))
const gekennzeichnet = new Set(['7|netflix', '7|primevideo'])
pruefe('urteilDarfBelegen: gekennzeichneter Anbieter (Netflix) darf nicht', !urteilDarfBelegen(7, weg({ platform: 'netflix', url: 'https://www.netflix.com/title/1' }), keine, gekennzeichnet))
pruefe('urteilDarfBelegen: gekennzeichneter Anbieter (Prime) darf nicht', !urteilDarfBelegen(7, weg({ platform: 'primevideo', url: 'https://www.amazon.de/dp/B0ZZZZZZZZ' }), keine, gekennzeichnet))
pruefe('urteilDarfBelegen: Kennzeichnung gilt je Titel', urteilDarfBelegen(8, weg({ platform: 'netflix', url: 'https://www.netflix.com/title/1' }), keine, gekennzeichnet))
pruefe('urteilDarfBelegen: Kennzeichnung gilt je Anbieter', urteilDarfBelegen(7, weg({ platform: 'disneyplus', url: 'https://www.disneyplus.com/x' }), keine, gekennzeichnet))

// discErschienen: voller Tag am Stichtag oder davor, Ausgabe oder Disc-Termin
const HEUTE = '2026-12-05'
const ausg = (datum?: string) => [{ datum }]
const disc = (date: string, platform = 'disc') => [{ platform, date }]
pruefe('discErschienen: Ausgabe am Stichtag zählt', discErschienen(ausg('2026-12-05'), [], HEUTE))
pruefe('discErschienen: Ausgabe am Vortag zählt', discErschienen(ausg('2026-12-04'), [], HEUTE))
pruefe('discErschienen: Ausgabe am Folgetag zählt nicht', !discErschienen(ausg('2026-12-06'), [], HEUTE))
pruefe('discErschienen: Ausgabe ohne Datum zählt nicht', !discErschienen(ausg(undefined), [], HEUTE))
pruefe('discErschienen: unbekannter Tag (-00) zählt nicht', !discErschienen(ausg('2019-12-00'), [], HEUTE))
pruefe('discErschienen: Tag 32 zählt nicht', !discErschienen(ausg('2020-01-32'), [], HEUTE))
pruefe('discErschienen: Tag 01 und 31 sind volle Tage', discErschienen(ausg('2020-01-01'), [], HEUTE) && discErschienen(ausg('2020-01-31'), [], HEUTE))
pruefe('discErschienen: nur Monat zählt nicht', !discErschienen(ausg('2020-01'), [], HEUTE))
pruefe('discErschienen: Disc-Termin am Stichtag zählt', discErschienen([], disc('2026-12-05'), HEUTE))
pruefe('discErschienen: Disc-Termin in der Zukunft zählt nicht', !discErschienen([], disc('2026-12-06'), HEUTE))
pruefe('discErschienen: Termin eines Streaming-Anbieters ist keine Disc', !discErschienen([], disc('2026-12-01', 'netflix'), HEUTE))
pruefe('discErschienen: Disc-Termin mit unbekanntem Tag zählt nicht', !discErschienen([], disc('2020-01-00'), HEUTE))
pruefe('discErschienen: künftige Ausgabe, aber vergangener Disc-Termin zählt', discErschienen(ausg('2027-01-01'), disc('2026-01-01'), HEUTE))
pruefe('discErschienen: vergangene Ausgabe, aber künftiger Disc-Termin zählt', discErschienen(ausg('2026-01-01'), disc('2027-01-01'), HEUTE))
pruefe('discErschienen: nichts da', !discErschienen([], [], HEUTE))

if (fehler.length) {
  console.error(`check-lib-reine-helfer: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-reine-helfer: doppelteKennungen, komplettstartZahl, artikelNamen, titelNamen, nameTrifft, ohneWiderlegte, urteilDarfBelegen, discErschienen.')
