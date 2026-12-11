/** „deutsche Sprachausgabe/Vertonung" als Zusage (K2q, 02.12.2026): Zusage, Verneinung, Zweifel und die bewusste Ausnahme „Tonspur". */
import { dubBefund } from './lib/sprachbefund.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (text: string, soll: string) => pruefe(`${soll}: ${text}`, dubBefund(text) === soll, dubBefund(text))

console.log('\nZusage (ja):')
gleich('Die Blu-ray ist mit deutscher und japanischer Sprachausgabe geplant.', 'ja')
gleich('ProSieben MAXX zeigt die Serie erneut mit deutscher Vertonung.', 'ja')
gleich('Alle Episoden mit japanischer und deutscher Sprachausgabe.', 'ja')
gleich('Die Serie startet mit deutscher Sprachfassung.', 'ja')
gleich('Der Film kann bis zum 31. Dezember 2026 ohne Mehrkosten mit deutscher und japanischer Sprachausgabe angesehen werden.', 'ja')

console.log('\nVerneinung (kein ja):')
gleich('Die Disc erscheint ohne deutsche Sprachausgabe.', 'unklar')
gleich('Es gibt keine deutsche Vertonung.', 'unklar')
gleich('Keine Blu-ray mit deutscher Sprachausgabe.', 'unklar')
gleich('Ohne Untertitel und ohne Extras mit deutscher Vertonung.', 'unklar')
gleich('Kein Anime mit deutscher Sprachausgabe.', 'unklar')
gleich('Ohne Mehrkosten, aber ohne deutsche Sprachausgabe.', 'unklar')
gleich('Die deutsche Sprachausgabe fehlt noch.', 'unklar')
gleich('Die Serie erscheint nur mit japanischer Sprachausgabe.', 'unklar')

console.log('\nZweifel (offen):')
gleich('Ob es eine deutsche Sprachausgabe gibt, ist noch offen.', 'offen')
gleich('Die deutsche Vertonung ist noch nicht bestätigt.', 'offen')

console.log('\nBewusst keine Zusage und bisherige Fälle:')
gleich('Die deutsche Tonspur ist dabei.', 'unklar')
gleich('Die Serie erscheint mit deutscher Synchronfassung.', 'ja')
gleich('Die Serie läuft im Originalton mit Untertiteln.', 'nein')

console.log(`Sprachbefund-Ausgabe: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
