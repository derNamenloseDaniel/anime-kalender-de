/**
 * Folgenbereich statt Staffelnummer (19.12.2026, Black Clover Staffel 2): JustWatch zählt Staffeln nach dem Dienst (51, 51, 53, 16, 10 Folgen), unser Titel
 * „Staffel 1" trägt 170 Folgen, „Staffel 2" hat keine Zahl. Die laufende Summe der Folgen davor bestimmt die JustWatch-Staffeln des Titels; das serienweite
 * Gesamtfeld (Netflix, Pluto, Disney+, Amazon-Kauf von Staffel 1) gilt der Staffel 2 nicht. Die Staffelform ist aus `data/justwatch-audio.json` (Titel 195604,
 * Stand 12.12.2026) abgeschrieben, Angebote auf die strittigen Anbieter verkürzt.
 *
 * Aufruf: `npx tsx pipeline/check-jw-folgenlage.ts`
 */
import { mitStaffelTreffer, staffelSeitenZeile, kaufVerworfenZeile, staffelOffenZeile, staffelPruefZeile, type StaffelVerworfen } from './bau/11-2-5-wege-nach-begrenzung.ts'
import { eigeneStaffelnFuerSeite, folgenVorDemTitel, reihenVon } from './bau/11-2-9-folgenlage.ts'
import { staffelnImFolgenbereich } from './lib/jw-folgenlage.ts'
import { fremdeAmazonSeite, rueckfallGrund, staffelNachFolgenzahl } from './lib/jw-staffel-des-titels.ts'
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
pruefe('Abstand 3 zur Grenze (168 gegen 171): keine Auswahl', staffelnImFolgenbereich(bc, 168, undefined) === undefined)
pruefe('Ende 6 Folgen neben der Grenze 171 und 10 neben 155 (Staffel 1 mit 165 Folgen): keine Auswahl', staffelnImFolgenbereich(bc, 0, 165) === undefined)
pruefe('Abstand 2 zur Grenze zählt noch', nrn(staffelnImFolgenbereich(bc, 169, undefined)) === '5')
pruefe('eine Staffel ohne Folgenzahl: keine Auswahl', staffelnImFolgenbereich({ staffeln: [{ nr: 1, folgen: 12 }, { nr: 2 }] }, 12, undefined) === undefined)
pruefe('Staffel 2 ohne Folgenzahl (12/-/12/10), 24 Folgen davor: keine Auswahl statt der vierten', staffelnImFolgenbereich({ staffeln: [{ nr: 1, folgen: 12 }, { nr: 2 }, { nr: 3, folgen: 12 }, { nr: 4, folgen: 10 }] }, 24, undefined) === undefined)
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
/* Zwei Titel mit derselben Nummer kommen im Bestand vor (Reihe 210: 185731 und 149939 beide Staffel 2): Dann ist die Summe davor nicht eindeutig. */
const t12 = titel(11, 12, 2017, 'Fixture Doppelt'), t12b = titel(12, 12, 2018, 'Fixture Doppelt'), t3 = titel(13, undefined, 2020, 'Fixture Doppelt 3')
const doppeltNummer = (nr: Record<number, number>) => ({ nummer: (t: Title) => nr[t.id], reihe: () => [t12, t12b, t3] })
pruefe('Staffel 2 mit zwei Titeln der Nummer 1: Anfang nicht gewusst', folgenVorDemTitel(t3, doppeltNummer({ 11: 1, 12: 1, 13: 2 })) === undefined)
pruefe('Staffel 2 mit einem Titel der Nummer 1: dessen Folgen', folgenVorDemTitel(t3, doppeltNummer({ 11: 1, 13: 2 })) === 12, folgenVorDemTitel(t3, doppeltNummer({ 11: 1, 13: 2 })))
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
const ohneZahl = new Map([titel(97940, undefined, 2017, 'Black Clover'), titel(195604, 102, 2026, 'Black Clover: Staffel 2')].map((t) => [t.id, t] as const))
pruefe('Staffel davor ohne Folgenzahl: Anfang unbekannt, alle bleiben', (mitStaffelTreffer({ 195604: jwBc() }, ohneZahl)['195604'].angebote ?? []).length === 5)
const alleine = new Map([titel(195604, undefined, 2026, 'Black Clover: Staffel 2')].map((t) => [t.id, t] as const))
pruefe('Titel allein in seiner Reihe (keine Folgestaffel): nichts verengt', (mitStaffelTreffer({ 195604: jwBc() }, alleine)['195604'].angebote ?? []).length === 5)

