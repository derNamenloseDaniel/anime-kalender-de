/**
 * Zusicherungen zur Maskierung im RTL+-Programm (29.11.2026): Die Seite bettet das JSON ein, ein
 * Schrägstrich steht dort als `/`. Titel und Folge müssen dekodiert in den Bestand gehen.
 * Die Zeilen sind dem echten Bestand nachgebaut (Folge „Spitzenplatscher für die Krone! / …").
 */
import { literalDekodieren, sendungenAusSeite } from './fetch-tv-programm.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (!ok) {
    fehler++
    console.error(`FEHLER: ${name}`, ist ?? '')
  }
}

const eintrag = (nr: number, titel: string, folge: string | null): string => {
  const kennung = Buffer.from(`rtlde_toggo_plus+${nr}+2026-10-29`).toString('base64')
  const f = folge === null ? 'null' : `"${folge}"`
  return `{"start":{"date":"2026-10-29T10:00:00+01:00"},"end":{"date":"2026-10-29T10:20:00+01:00"},"title":"${titel}","extraTitle":${f},"x":1,"value_modal":{"id":"${kennung}"`
}

const seite = [
  eintrag(1, 'Pokémon Horizonte: Die Serie', 'Enteis wilder Kampfschrei!'),
  eintrag(2, 'Pokémon Horizonte: Die Serie', 'Spitzenplatscher für die Krone! \\u002F Laschokings Krönung!'),
  eintrag(3, 'Dragon Ball \\u002F DAIMA', 'Caf\\u00e9 Pi\\u00f1ata'),
  eintrag(4, 'Beyblade X', null),
].join(',')

const s = sendungenAusSeite(seite)
pruefe('vier Sendungen gelesen', s.length === 4, s.length)
pruefe('unmaskierte Folge bleibt', s[0]?.folge === 'Enteis wilder Kampfschrei!', s[0])
pruefe('\\u002F in der Folge wird zum Schrägstrich', s[1]?.folge === 'Spitzenplatscher für die Krone! / Laschokings Krönung!', s[1])
pruefe('\\u002F im Titel wird zum Schrägstrich', s[2]?.titel === 'Dragon Ball / DAIMA', s[2])
pruefe('andere \\u-Maskierungen werden dekodiert', s[2]?.folge === 'Café Piñata', s[2])
pruefe('ohne Folge bleibt die Folge leer', s[3]?.folge === undefined, s[3])

pruefe('kaputtes Literal bleibt unverändert', literalDekodieren('a\\xb') === 'a\\xb')
pruefe('einfacher Text bleibt', literalDekodieren('Köln') === 'Köln')

if (fehler > 0) process.exit(1)
console.log('tv-rtl-maskierung: alle Zusicherungen grün')
