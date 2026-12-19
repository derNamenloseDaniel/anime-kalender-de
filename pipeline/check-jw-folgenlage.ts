/**
 * Folgenbereich statt Staffelnummer (19.12.2026, Black Clover Staffel 2): JustWatch zählt Staffeln nach dem Dienst (51, 51, 53, 16, 10 Folgen), unser Titel
 * „Staffel 1" trägt 170 Folgen, „Staffel 2" hat keine Zahl. Die laufende Summe der Folgen davor bestimmt die JustWatch-Staffeln des Titels; das serienweite
 * Gesamtfeld (Netflix, Pluto, Disney+, Amazon-Kauf von Staffel 1) gilt der Staffel 2 nicht. Die Staffelform ist aus `data/justwatch-audio.json` (Titel 195604,
 * Stand 12.12.2026) abgeschrieben, Angebote auf die strittigen Anbieter verkürzt.
 *
 * Aufruf: `npx tsx pipeline/check-jw-folgenlage.ts`
 */
import { mitStaffelTreffer, kaufVerworfenZeile } from './bau/11-2-5-wege-nach-begrenzung.ts'
import { folgenVorDemTitel, reihenVon } from './bau/11-2-9-folgenlage.ts'
import { staffelnImFolgenbereich } from './lib/jw-folgenlage.ts'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const angebot = (anbieter: string, art = 'FLATRATE', url = `https://example.test/${anbieter.replace(/\W/g, '')}`) => ({ anbieter, art, url })
const netflix = angebot('Netflix', 'FLATRATE', 'https://www.netflix.com/title/80238012')
const disney = angebot('Disney Plus')
const cr = angebot('Crunchyroll')
const kanal = angebot('Crunchyroll Amazon Channel')
const kauf = angebot('Amazon Video', 'BUY')
const staffeln = (...f: [number, object[]][]) => f.map(([folgen, a], i) => ({ nr: i + 1, folgen, angebote: a as never }))
const nrOhne = (...f: number[]) => f.map((folgen, i) => ({ nr: i + 1, folgen, angebote: [] }))

console.log('\nstaffelnImFolgenbereich (reine Funktion, JustWatch-Zählung 51/51/53/16/10):')
const bc = { staffeln: nrOhne(51, 51, 53, 16, 10) }
const nrn = (x: { nr?: number }[] | undefined) => x?.map((s) => s.nr).join()
pruefe('hinter 170 Folgen, offen: nur die fünfte (171 liegt innerhalb der Abweichung)', nrn(staffelnImFolgenbereich(bc, 170, undefined)) === '5', nrn(staffelnImFolgenbereich(bc, 170, undefined)))
pruefe('Staffel 1 mit 170 Folgen: die ersten vier, nicht die fünfte', nrn(staffelnImFolgenbereich(bc, 0, 170)) === '1,2,3,4', nrn(staffelnImFolgenbereich(bc, 0, 170)))
pruefe('170 Folgen davor und 10 eigene: die fünfte', nrn(staffelnImFolgenbereich(bc, 170, 10)) === '5')
pruefe('Titel reicht über JustWatchs Ende hinaus: bis zum Ende', nrn(staffelnImFolgenbereich(bc, 170, 60)) === '5')
pruefe('Anfang auf keiner Grenze (120 Folgen davor): keine Auswahl', staffelnImFolgenbereich(bc, 120, undefined) === undefined)
pruefe('Ende auf keiner Grenze (Staffel 1 mit 120 Folgen): keine Auswahl', staffelnImFolgenbereich(bc, 0, 120) === undefined)
pruefe('Abstand 3 zur Grenze: keine Auswahl', staffelnImFolgenbereich(bc, 167, undefined) === undefined)
pruefe('Abstand 2 zur Grenze zählt noch', nrn(staffelnImFolgenbereich(bc, 169, undefined)) === '5')
pruefe('eine Staffel ohne Folgenzahl: keine Auswahl', staffelnImFolgenbereich({ staffeln: [{ nr: 1, folgen: 12 }, { nr: 2 }] }, 12, undefined) === undefined)
pruefe('nur eine Staffel: keine Auswahl', staffelnImFolgenbereich({ staffeln: nrOhne(12) }, 0, 12) === undefined)
pruefe('Anfang hinter der letzten Grenze: keine Auswahl', staffelnImFolgenbereich(bc, 181, undefined) === undefined)
pruefe('zwei Grenzen gleich nah (Staffel mit 2 Folgen): keine Auswahl', staffelnImFolgenbereich({ staffeln: nrOhne(10, 2, 10) }, 11, undefined) === undefined)

