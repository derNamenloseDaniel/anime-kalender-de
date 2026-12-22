/**
 * Wächter (22.12.2026, Issue 7764): Eine angekündigte Staffel erbt bei Crunchyroll kein Deutsch von einer älteren Staffel derselben Serienadresse.
 *
 * Anlass, Sammel-PR 7662: Der Sammler schrieb am 21.12. für Mashle, Shangri-La Frontier und Iruma-kun „alle N Staffeln führen Deutsch“ in
 * `data/crunchyroll-offene.json`. Die Nachbewertung (`bau/09-6-4-nachbewertung.ts`) gab das Ja auch der Staffel, die erst im Januar 2027 beginnt;
 * die beiden anderen Leser der Datei hatten den Riegel `vorDemStart` schon. Ein Beleg für die Staffel selbst (Hand, Messung ab dem Start) gewinnt weiter.
 * Läuft in `check:logic`.
 */
import type { Title } from '../shared/types.ts'
import { beurteileFrischeWege } from './bau/09-6-4-nachbewertung.ts'
import { beurteileMitTeilDeutsch } from './lib/cr-teil-deutsch.ts'
import type { CrSerie } from './lib/crunchyroll-dub.ts'
import { startetNachDerMessung } from './lib/crunchyroll-vollstaendig.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const URL = 'https://www.crunchyroll.com/de/series/GDKHZEP8W/mashle-magic-and-muscles'
/** Befund aus PR 7662, Felder unverändert. */
const BEFUND = {
  herkunft: 'katalog',
  dub: true,
  seriesId: 'GDKHZEP8W',
  titel: 'MASHLE: MAGIC AND MUSCLES',
  audio: ['de-DE'],
  geprueftAm: '2026-12-21',
  grund: 'alle 2 Staffeln von „MASHLE: MAGIC AND MUSCLES" führen Deutsch — die Zuordnung ändert daran nichts',
}
const titel = (id: number, jpYear: number, mehr: object = {}): Title =>
  ({ id, episodes: 12, format: 'TV', jpYear, titleEn: `Probe ${id}`, streams: [{ platform: 'crunchyroll', url: URL, zugang: 'abo' }], ...mehr }) as unknown as Title

type Lage = Parameters<typeof beurteileFrischeWege>[0]
/** `dub` am Crunchyroll-Weg nach der Nachbewertung. */
function nachbewertet(title: Title, mehr: Partial<Lage> = {}): boolean | undefined {
  beurteileFrischeWege({
    title,
    belegFuer: () => undefined,
    crOffeneBefunde: { [URL]: BEFUND },
    crSerienJeKennung: new Map(),
    crNachUrl: new Map(),
    adnArchiv: { serien: new Map() } as never,
    adnStreamSchaerfen: () => false,
    ...mehr,
  })
  return title.streams[0]!.dub
}
const am = (geprueftAm: string): Partial<Lage> => ({ crOffeneBefunde: { [URL]: { ...BEFUND, geprueftAm } } })

console.log('Angekündigte Staffel erbt kein Deutsch\n')

/* Sammlerbefund für die ganze Adresse. */
pruefe('Befund vom 21.12.2026: Staffel 1 und 2 bekommen das Ja', nachbewertet(titel(900001, 2023)) === true && nachbewertet(titel(900002, 2024)) === true)
pruefe('Befund vom 21.12.2026: Staffel 3 (Japan 2027) bekommt kein Urteil', nachbewertet(titel(900003, 2027)) === undefined)
const winter = { jpStartTag: '2027-01-09' }
pruefe('Messung im Januar vor dem Starttag: weiter kein Urteil', nachbewertet(titel(900003, 2027, winter), am('2027-01-08')) === undefined)
pruefe('Messung ab dem Starttag: der Befund gilt', nachbewertet(titel(900003, 2027, winter), am('2027-01-09')) === true)
const hand = { belegFuer: () => ({ anilistId: 900003, platform: 'crunchyroll', dub: true }) } as unknown as Partial<Lage>
pruefe('Handbeleg für die Staffel gewinnt auch vor dem Start', nachbewertet(titel(900003, 2027), hand) === true)

/* Der Starttag geht vor dem Jahr, ohne ihn zählt das Jahr. */
pruefe('Starttag: gleiches Jahr, Messung davor', startetNachDerMessung(titel(1, 2026, { jpStartTag: '2026-10-04' }), '2026-09-09T17:26:33Z'))
pruefe('Starttag: am Tag selbst nicht mehr', !startetNachDerMessung(titel(1, 2026, { jpStartTag: '2026-10-04' }), '2026-10-04T05:00:00Z'))
pruefe('Starttag ohne Messung: nie', !startetNachDerMessung(titel(1, 2026, { jpStartTag: '2026-10-04' }), undefined))
pruefe('ohne Starttag zählt das Jahr', startetNachDerMessung(titel(1, 2027), '2026-12-31') && !startetNachDerMessung(titel(1, 2027), '2027-01-01'))

/* Blockliste der Serie: gleiche Folgenzahl wie eine ältere Staffel, oder die Tonspurliste der ganzen Serie. */
const block = (name: string, deutsch: number, folgen: number) => ({ name, staffelId: name, folgen, kacheln: folgen, deutsch, fremd: 0, deutscheFassung: deutsch > 0 })
const serie = (staffeln: ReturnType<typeof block>[], geprueftAm = '2026-12-14'): CrSerie =>
  ({ url: URL, seriesId: 'GDKHZEP8W', quelle: 'api', katalog: 'de', geprueftAm, deutschImAngebot: true, staffeln }) as unknown as CrSerie
const mashle = [block('MASHLE: MAGIC AND MUSCLES', 12, 13), block('The Divine Visionary Candidate Exam Arc', 12, 12)]
const ja = (s: CrSerie, ts: Title[]) => beurteileMitTeilDeutsch(s, ts).filter((u) => u.dub).map((u) => u.titleId)
pruefe('Blockliste: 12 Folgen wie Staffel 2, aber Start 2027 → kein Ja', ja(serie(mashle), [titel(900003, 2027)]).length === 0, ja(serie(mashle), [titel(900003, 2027)]))
pruefe('Blockliste: dieselbe Folgenzahl bei begonnener Staffel → Ja', ja(serie(mashle), [titel(900002, 2024)]).join() === '900002', ja(serie(mashle), [titel(900002, 2024)]))
pruefe('Blockliste nach dem Start gelesen → Ja', ja(serie(mashle, '2027-02-01'), [titel(900003, 2027, winter)]).join() === '900003')
const ohneTon = serie([block('Staffel 1', 0, 12), block('Staffel 2', 0, 12)])
pruefe('ein Nein der Blockliste bleibt ein Nein', beurteileMitTeilDeutsch(ohneTon, [titel(900003, 2027)]).every((u) => u.dub === false) && beurteileMitTeilDeutsch(ohneTon, [titel(900003, 2027)]).length === 1)
pruefe('frischer Weg über die Blockliste: Staffel 3 ohne Urteil', nachbewertet(titel(900003, 2027), { crOffeneBefunde: {}, crNachUrl: new Map([[URL, serie(mashle)]]) }) === undefined)

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
