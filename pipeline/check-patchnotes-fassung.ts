import { auslieferbarePatchnotes, patchKennung } from '../shared/patchnotes.ts'
import { lesePatchnotesDateien, leseAuslieferbarePatchnotes } from './lib/patchnotes.ts'
import { teileNachFassung } from '../web/src/lib/patchnotes.ts'

/**
 * Alter Tab nach einem Deploy (Daniel, 16.12.2026): Der Dialog zeigt Einträge, deren Kennung der Tab nicht kennt, im Kasten „Neuladen für folgende Patches“.
 * Zusagen: Kennung = Dateiname (stabil beim Überarbeiten des Textes), eindeutig im echten Ordner; jeder ausgelieferte Eintrag trägt sie; Aufteilung nur nach Kennung.
 */
let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const namen = lesePatchnotesDateien().map((d) => d.name)
const kennungen = namen.map(patchKennung)
pruefe('Kennung: eindeutig über alle Dateien des Ordners', new Set(kennungen).size === kennungen.length, kennungen.length - new Set(kennungen).size)
pruefe('Kennung: hängt nur am Dateinamen', patchKennung('a-b') === patchKennung('a-b') && patchKennung('a-b') !== patchKennung('a-c'))

const echt = leseAuslieferbarePatchnotes()
pruefe('Auslieferung: jeder Eintrag trägt eine Kennung aus dem Ordner', echt.length > 0 && echt.every((n) => n.id !== undefined && kennungen.includes(n.id)), echt.find((n) => !n.id))

const roh = (id: string, datum: string, text: string) => ({ id, datum, kategorie: 'feature', text })
const liste = auslieferbarePatchnotes([roh('alt1', '2026-12-14', 'Alt'), roh('neu1', '2026-12-15', 'Neu'), roh('alt2', '2026-12-15', 'Text überarbeitet')])
const { neuer, bekannt } = teileNachFassung(liste, ['alt1', 'alt2'])
pruefe('Aufteilung: unbekannte Kennung steht im Kasten', neuer.map((n) => n.id).join() === 'neu1', neuer)
pruefe('Aufteilung: bekannte Kennung mit geändertem Text bleibt unten', bekannt.map((n) => n.id).sort().join() === 'alt1,alt2', bekannt)
pruefe('Aufteilung: ohne Kennungen des Baus (Entwicklung) ist alles bekannt', teileNachFassung(liste, undefined).neuer.length === 0)
pruefe('Aufteilung: Eintrag ohne Kennung (alte Liste) gilt als bekannt', teileNachFassung([{ datum: '2026-12-15', kategorie: 'bugfix', text: 'x' }], []).neuer.length === 0)

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) gebrochen.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
