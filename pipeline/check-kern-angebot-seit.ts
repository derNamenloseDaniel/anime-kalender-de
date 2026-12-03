/** Kernzeilen tragen „Im Angebot seit“ aus der Auslieferung (K2k, 02.12.2026: 13 Kerntitel ohne den Wert, die Kopfzeile sprang +22 px). */
import type { Title } from '../shared/types.ts'
import { gleicheKernAngebotSeitAn, kernMitAngebotSeit } from './bau/13-5-kern-angebot-seit.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const seit = { platform: 'netflix', date: '2026-06-01' } as const
const titel = (id: number, extra: Partial<Title> = {}) => ({ id, titleEn: `T${id}`, ...extra }) as unknown as Title

console.log('\nKern: angebotSeit aus slim')
{
  const kern = [titel(30), titel(338), titel(5, { angebotSeit: seit }), titel(-9)]
  const slim = [titel(30, { angebotSeit: seit }), titel(338, { angebotSeit: seit, titleEn: 'anders' }), titel(5, { angebotSeit: seit }), titel(7, { angebotSeit: seit })]
  const neu = kernMitAngebotSeit(kern, slim)
  pruefe('Kerntitel 30 bekommt angebotSeit', neu[0].angebotSeit?.date === '2026-06-01', neu[0])
  pruefe('Kerntitel 338 bekommt angebotSeit, andere Felder bleiben', neu[1].angebotSeit?.platform === 'netflix' && neu[1].titleEn === 'T338', neu[1])
  pruefe('Zeile mit gleichem Wert bleibt dieselbe Zeile', neu[2] === kern[2])
  pruefe('Cartoon ohne Gegenstück in slim bleibt', neu[3] === kern[3])
  pruefe('Titel nur in slim wird nicht angehängt', neu.length === 4 && !neu.some((t) => t.id === 7))
  const ohne = kernMitAngebotSeit([titel(1)], [titel(1)])
  pruefe('Titel ohne angebotSeit in slim bleibt ohne', ohne[0].angebotSeit === undefined)
}

console.log('\nKern: Datei und Nachträge aus 13-7')
{
  const nachtrag = titel(99, { angebotSeit: seit })
  let geschrieben: Title[] | undefined
  const datei = { lies: () => [titel(30), nachtrag], schreibe: (k: Title[]) => { geschrieben = k } }
  const n = gleicheKernAngebotSeitAn([titel(30, { angebotSeit: seit }), nachtrag], datei)
  pruefe('eine Zeile geändert', n === 1, n)
  pruefe('13-7-Nachtrag bleibt im Kern', geschrieben?.some((t) => t.id === 99) === true && geschrieben?.length === 2, geschrieben)
  geschrieben = undefined
  const n2 = gleicheKernAngebotSeitAn([titel(30)], { lies: () => [titel(30)], schreibe: (k) => { geschrieben = k } })
  pruefe('nichts zu ergänzen: keine Schreibung', n2 === 0 && geschrieben === undefined, n2)
}

console.log(`Kern-angebotSeit: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