/* Nummer und Folgenzahl gehen vor: Staffel 1 mit 20 Folgen, Staffel 2 mit 10; JustWatch 10/10/10. Die Nummer trifft JW 2 (nr 2, 10 Folgen), der Folgenbereich (20 davor) träfe JW 3. */
const vorrang = new Map([titel(1, 20, 2017, 'Fixture Vorrang'), titel(2, 10, 2026, 'Fixture Vorrang 2')].map((t) => [t.id, t] as const))
const dreimalZehn = { 2: { angebote: [cr, kanal], staffeln: staffeln([10, []], [10, [cr]], [10, [kanal]]) } } as never
pruefe('Nummer und Folgenzahl vor Folgenbereich: Staffel 2 mit 10 Folgen ist JW 2, nicht JW 3', (mitStaffelTreffer(dreimalZehn, vorrang)['2'].angebote ?? []).map((a) => a.anbieter).join() === 'Crunchyroll', mitStaffelTreffer(dreimalZehn, vorrang)['2'].angebote)

/* Spätere Runden (nurFolgenbereich): Eine Staffel, die nur über Nummer und nahe Folgenzahl bestimmt ist (Chaika 2: 10 Folgen, JW 11), verengt dort nichts; eine Serienseite trägt oft alle Staffeln. */
const chaika = new Map([titel(701, 12, 2014, 'Fixture Chaika'), titel(702, 10, 2015, 'Fixture Chaika 2')].map((t) => [t.id, t] as const))
const jwChaika = { 702: { angebote: [cr, kanal], staffeln: staffeln([12, [cr]], [11, [kanal]]) } } as never
pruefe('Runde 1 verengt die nahe Staffel (nur der Kanal)', (mitStaffelTreffer(jwChaika, chaika)['702'].angebote ?? []).map((a) => a.anbieter).join() === 'Crunchyroll Amazon Channel')
pruefe('spätere Runden lassen den Eintrag unverändert (beide Angebote)', (mitStaffelTreffer(jwChaika, chaika, undefined, true)['702'].angebote ?? []).length === 2)
pruefe('spätere Runden verengen, wo der Folgenbereich bestimmt (Black Clover Staffel 2)', (mitStaffelTreffer({ 195604: jwBc() }, titles, undefined, true)['195604'].angebote ?? []).map((a) => a.anbieter).join() === 'Crunchyroll,Crunchyroll Amazon Channel')
const vOffen: StaffelVerworfen = { angebote: 0, titel: new Set<string>() }
mitStaffelTreffer({ 195604: leereLage() }, titles, vOffen)
pruefe('Folgestaffel ohne eindeutige Staffel steht in der Offen-Zählung und im Baulog', vOffen.offen?.has('195604') === true && staffelOffenZeile('erste Runde', vOffen) === 'JustWatch-Staffel einer Folgestaffel nicht eindeutig (erste Runde): 1 Titel behalten alle Staffeln', vOffen)

