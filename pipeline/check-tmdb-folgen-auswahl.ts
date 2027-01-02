/**
 * Zusicherungen zu `lib/tmdb-folgen-auswahl.ts`: laufende Serien mit titellosen, schon erschienenen Folgen kommen nach 6 Tagen wieder und zuerst.
 * Aufruf: `npm run check:logic`.
 */
import { addDays, diffDays } from '../shared/time.ts'
import { frischFaellig, grundFaellig, mitKuenftigenFolgen, terminFaellig, versatzTage, waehleFaellige, waehleLaufende, type BestandKurz, type FolgeKurz } from './lib/tmdb-folgen-auswahl.ts'
import type { Release } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const heute = '2026-10-24'
const folge = (e: number, titel: string | null, datum: string | null, rest: Partial<FolgeKurz> = {}): FolgeKurz => ({ s: 1, e, titel, en: `Ep ${e}`, datum, ...rest })
const bestand = (geholtAm: string, ...folgen: FolgeKurz[]): BestandKurz => ({ geholtAm, folgen })
const echt = folge(1, 'Der Anfang', '2026-10-10')

console.log('\nTMDB-Folgen: frisch fällig')
pruefe('Platzhalter „Folge 2" nach 8 Tagen', frischFaellig(bestand('2026-10-16', echt, folge(2, 'Folge 2', '2026-10-15')), heute))
pruefe('Titel gleich dem englischen', frischFaellig(bestand('2026-10-16', folge(2, 'EP 2', '2026-10-15')), heute))
pruefe('fehlender Titel (null)', frischFaellig(bestand('2026-10-16', folge(2, null, '2026-10-15')), heute))
pruefe('Titel nur aus Leerzeichen', frischFaellig(bestand('2026-10-16', folge(2, '  ', '2026-10-15')), heute))
pruefe('ohne englischen Vergleich zählt ein echter Titel', !frischFaellig(bestand('2026-10-16', folge(2, 'Der Anfang', '2026-10-15', { en: undefined })), heute))
pruefe('alle Titel echt: nicht fällig', !frischFaellig(bestand('2026-10-16', echt, folge(2, 'Das Ende', '2026-10-15')), heute))
pruefe('Abruf genau 6 Tage alt: fällig', frischFaellig(bestand('2026-10-18', folge(2, 'Folge 2', '2026-10-15')), heute))
pruefe('Abruf 5 Tage alt: nicht fällig', !frischFaellig(bestand('2026-10-19', folge(2, 'Folge 2', '2026-10-15')), heute))
pruefe('Folge heute erschienen', frischFaellig(bestand('2026-10-16', folge(2, 'Folge 2', heute)), heute))
pruefe('Folge noch nicht erschienen', !frischFaellig(bestand('2026-10-16', folge(2, 'Folge 2', '2026-10-25')), heute))
pruefe('Folge ohne Datum', !frischFaellig(bestand('2026-10-16', folge(2, 'Folge 2', null)), heute))
pruefe('Folge genau 21 Tage alt zählt', frischFaellig(bestand('2026-10-01', folge(2, 'Folge 2', '2026-10-03')), heute))
pruefe('Folge 22 Tage alt zählt nicht', !frischFaellig(bestand('2026-10-01', folge(2, 'Folge 2', '2026-10-02')), heute))
pruefe('Staffel 0 zählt nicht', !frischFaellig(bestand('2026-10-16', folge(2, 'Folge 2', '2026-10-15', { s: 0 })), heute))

