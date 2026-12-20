/**
 * Prüfung zu `lib/cr-katalog-nein.ts`: Nein gibt es nur, wenn der deutsche Crunchyroll-Katalog Deutsch verneint und keine Quelle es nennt
 * (N-812, 20.12.2026). Fehlende Auskunft, Widerspruch, Mehrdeutigkeit, leere Serie und der US-Katalog bleiben `false`.
 * Läuft in `check:logic`.
 */
import { crKatalogNein } from './lib/cr-katalog-nein.ts'
import type { Title } from '../shared/types.ts'

let fehler = 0
let faelle = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  faelle++
  if (ok) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`FEHLER: ${name} ${JSON.stringify(info)}`)
}

const eintrag = (id: string, titel: string, audio: string[], folgen = 12) => ({ id, titel, slug: titel.toLowerCase().replace(/\W+/g, '-'), audio, folgen })
const katalog = [
  eintrag('GA1', 'Show A', ['en-US']),
  eintrag('GB1', 'Show B', ['ja-JP', 'de-DE']),
  eintrag('GC1', 'Show C', ['en-US']),
  eintrag('GD1', 'Show D', ['en-US'], 0),
  eintrag('GE1', 'Show E', ['en-US']),
  eintrag('GF1', 'Show F', ['en-US']),
  eintrag('GF2', 'Show F', ['en-US']),
  eintrag('GG1', 'Show G', []),
]
const dub = [
  { seriesId: 'GC1', katalog: 'de', deutschImAngebot: true },
  { seriesId: 'GE1', katalog: 'us', deutschImAngebot: true },
  { seriesId: 'GG1', katalog: 'de', deutschImAngebot: false },
  { seriesId: 'GH1', katalog: 'us', deutschImAngebot: false },
]
const nein = crKatalogNein({ katalog: [...katalog, eintrag('GH1', 'Show H', [])], dub })
const titel = (titleEn?: string, extra: Partial<Title> = {}) => ({ id: 1, titleEn, ...extra }) as unknown as Title

pruefe('Katalog ohne de-DE: Nein (Show A)', nein(titel('Show A')) === true)
pruefe('Folgestaffel über den Reihenkopf: Nein (Show A Season 2)', nein(titel('Show A Season 2')) === true)
pruefe('Name aus dem deutschen Titel zählt auch', nein(titel(undefined, { titleDe: 'Show A 2' } as never)) === true)
pruefe('Katalog mit de-DE: kein Nein (Show B)', nein(titel('Show B')) === false)
pruefe('Katalog verneint, Serienabruf nennt Deutsch: Widerspruch, kein Nein (Show C)', nein(titel('Show C')) === false)
pruefe('Serie ohne abrufbare Folgen sagt nichts (Show D)', nein(titel('Show D')) === false)
pruefe('Abruf aus dem US-Katalog zählt nicht, Katalog verneint weiter (Show E)', nein(titel('Show E')) === true)
pruefe('zwei Serien gleichen Namens: mehrdeutig, kein Nein (Show F)', nein(titel('Show F')) === false)
pruefe('Serienabruf aus dem deutschen Katalog verneint bei leerer Tonliste (Show G)', nein(titel('Show G')) === true)
pruefe('nur ein US-Abruf verneint: keine Auskunft (Show H)', nein(titel('Show H')) === false)
pruefe('Serie fehlt im Katalog: keine Auskunft', nein(titel('Show Z')) === false)
pruefe('Titel ohne Namen: keine Auskunft', nein(titel(undefined)) === false)
pruefe('zwei Namen führen zu verschiedenen Serien: keine Auskunft', nein(titel('Show A', { titleDe: 'Show B' } as never)) === false)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log(`CR-Katalog-Nein: ok (${faelle} Fälle)`)
