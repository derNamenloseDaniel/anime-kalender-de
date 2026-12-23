/**
 * Künftige Erstausgabe gegen gemessenes Deutsch (`bau/erstausgabe-trotz-deutsch.ts`): „Eris auf Goblinjagd“ stand unter „Demnächst“, obwohl
 * Crunchyroll die Folge seit 2022 auf Deutsch führt. Geprüft wird bis zur Gruppe der Datenbank, mit der Rechnung der Oberfläche.
 */
import { readFileSync } from 'node:fs'
import { unbedingteAufrufe } from './lib/unbedingte-aufrufe.ts'
import { streicheKuenftigeErstausgabe, streicheKuenftigeErstausgabeImBau } from './bau/erstausgabe-trotz-deutsch.ts'
import { stufeTitelEin } from '../web/src/lib/db-relevanz.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import type { Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-23'
const weg = (aus: Partial<Title['streams'][number]> = {}): Title['streams'][number] => ({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/x', dub: true, ...aus })
const bereich = [{ from: 1, to: 1, dub: true }]
const titel = (id: number, von: string | undefined, streams: Title['streams'] = []): Title =>
  ({ id, streams, deErstausgabe: { ...(von ? { von } : {}), synchro: true } }) as unknown as Title
const check = (anilistId: number, aus: Partial<DubCheck> = {}): DubCheck => ({ anilistId, platform: 'crunchyroll', dub: true, ...aus }) as DubCheck

/* Alles, was zur kommenden Ausgabe gehört, fällt; was die Fassung beschreibt, bleibt. */
const voll = { id: 900004, streams: [weg({ dubRanges: bereich })], deErstausgabe: { von: '2027-02-05', bis: '2027-03-01', zeitraum: '2027', publisher: 'Verlag', synchro: true, teil: true } } as unknown as Title
streicheKuenftigeErstausgabe([voll], [], HEUTE)
pruefe('Tag, Ende, Zeitraum und Verlag fallen, synchro und teil bleiben', JSON.stringify(voll.deErstausgabe) === '{"synchro":true,"teil":true}', voll.deErstausgabe)

function streiche(titles: Title[], checks: DubCheck[] = []): number[] {
  return streicheKuenftigeErstausgabe(titles, checks, HEUTE)
}

const eris = titel(900001, '2027-02-05', [weg()])
pruefe('vorher: Gruppe „Demnächst“', stufeTitelEin({ ...eris }, [], HEUTE).art === 'bald')
const faellt = [eris, titel(900002, '2027-03-05', [weg({ dubRanges: bereich })]), titel(900003, '2026-12-24', [weg({ dub: undefined }), weg({ dubRanges: bereich })])]
const gestrichen = streiche(faellt, [check(900001)])
pruefe('Handbeleg oder Folgenbereich: die künftige Erstausgabe fällt (auch morgen)', gestrichen.join() === '900001,900002,900003' && faellt.every((t) => JSON.stringify(t.deErstausgabe) === '{"synchro":true}'), gestrichen)
pruefe('nachher: Gruppe „Schon erschienen“', stufeTitelEin({ ...eris }, [], HEUTE).art === 'erschienen')

const bleibt: [string, Title, DubCheck[]][] = [
  ['Tag ist heute', titel(900011, HEUTE, [weg({ dubRanges: bereich })]), []],
  ['Tag ist vorbei', titel(900012, '2022-08-14', [weg({ dubRanges: bereich })]), [check(900012)]],
  ['ohne Tag', titel(900013, undefined, [weg({ dubRanges: bereich })]), []],
  ['nur dub: true ohne Bereich und Beleg', titel(900014, '2027-01-01', [weg()]), [check(900099)]],
  ['abgeleiteter Bereich', titel(900015, '2027-01-01', [weg({ dubRanges: bereich, dubAbgeleitet: 'kanal-erbt' })]), []],
  ['Bereich ohne Deutsch', titel(900016, '2027-01-01', [weg({ dubRanges: [{ from: 1, to: 12, dub: false }] })]), []],
  ['Bereich an einem Weg ohne Ja', titel(900017, '2027-01-01', [weg({ dub: undefined, dubRanges: bereich })]), []],
  ['Handbeleg sagt nein', titel(900018, '2027-01-01'), [check(900018, { dub: false })]],
  ['Handbeleg: nicht mehr abrufbar', titel(900019, '2027-01-01'), [check(900019, { available: false })]],
]
for (const [name, t, checks] of bleibt) pruefe(`bleibt: ${name}`, streiche([t], checks).length === 0 && t.deErstausgabe !== undefined && t.deErstausgabe.synchro === true)

pruefe('Titel ohne Erstausgabe bleibt unberührt', streiche([{ id: 900020, streams: [] } as unknown as Title], [check(900020)]).length === 0)

/* Der Aufruf im Bau liest Uhr und Handbelege selbst: Tage weit vor und nach jedem Lauf, Kennungen ohne Handbeleg. */
const imBau = [titel(900030, '2999-01-01', [weg({ dubRanges: bereich })]), titel(900031, '2000-01-01', [weg({ dubRanges: bereich })]), titel(900032, '2999-01-02', [weg({ dubRanges: bereich })])]
pruefe('im Bau: zählt, was fällt, und nur das', streicheKuenftigeErstausgabeImBau(imBau) === 2 && imBau.map((t) => Boolean(t.deErstausgabe?.von)).join() === 'false,true,false')

/* Verdrahtung: unbedingt, mit allen Titeln, nach den Sperren, vor der Auslieferung und vor dem „Im Angebot seit“ aus der Erstausgabe. */
const aufrufe = unbedingteAufrufe(readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8'), 'schreibeDatensatz')
const stelle = (name: string): number => aufrufe.find((x) => x.name === name)?.stelle ?? -1
const aufruf = aufrufe.find((x) => x.name === 'streicheKuenftigeErstausgabeImBau')
pruefe('13-schreiben ruft den Streich mit allen Titeln auf', aufruf?.args.join('|') === 'allTitles', aufruf)
const hier = stelle('streicheKuenftigeErstausgabeImBau')
pruefe(
  'nach den Sperren, vor Auslieferung und Erstausgabe-Angebot',
  hier > stelle('streicheGesperrteBelegeImBau') && hier < stelle('baueAuslieferung') && hier < stelle('ergaenzeErstausgabeAngebot'),
  aufrufe.map((x) => `${x.stelle}:${x.name}`),
)

if (fehler) process.exit(1)