/* Folgenzahl statt Nummer (20.12.2026): JustWatch führt die eigene Serie des Titels als Staffel 1, die Reihe zählt sie als 2 (Yu-Gi-Oh! GX: 180 Folgen, JW 180/104/104/48). */
console.log('\nmitStaffelTreffer (Folgenzahl, Yu-Gi-Oh! GX und Tokyo Ghoul:re nachgebaut):')
const pluto = angebot('Pluto TV', 'ADS')
const gx = new Map([titel(21, 224, 2000, 'Fixture YGO'), titel(22, 180, 2004, 'Fixture YGO GX')].map((t) => [t.id, t] as const))
const jwGx = (a1: object[]): never => ({ angebote: [pluto, netflix, kauf], staffeln: staffeln([180, a1], [104, [netflix]], [104, [netflix]], [48, [netflix]]) }) as never
const vGx: StaffelVerworfen = { angebote: 0, titel: new Set<string>() }
const gxAus = mitStaffelTreffer({ 22: jwGx([pluto]) }, gx, vGx)
const anb = (aus: Record<string, { angebote?: { anbieter: string }[] }>, id: number) => (aus[String(id)].angebote ?? []).map((a) => a.anbieter).join()
pruefe('Gleichzahl ohne Geschwister: nur die Staffel mit 180 Folgen (Pluto TV und der Kauf; Netflix der anderen Staffeln fällt)', anb(gxAus, 22) === 'Pluto TV,Amazon Video', anb(gxAus, 22))
pruefe('Gleichzahl ohne Geschwister: nicht mehr in der Offen-Zählung', !vGx.offen?.has('22'), [...(vGx.offen ?? [])])
pruefe('Gleichzahl ohne Geschwister: Titel zählt als verworfen (Netflix)', vGx.angebote === 1 && vGx.titel.has('22'), { ...vGx, titel: [...vGx.titel] })
const tg = new Map([titel(31, 30, 2014, 'Fixture Ghoul'), titel(32, 12, 2018, 'Fixture Ghoul re'), titel(33, 12, 2019, 'Fixture Ghoul re 2')].map((t) => [t.id, t] as const))
const jwTg = { 33: { angebote: [pluto, netflix], staffeln: staffeln([30, [netflix]], [12, [pluto]]) } } as never
const vTg: StaffelVerworfen = { angebote: 0, titel: new Set<string>() }
pruefe('Gleichzahl, Geschwister mit gleicher Zahl (12 und 12 gegen JW 30/12): alle bleiben, Offen-Zählung', anb(mitStaffelTreffer(jwTg, tg, vTg), 33) === 'Pluto TV,Netflix' && vTg.offen?.has('33') === true, { v: [...(vTg.offen ?? [])] })
const jwOhne = { 22: { angebote: [pluto, netflix], staffeln: staffeln([180, []], [104, [pluto, netflix]], [104, [netflix]], [48, [netflix]]) } } as never
const vOhne: StaffelVerworfen = { angebote: 0, titel: new Set<string>() }
pruefe('Gleichzahl, die Staffel ohne Angebote: alle bleiben', anb(mitStaffelTreffer(jwOhne, gx, vOhne), 22) === 'Pluto TV,Netflix' && vOhne.offen?.has('22') === true)
const jwOhneAngebot = { 22: { angebote: [], staffeln: staffeln([180, []], [104, []]) } } as never
const vKein: StaffelVerworfen = { angebote: 0, titel: new Set<string>() }
mitStaffelTreffer(jwOhneAngebot, gx, vKein)
pruefe('Titel ganz ohne JustWatch-Angebot steht nicht in der Offen-Zählung', !vKein.offen?.has('22'), [...(vKein.offen ?? [])])
const gx1 = new Map([titel(22, 180, 2004, 'Fixture YGO GX')].map((t) => [t.id, t] as const))
const vGx1: StaffelVerworfen = { angebote: 0, titel: new Set<string>() }
const vErste: StaffelVerworfen = { angebote: 0, titel: new Set<string>() }
mitStaffelTreffer({ 21: jwGx([pluto]) }, gx, vErste)
pruefe('Staffel 1 der Reihe (224 Folgen, JW ohne diese Zahl): keine Folgestaffel, keine Offen-Zählung', !vErste.offen?.has('21'), [...(vErste.offen ?? [])])
pruefe('spätere Runden lassen die Staffelwahl nach Folgenzahl unverändert (keine Folgenbereich-Lage)', anb(mitStaffelTreffer({ 22: jwGx([pluto]) }, gx, undefined, true), 22) === 'Pluto TV,Netflix,Amazon Video')
pruefe('Titel allein in der Reihe (Nummer 1, keine Folgestaffel): die Folgenzahl verengt nichts, keine Offen-Zählung', anb(mitStaffelTreffer({ 22: jwGx([pluto]) }, gx1, vGx1), 22) === 'Pluto TV,Netflix,Amazon Video' && !vGx1.offen?.has('22'), [...(vGx1.offen ?? [])])
const nf = (e: object, n: number | undefined, g: (number | undefined)[]) => staffelNachFolgenzahl(e as never, n, g)?.nr
const ygo = { staffeln: staffeln([180, [pluto]], [104, [netflix]], [104, []], [48, [netflix]]) }
console.log('\nstaffelNachFolgenzahl (reine Funktion):')
pruefe('genau eine Staffel mit gleicher Zahl und Angeboten: diese, die Nummer zählt nicht', nf(ygo, 180, [224]) === 1 && nf(ygo, 48, [224]) === 4, [nf(ygo, 180, [224]), nf(ygo, 48, [224])])
pruefe('Geschwister mit gleicher Zahl: keine Auswahl', nf(ygo, 180, [224, 180]) === undefined)
pruefe('Geschwister ohne Zahl oder mit anderer Zahl: keine Sperre', nf(ygo, 180, [undefined, 12]) === 1)
pruefe('zwei Staffeln mit gleicher Zahl und Angeboten (104 und 104 mit Angeboten): keine Auswahl', nf({ staffeln: staffeln([104, [netflix]], [104, [pluto]]) }, 104, []) === undefined)
pruefe('zweite Staffel gleicher Zahl ohne Angebote widerlegt nichts: die mit Angeboten', nf(ygo, 104, []) === 2)
pruefe('Staffel mit gleicher Zahl ohne Angebote: keine Auswahl', nf({ staffeln: staffeln([12, []], [30, [netflix]]) }, 12, []) === undefined)
pruefe('Folgenzahl nur nah (Chaika 11 gegen 10): keine Auswahl', nf({ staffeln: staffeln([11, [kanal]], [30, [cr]]) }, 10, []) === undefined)
pruefe('Titel ohne Folgenzahl: keine Auswahl', nf(ygo, undefined, []) === undefined && nf(ygo, 0, []) === undefined)
pruefe('keine Staffelliste: keine Auswahl', nf({}, 12, []) === undefined)

