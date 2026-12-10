/**
 * Bestandsprüfer (Banana Fish, 09.12.2026): Jeder Weg zu einer Akibapass-Dub-Vorschau (`/exklusive-dub-previews/`) steht im ausgelieferten Bestand
 * kostenlos, mit deutschem Bereich (Adresse `-de`) und nur für seine eine Folge (`lib/akibapass-vorschau-bestand.ts`). Die Quellregeln
 * (`check-akibapass-sprache.ts`, `check-zugangsart.ts`) prüfen Fixtures; hier steht, was wirklich ausgeliefert wird.
 * Liest `titles.json`, `ohne-synchro.json` und `cartoons.json`; ein Fund trägt die Titelmarke, der Bestandsbau stellt nur diesen Titel zurück.
 * Grenze: Erkannt wird nur ein Weg in `watchLinks`; Stand 10.12.2026: 1 Vorschauweg (Banana Fish 100388), 0 Funde.
 */
import { readFileSync } from 'node:fs'
import { vorschauBefunde, type VorschauTitel } from './lib/akibapass-vorschau-bestand.ts'
import { melde } from './lib/quarantaene.ts'

const lies = (datei: string): VorschauTitel[] => JSON.parse(readFileSync(`public/data/${datei}`, 'utf8')) as VorschauTitel[]

const kern = lies('titles.json')
if (!kern.length) {
  console.error('FEHLER: titles.json ist leer')
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const titel = [...kern, ...lies('ohne-synchro.json'), ...lies('cartoons.json')]
const befunde = vorschauBefunde(titel)
for (const b of befunde) {
  console.error(`Titel ${b.titleId}: Akibapass-Dub-Vorschau ${b.url}: ${b.grund}`)
  melde(b.titleId, 'akibapass-vorschau', b.grund)
}
console.log(`VERSTÖSSE: ${befunde.length}`)
if (befunde.length) process.exit(1)
const wege = titel.flatMap((t) => t.watchLinks ?? []).filter((w) => w.url?.includes('/exklusive-dub-previews/')).length
console.log(`check-akibapass-vorschau-bestand: ok (${titel.length} Titel, ${wege} Dub-Vorschau-Wege, 0 Funde)`)
