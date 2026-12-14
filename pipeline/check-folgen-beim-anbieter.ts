/**
 * Zusicherungen für `folgenBeimAnbieter()` (`lib/folgen-beim-anbieter.ts`): Die Zahl „Folgen verfügbar“ eines ausgebliebenen
 * CR-Termins kommt aus der frischesten Quelle, nie aus einem veralteten Dub-Eintrag.
 *
 * Fälle: Psyren vom 14.12.2026 (alter und frischer Dub-Eintrag derselben Serie, Katalog bis Folge 6). „Jetzt“ ist fest eingespeist.
 *
 * Aufruf: npx tsx pipeline/check-folgen-beim-anbieter.ts
 */
import { folgenBeimAnbieter, folgenNachfuehren, folgenNachfuehrenAusQuellen, type DubEintrag, type KatalogFolge } from './lib/folgen-beim-anbieter.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const JETZT = new Date('2026-12-14T15:11:00Z')
const ID = 'GT00371866'
const ADRESSE = `https://www.crunchyroll.com/de/series/${ID}/psyren`
const dub = (url: string, geprueftAm: string, bis: number): DubEintrag => ({
  url,
  seriesId: ID,
  geprueftAm,
  staffeln: [{ deutscheFolgen: Array.from({ length: bis }, (_, i) => ({ nummer: i + 1 })) }],
})
const katalog = (bis: number, serieId = ID): KatalogFolge[] => Array.from({ length: bis }, (_, i) => ({ serieId, guid: `GE${i}DEDE`, nummer: i + 1 }))

const alt = dub(`https://www.crunchyroll.com/de/series/${ID}/psyren`, '2026-11-02', 2)
const frisch = dub(`https://www.crunchyroll.com/de/series/${ID}`, '2026-12-07', 6)

pruefe('veralteter Dub-Eintrag, Katalog bis 6: 6, nicht 2', folgenBeimAnbieter(ADRESSE, [alt], katalog(6), JETZT) === 6)
pruefe('alter Eintrag steht vorn, frischer dahinter: der frische gilt', folgenBeimAnbieter(ADRESSE, [alt, frisch], [], JETZT) === 6)
pruefe('frischer Eintrag vorn, alter dahinter: derselbe Wert', folgenBeimAnbieter(ADRESSE, [frisch, alt], [], JETZT) === 6)
pruefe('veralteter Dub-Eintrag ohne Katalog: null statt 2', folgenBeimAnbieter(ADRESSE, [alt], [], JETZT) === null)
pruefe('frischer Dub-Eintrag höher als der Katalog: die höhere Zahl', folgenBeimAnbieter(ADRESSE, [frisch], katalog(4), JETZT) === 6)
pruefe('Katalog einer anderen Serie zählt nicht', folgenBeimAnbieter(ADRESSE, [alt], katalog(9, 'GXXOTHER'), JETZT) === null)
pruefe('nicht deutsche Katalogfolgen zählen nicht', folgenBeimAnbieter(ADRESSE, [], [{ serieId: ID, guid: 'GE1JAJP', nummer: 5 }], JETZT) === null)
pruefe('Katalogfolge ohne Nummer ergibt kein NaN', folgenBeimAnbieter(ADRESSE, [], [{ serieId: ID, guid: 'GE1DEDE', nummer: null }], JETZT) === null)
pruefe('ohne Adresse: null', folgenBeimAnbieter(undefined, [frisch], katalog(6), JETZT) === null)

/* Grenze: genau 14 Tage alt gilt noch, 15 nicht (JETZT = 14.12., Grenze = 30.11.). */
pruefe('Dub-Eintrag genau 14 Tage alt: gilt', folgenBeimAnbieter(ADRESSE, [dub(ADRESSE, '2026-11-30', 6)], [], JETZT) === 6)
pruefe('Dub-Eintrag 15 Tage alt ohne Katalog: null', folgenBeimAnbieter(ADRESSE, [dub(ADRESSE, '2026-11-29', 6)], [], JETZT) === null)

/* Nachführen offener Vermerke (die Verdrahtung aus termine-pruefen.ts). */
const zahl = (s: string) => (s === 'a' ? 6 : s === 'b' ? null : 3)
const vm = (slug: string, folgenVerfuegbar: number | null, extra: object = {}) => ({ slug, folgenVerfuegbar, ...extra })
const offen = [vm('a', 2), vm('b', 2), vm('c', 3), vm('a', 2, { erschienenAm: '2026-12-10T00:00:00Z' }), vm('a', 2, { gestrichen: true }), vm('a', null)]
const geaendert = folgenNachfuehren(offen, zahl)
pruefe('Nachführen: offener Vermerk 2 → 6', offen[0]!.folgenVerfuegbar === 6)
pruefe('Nachführen: null überschreibt nicht (bleibt 2)', offen[1]!.folgenVerfuegbar === 2)
pruefe('Nachführen: gleiche Zahl bleibt', offen[2]!.folgenVerfuegbar === 3)
pruefe('Nachführen: erschienener Vermerk bleibt unberührt', offen[3]!.folgenVerfuegbar === 2)
pruefe('Nachführen: gestrichener Vermerk bleibt unberührt', offen[4]!.folgenVerfuegbar === 2)
pruefe('Nachführen: unbekannte Zahl (null) wird gefüllt', offen[5]!.folgenVerfuegbar === 6)
pruefe('Nachführen: zählt genau die geänderten (2)', geaendert === 2, geaendert)

/* Verdrahtung mit echten Quellen: Psyren F7 trug 2, alter Dub-Eintrag vorn, Katalog bis 6 (Lauf vom 14.12.2026). */
const psy = [vm('cr-GT00371866', 2), vm('cr-ohne-adresse', 2)]
const nAus = folgenNachfuehrenAusQuellen(psy, new Map([['cr-GT00371866', ADRESSE]]), [alt, frisch], katalog(6), JETZT)
pruefe('Verdrahtung: Psyren 2 → 6 aus Dub und Katalog', psy[0]!.folgenVerfuegbar === 6 && nAus === 1, [psy, nAus])
pruefe('Verdrahtung: Slug ohne Adresse bleibt unberührt', psy[1]!.folgenVerfuegbar === 2)

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