console.log('\nmitStaffelTreffer (Black Clover nachgebaut):')
const titel = (id: number, episodes: number | undefined, jpYear: number, name: string, format = 'TV'): Title =>
  ({ id, episodes, franchiseId: 1, jpYear, format, titleEn: name }) as unknown as Title
const jwBc = (): never => ({ angebote: [netflix, disney, cr, kanal, kauf], staffeln: staffeln([51, [netflix, cr, disney]], [51, [netflix]], [53, [netflix]], [16, [netflix, kanal]], [10, [cr, kanal]]) }) as never
const titles = new Map([titel(97940, 170, 2017, 'Black Clover'), titel(195604, undefined, 2026, 'Black Clover: Staffel 2'), titel(131680, 1, 2023, 'Black Clover: Sword of the Wizard King', 'MOVIE')].map((t) => [t.id, t] as const))
const reihen = reihenVon(titles)
pruefe('Staffel 2: 170 Folgen davor', folgenVorDemTitel(titles.get(195604)!, reihen) === 170, folgenVorDemTitel(titles.get(195604)!, reihen))
pruefe('Staffel 1: 0 Folgen davor', folgenVorDemTitel(titles.get(97940)!, reihen) === 0)
const verworfen = { angebote: 0, titel: new Set<string>(), kauf: 0 }
const aus = mitStaffelTreffer({ 195604: jwBc(), 97940: jwBc() }, titles, verworfen)
const namen = (id: number) => (aus[String(id)].angebote ?? []).map((a) => a.anbieter).join(',')
pruefe('Staffel 2: nur Crunchyroll und der Kanal; kein Netflix, Disney+, Amazon-Kauf', namen(195604) === 'Crunchyroll,Crunchyroll Amazon Channel', namen(195604))
pruefe('Staffel 1: Netflix und Disney+ bleiben, der Kauf auch', namen(97940) === 'Netflix,Disney Plus,Crunchyroll,Crunchyroll Amazon Channel,Amazon Video', namen(97940))
pruefe('verworfen zählt Abo (Netflix, Disney+) und Kauf (1) der Staffel 2', verworfen.angebote === 2 && verworfen.kauf === 1 && [...verworfen.titel].join() === '195604', verworfen)
pruefe('Baulog-Zeile nennt die Kaufzahl', kaufVerworfenZeile('erste Runde', verworfen) === 'JustWatch-Kauf-/Leihangebote der ganzen Serie bei Folgestaffeln (erste Runde): 1 nicht übernommen', kaufVerworfenZeile('erste Runde', verworfen))

console.log('\nmitStaffelTreffer (Riegel):')
const leereLage = (): never => ({ angebote: [netflix, cr], staffeln: staffeln([51, [netflix, cr]], [51, []], [53, []], [16, []], [10, []]) }) as never
pruefe('Folgenbereich ohne ein einziges Angebot (leere Staffeln widerlegen nichts): alle bleiben', (mitStaffelTreffer({ 195604: leereLage() }, titles)['195604'].angebote ?? []).length === 2)
const ohneZahl = new Map([titel(97940, undefined, 2017, 'Black Clover'), titel(195604, undefined, 2026, 'Black Clover: Staffel 2')].map((t) => [t.id, t] as const))
pruefe('Staffel davor ohne Folgenzahl: Anfang unbekannt, alle bleiben', (mitStaffelTreffer({ 195604: jwBc() }, ohneZahl)['195604'].angebote ?? []).length === 5)
const alleine = new Map([titel(195604, undefined, 2026, 'Black Clover: Staffel 2')].map((t) => [t.id, t] as const))
pruefe('Titel allein in seiner Reihe (keine Folgestaffel): nichts verengt', (mitStaffelTreffer({ 195604: jwBc() }, alleine)['195604'].angebote ?? []).length === 5)

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