/* Prüfliste im Baulog (Zexal und Tales of Zestiria nachgebaut): Der Grund steht je Kennung, die Daten bleiben unberührt. */
console.log('\nPrüfliste der offenen Folgestaffeln:')
const zexal = new Map([titel(41, 70, 2009, 'Fixture Zexal'), titel(42, 73, 2011, 'Fixture Zexal II'), titel(43, 13, 2013, 'Fixture Zexal III')].map((t) => [t.id, t] as const))
const jwZ = { 43: { angebote: [pluto, netflix], staffeln: staffeln([146, [pluto]], [12, [netflix]]) } } as never
const vZ: StaffelVerworfen = { angebote: 0, titel: new Set<string>() }
const zAus = mitStaffelTreffer(jwZ, zexal, vZ)
pruefe('eine Staffel nahe der Folgenzahl unter anderer Nummer (12 gegen 13) und keine Staffel der Nummer 3: beide Gründe, alle Angebote bleiben', vZ.pruefen?.get('43') === 'eine Staffel nahe der Folgenzahl, aber Nummer 2; Abo/Gratis nur an anderer Staffel: Pluto TV, Netflix' && anb(zAus, 43) === 'Pluto TV,Netflix', [...(vZ.pruefen ?? [])])
pruefe('Prüfzeile nennt Kennung und Grund', staffelPruefZeile('erste Runde', vZ) === 'JustWatch-Staffel offen, zu prüfen (erste Runde): 1 Titel: 43 (eine Staffel nahe der Folgenzahl, aber Nummer 2; Abo/Gratis nur an anderer Staffel: Pluto TV, Netflix)', staffelPruefZeile('erste Runde', vZ))
pruefe('Prüfzeile ohne Fund nennt 0 Titel', staffelPruefZeile('erste Runde', { angebote: 0, titel: new Set<string>() }) === 'JustWatch-Staffel offen, zu prüfen (erste Runde): 0 Titel')
const rg = (e: object, n: number | undefined, nr: number | undefined) => rueckfallGrund(e as never, n, nr)
pruefe('zwei nahe Staffeln: kein Grund der Nähe', rg({ staffeln: staffeln([12, [netflix]], [14, [netflix]]) }, 13, 2) === undefined)
pruefe('Abo-Angebot an der Staffel der eigenen Nummer: kein Grund', rg({ angebote: [pluto], staffeln: staffeln([30, [pluto]], [20, [pluto]]) }, 25, 2) === undefined)
pruefe('Kauf ohne Staffel ist keine Auskunft: kein Grund', rg({ angebote: [kauf], staffeln: staffeln([30, [kauf]], [20, []]) }, 25, 2) === undefined)
pruefe('Staffel nahe mit der Nummer des Titels: kein Grund der Nähe', rg({ staffeln: staffeln([30, []], [12, []]) }, 13, 2) === undefined)