console.log('\nTMDB-Folgen: angekündigte Folge')
const kuenftig = (geholt: string, datum: string | null, rest: Partial<FolgeKurz> = {}): BestandKurz => bestand(geholt, echt, folge(2, 'Das Ende', datum, rest))
pruefe('Folge morgen, Abruf 6 Tage alt: fällig', terminFaellig(kuenftig('2026-10-18', '2026-10-25'), heute))
pruefe('Folge morgen, Abruf 5 Tage alt: nicht fällig', !terminFaellig(kuenftig('2026-10-19', '2026-10-25'), heute))
pruefe('Folge heute zählt (Grenze)', terminFaellig(kuenftig('2026-10-18', heute), heute))
pruefe('Folge gestern zählt nicht', !terminFaellig(kuenftig('2026-10-18', '2026-10-23'), heute))
pruefe('Folge ohne Datum zählt nicht', !terminFaellig(kuenftig('2026-10-18', null), heute))
pruefe('Staffel 0 zählt nicht', !terminFaellig(kuenftig('2026-10-18', '2026-10-25', { s: 0 }), heute))
pruefe('Folge in 300 Tagen zählt', terminFaellig(kuenftig('2026-10-18', '2027-08-20'), heute))
pruefe('Termin in der Mitte der Liste', terminFaellig(bestand('2026-10-18', echt, folge(2, 'Das Ende', '2026-10-25'), folge(3, 'Zugabe', '2026-10-11')), heute))
pruefe('ohne Abruf-Eintrag keine Aussage der Terminregel', !terminFaellig(bestand('2026-10-18'), heute))

console.log('\nTMDB-Folgen: Grundfrist')
pruefe('nie geholt', grundFaellig(undefined, heute, 30))
pruefe('29 Tage alt, alles bekannt', !grundFaellig(bestand('2026-09-25', echt), heute, 30))
pruefe('30 Tage alt', grundFaellig(bestand('2026-09-24', echt), heute, 30))
pruefe('englischer Titel fehlt im Eintrag', grundFaellig(bestand('2026-10-23', folge(1, 'x', null, { en: undefined })), heute, 30))
pruefe('Frist ist Parameter', grundFaellig(bestand('2026-10-20', echt), heute, 4) && !grundFaellig(bestand('2026-10-21', echt), heute, 4))
pruefe('Staffel 0 ohne englischen Titel macht nicht fällig', !grundFaellig(bestand('2026-10-23', folge(1, 'x', null, { s: 0, en: undefined })), heute, 30))

console.log('\nTMDB-Folgen: Reihenfolge und Limit')
const k = (id: string): { id: string } => ({ id })
const b: Record<string, BestandKurz> = {
  alt1: bestand('2026-09-01', echt),
  alt2: bestand('2026-09-01', echt),
  neu: bestand('2026-10-16', folge(2, 'Folge 2', '2026-10-15')),
  ruhig: bestand('2026-10-16', echt),
}
const ids = (l: { id: string }[]): string => l.map((x) => x.id).join(',')
const eingabe = [k('alt1'), k('alt2'), k('ruhig'), k('neu'), k('leer')]
pruefe('frisch zuerst, dann Rest, ruhige fehlen', ids(waehleFaellige(eingabe, b, heute, 30, 10)) === 'neu,alt1,alt2,leer', ids(waehleFaellige(eingabe, b, heute, 30, 10)))
pruefe('Limit 1 behält den frischen', ids(waehleFaellige(eingabe, b, heute, 30, 1)) === 'neu')
pruefe('Limit 2', ids(waehleFaellige(eingabe, b, heute, 30, 2)) === 'neu,alt1')
pruefe('Grundfrist des Aufrufs gilt auch in der Auswahl', ids(waehleFaellige([k('alt1'), k('ruhig')], b, heute, 60, 5)) === '')
const mitTermin: Record<string, BestandKurz> = { ...b, termin: kuenftig('2026-10-17', '2026-11-02'), spaeter: kuenftig('2026-10-19', '2026-11-02') }
const eingabeTermin = [k('alt1'), k('spaeter'), k('termin'), k('neu')]
pruefe('Titel mit Termin kommt mit den frischen vor dem Rest, in Katalogreihenfolge', ids(waehleFaellige(eingabeTermin, mitTermin, heute, 30, 10)) === 'termin,neu,alt1', ids(waehleFaellige(eingabeTermin, mitTermin, heute, 30, 10)))
pruefe('Limit 1 behält den Titel mit Termin vor dem Grundfälligen', ids(waehleFaellige([k('alt1'), k('termin')], mitTermin, heute, 30, 1)) === 'termin')
pruefe('Termin-Titel mit Abruf unter 6 Tagen kommt nicht', ids(waehleFaellige([k('spaeter')], mitTermin, heute, 30, 5)) === '')
pruefe('frischer Titel mit Alter über Grundfrist erscheint einmal', ids(waehleFaellige([k('x')], { x: bestand('2026-09-01', folge(2, 'Folge 2', '2026-10-15')) }, heute, 30, 5)) === 'x')

