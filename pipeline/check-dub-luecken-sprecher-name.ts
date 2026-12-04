/**
 * Zusicherung: `dubLuecken` (Aufzählung der Folgen ohne deutschen Ton in der Detailansicht) sowie `sprecherNormal` und
 * `sprecherName` (Namensvergleich in Bau und Oberfläche) tun, was ihr Kopfkommentar sagt. Soll-Werte sind eigene Literale;
 * die Sprechernamen sind echte Schreibweisen aus `public/data/sprecher.json`. Läuft in `check:logic`.
 */
import { dubLuecken } from '../shared/dub-grenze.ts'
import { sprecherName, sprecherNormal } from '../shared/sprecher.ts'

let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (ist === soll) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — erwartet: ${JSON.stringify(soll)}, gefunden: ${JSON.stringify(ist)}`)
}

console.log('\ndubLuecken:')
gleich('keine Bereiche (undefined)', dubLuecken(undefined), null)
gleich('leere Liste', dubLuecken([]), null)
gleich('alles deutsch', dubLuecken([{ from: 1, to: 6, dub: true }, { from: 7, to: 12, dub: true }]), null)
gleich('alles undeutsch gibt null', dubLuecken([{ from: 1, to: 6, dub: false }, { from: 7, to: 12, dub: false }]), null)
gleich('eine einzelne undeutsche Folge', dubLuecken([{ from: 1, to: 4, dub: true }, { from: 5, to: 5, dub: false }, { from: 6, to: 12, dub: true }]), '5')
gleich('eine Spanne', dubLuecken([{ from: 1, to: 4, dub: true }, { from: 5, to: 7, dub: false }, { from: 8, to: 12, dub: true }]), '5–7')
gleich('Spanne aus zwei Folgen', dubLuecken([{ from: 1, to: 2, dub: true }, { from: 3, to: 4, dub: false }]), '3–4')
gleich('zwei Lücken, Einzelfolge und Spanne', dubLuecken([{ from: 1, to: 4, dub: true }, { from: 5, to: 5, dub: false }, { from: 6, to: 8, dub: true }, { from: 9, to: 11, dub: false }]), '5, 9–11')
gleich('unsortierte Eingabe wird sortiert', dubLuecken([{ from: 20, to: 22, dub: false }, { from: 6, to: 12, dub: true }, { from: 5, to: 5, dub: false }, { from: 1, to: 4, dub: true }]), '5, 20–22')
gleich('drei Lücken in Reihenfolge', dubLuecken([{ from: 9, to: 9, dub: false }, { from: 3, to: 3, dub: false }, { from: 6, to: 6, dub: false }, { from: 1, to: 2, dub: true }]), '3, 6, 9')
gleich('Eingabe bleibt unverändert', JSON.stringify((() => { const e = [{ from: 9, to: 9, dub: false }, { from: 1, to: 2, dub: true }]; dubLuecken(e); return e })()), '[{"from":9,"to":9,"dub":false},{"from":1,"to":2,"dub":true}]')

console.log('\nsprecherNormal:')
gleich('Umlaut ü (Achim Schülke)', sprecherNormal('Achim Schülke'), 'achim schulke')
gleich('Umlaut ä', sprecherNormal('Anna Bär'), 'anna bar')
gleich('Umlaut ö', sprecherNormal('Jörg Hengstler'), 'jorg hengstler')
gleich('ß wird ss (Andreschka Großmann)', sprecherNormal('Andreschka Großmann'), 'andreschka grossmann')
gleich('Akzent é (André Beyer)', sprecherNormal('André Beyer'), 'andre beyer')
gleich('Akzent á (Kuricová)', sprecherNormal('Anna-Maria Kuricová'), 'anna-maria kuricova')
gleich('Akzent é (Andrés Mendez)', sprecherNormal('Andrés Mendez'), 'andres mendez')
gleich('Großbuchstaben', sprecherNormal('JOSEF TRATNIK'), 'josef tratnik')
gleich('Kleinschreibung gleich Schreibweise', sprecherNormal('josef tratnik'), sprecherNormal('Josef Tratnik'))
gleich('doppelte Leerzeichen', sprecherNormal('Josef  Tratnik'), 'josef tratnik')
gleich('Tab und Zeilenumbruch', sprecherNormal('Josef\t\nTratnik'), 'josef tratnik')
gleich('Leerraum außen', sprecherNormal('  Josef Tratnik  '), 'josef tratnik')
gleich('zerlegtes ü (u + U+0308) gleich vorgefertigtem ü', sprecherNormal('Schülke'), sprecherNormal('Schülke'))
gleich('zerlegtes é (e + U+0301)', sprecherNormal('André Beyer'), 'andre beyer')
gleich('leerer Name', sprecherNormal(''), '')

console.log('\nsprecherName:')
gleich('doppelte Leerzeichen (Josef  Tratnik)', sprecherName('Josef  Tratnik'), 'Josef Tratnik')
gleich('Leerraum außen', sprecherName('  Achim Schülke '), 'Achim Schülke')
gleich('Tab und Zeilenumbruch', sprecherName('Anna\t\n Bär'), 'Anna Bär')
gleich('Groß- und Kleinschreibung bleibt', sprecherName('André  BEYER'), 'André BEYER')
gleich('Umlaute und Akzente bleiben', sprecherName('Anna-Maria  Kuricová'), 'Anna-Maria Kuricová')
gleich('sauberer Name bleibt gleich', sprecherName('Andreschka Großmann'), 'Andreschka Großmann')
gleich('leerer Name', sprecherName('   '), '')

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nOK')
