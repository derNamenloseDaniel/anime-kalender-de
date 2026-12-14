/**
 * Zusicherungen für `folgenBeimAnbieter()` (`lib/folgen-beim-anbieter.ts`): Die Zahl „Folgen verfügbar“ eines ausgebliebenen
 * CR-Termins kommt aus der frischesten Quelle, nie aus einem veralteten Dub-Eintrag.
 *
 * Fälle: Psyren vom 14.12.2026 (alter und frischer Dub-Eintrag derselben Serie, Katalog bis Folge 6). „Jetzt“ ist fest eingespeist.
 *
 * Aufruf: npx tsx pipeline/check-folgen-beim-anbieter.ts
 */
import { folgenBeimAnbieter, type DubEintrag, type KatalogFolge } from './lib/folgen-beim-anbieter.ts'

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

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