console.log('\nTMDB-Folgen: Welle zerfällt in Wochenportionen')
const welle = (kennungen: string[], wochen: number, limit: number): { je: number[]; kuerzester: number } => {
  const stand: Record<string, BestandKurz> = {}
  const zuletzt: Record<string, string> = {}
  for (const id of kennungen) stand[id] = bestand('2026-10-06', echt)
  const je: number[] = []
  let kuerzester = Infinity
  for (let w = 0; w < wochen; w++) {
    const tag = addDays('2026-11-05', 7 * w)
    const geholt = waehleFaellige(kennungen.map(k), stand, tag, 30, limit)
    je.push(geholt.length)
    for (const x of geholt) {
      kuerzester = Math.min(kuerzester, diffDays(zuletzt[x.id] ?? stand[x.id]!.geholtAm, tag))
      zuletzt[x.id] = tag
      stand[x.id] = bestand(tag, echt)
    }
  }
  return { je, kuerzester }
}
const kennungen776 = Array.from({ length: 776 }, (_, i) => String(i + 1))
const lauf = welle(kennungen776, 9, 300)
pruefe('776 gleich alte Einträge: 194 je Woche in den ersten vier Läufen ab 05.11.', lauf.je.slice(0, 4).join() === '194,194,194,194', lauf.je)
pruefe('kein Titel kommt öfter als alle 30 Tage', lauf.kuerzester >= 30, lauf.kuerzester)
pruefe('Versatz je Gruppe 0/7/14/21 Tage, nicht numerische Kennung 0', [1, 2, 3, 4].map((n) => versatzTage(String(n))).join() === '7,14,21,0' && versatzTage('alt1') === 0 && versatzTage(undefined) === 0)
pruefe('Limit bleibt Obergrenze der Welle', welle(kennungen776, 1, 50).je[0] === 50)
pruefe('frischer Titel kommt trotz Versatz nach 6 Tagen', ids(waehleFaellige([k('3')], { 3: bestand('2026-10-18', folge(2, 'Folge 2', '2026-10-15')) }, heute, 30, 5)) === '3')

console.log('\nTMDB-Folgen: laufend nach eigenem Kalender')
const release = (titleId: number, datum: string, releaseType: Release['releaseType'] = 'weekly'): Release =>
  ({ slug: `k-${titleId}`, titleId, name: 'Kulisse', releaseType, platform: 'tv', year: 2026, schedule: { firstEpisodeDate: datum, episodeCount: 1 }, sources: ['https://example.org'] }) as Release
const kalender = [release(1, heute), release(2, '2026-10-23'), release(3, '2026-11-01', 'movie'), release(4, '2026-11-01', 'disc'), release(5, '2026-11-01', 'batch')]
const laufend = [...mitKuenftigenFolgen(kalender, heute)].join(',')
pruefe('Termin ab heute zählt, Vergangenes, Film und Disc nicht', laufend === '1,5', laufend)
const staende = { a: bestand('2026-10-18', echt), b: bestand('2026-10-19', echt), c: bestand('2026-09-01', echt) }
const reihe = ids(waehleLaufende(['a', 'b', 'c', 'd', 'e'].map(k), new Set(['a', 'b', 'c', 'd']), staende, heute))
pruefe('nie geholt, dann ältester Stand; 5 Tage alt und nicht laufend fehlen', reihe === 'd,c,a', reihe)

if (verletzt > 0) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nTMDB-Folgen-Auswahl: alle Zusicherungen halten.')