/* Nur der Kauf einer Folgestaffel fällt: der Titel steht trotzdem in der Zählung. */
const nurKauf = { 195604: { angebote: [cr, kauf], staffeln: staffeln([51, [netflix]], [51, [netflix]], [53, [netflix]], [16, [netflix]], [10, [cr]]) } } as never
const vKauf = { angebote: 0, titel: new Set<string>(), kauf: 0 }
const kaufAus = mitStaffelTreffer(nurKauf, titles, vKauf)
pruefe('Folgestaffel: nur der Kauf fällt, Crunchyroll bleibt; Titel und Kaufzahl stehen in der Zählung', (kaufAus['195604'].angebote ?? []).map((a) => a.anbieter).join() === 'Crunchyroll' && vKauf.kauf === 1 && vKauf.angebote === 0 && vKauf.titel.has('195604'), { vKauf: { ...vKauf, titel: [...vKauf.titel] }, aus: kaufAus['195604'].angebote })

/* Amazon-Seite je Staffel (26.12.2026, Sonic X: The Metarex Saga = Folgen 53 bis 78): JustWatch nennt die Seite der Staffel 1, die Reihe zählt den Titel als Staffel 2. */
console.log('\nAmazon-Seite einer anderen Staffel (Sonic X und Attack on Titan nachgebaut):')
const gti = (n: number) => `https://watch.amazon.de/detail?gti=amzn1.dv.gti.s${n}`
const prime = (n: number) => angebot('Amazon Prime Video', 'FLATRATE', gti(n))
const sonic = new Map([titel(900101, 52, 2003, 'Fixture Sonic'), titel(900102, 26, 2005, 'Fixture Sonic Season 2')].map((t) => [t.id, t] as const))
const jwSonic = { angebote: [prime(1), prime(2), netflix], staffeln: staffeln([26, [prime(1), netflix]], [26, [prime(2), netflix]], [26, []]) } as never
const urls = (aus: Record<string, { angebote?: { url?: string }[] }>, id: number) => (aus[String(id)].angebote ?? []).map((a) => a.url).join()
const vSonic: StaffelVerworfen = { angebote: 0, titel: new Set<string>() }
const sAus = mitStaffelTreffer({ 900102: jwSonic, 900101: jwSonic }, sonic, vSonic)
pruefe('Folgen 53 bis 78 sind JW-Staffel 3: weder die Seite der Staffel 1 noch der Staffel 2, Netflix bleibt', urls(sAus, 900102) === netflix.url, urls(sAus, 900102))
pruefe('Staffel 1 der Reihe behält beide Seiten', urls(sAus, 900101) === `${gti(1)},${gti(2)},${netflix.url}`, urls(sAus, 900101))
pruefe('Baulog nennt die Kennung', staffelSeitenZeile('erste Runde', vSonic) === 'Amazon-Seite einer anderen Staffel (erste Runde): 1 Titel ohne dieses Angebot: 900102', staffelSeitenZeile('erste Runde', vSonic))
pruefe('spätere Runden nehmen die fremden Seiten auch heraus', urls(mitStaffelTreffer({ 900102: jwSonic }, sonic, undefined, true), 900102) === netflix.url)
pruefe('Baulog ohne Fund nennt 0 Titel', staffelSeitenZeile('erste Runde', { angebote: 0, titel: new Set<string>() }) === 'Amazon-Seite einer anderen Staffel (erste Runde): 0 Titel ohne dieses Angebot')

/* Keine Folgensumme (25/12/22 gegen 25, 12, 12): Die Staffel mit der Nummer des Titels entscheidet. */
const aot = new Map([titel(900111, 25, 2013, 'Fixture AoT'), titel(900112, 12, 2017, 'Fixture AoT Season 2'), titel(900113, 12, 2018, 'Fixture AoT Season 3')].map((t) => [t.id, t] as const))
const jwAot = { angebote: [prime(2), prime(3)], staffeln: staffeln([25, [prime(1)]], [12, [prime(2)]], [22, [prime(3)]]) } as never
pruefe('Staffel 3: die Seite der Staffel 2 fällt, die der Staffel 3 bleibt', urls(mitStaffelTreffer({ 900113: jwAot }, aot), 900113) === gti(3), urls(mitStaffelTreffer({ 900113: jwAot }, aot), 900113))

const reihenS = reihenVon(sonic)
const eigene = (e: object, t: number) => eigeneStaffelnFuerSeite(e as never, sonic.get(t)!, reihenS).map((s) => s.nr).join()
pruefe('eigene Staffeln: Folgenbereich vor Nummer', eigene(jwSonic, 900102) === '3', eigene(jwSonic, 900102))
pruefe('eigene Staffeln: Staffel 1 der Reihe wird nicht geprüft', eigene(jwSonic, 900101) === '')
pruefe('eigene Staffeln ohne Folgenbereich: Nummer 2 und die eine mit gleicher Folgenzahl', eigene({ staffeln: staffeln([40, [prime(1)]], [30, [prime(2)]], [26, [prime(3)]]) }, 900102) === '2,3', eigene({ staffeln: staffeln([40, [prime(1)]], [30, [prime(2)]], [26, [prime(3)]]) }, 900102))

const e2 = { staffeln: staffeln([12, [prime(1), prime(9)]], [12, [prime(2), prime(9)]]) } as never
const zweite = [(e2 as { staffeln: { nr?: number }[] }).staffeln[1]!]
pruefe('Seite nur an Staffel 1, eigene ist 2: fremd', fremdeAmazonSeite(e2, gti(1), zweite))
pruefe('Seite der eigenen Staffel: nicht fremd', !fremdeAmazonSeite(e2, gti(2), zweite))
pruefe('Seite an beiden Staffeln: nicht fremd', !fremdeAmazonSeite(e2, gti(9), zweite))
pruefe('Seite an keiner Staffel: nicht fremd', !fremdeAmazonSeite(e2, gti(7), zweite))
pruefe('eigene Staffel nicht gewusst: nicht fremd', !fremdeAmazonSeite(e2, gti(1), []))
pruefe('ohne Adresse: nicht fremd', !fremdeAmazonSeite(e2, undefined, zweite))
const e3 = { staffeln: staffeln([12, [netflix]], [12, [prime(2)]]) } as never
pruefe('andere Dienste bleiben unberührt', !fremdeAmazonSeite(e3, netflix.url, [(e3 as { staffeln: { nr?: number }[] }).staffeln[1]!]))

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
