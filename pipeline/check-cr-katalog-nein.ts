/**
 * Prüfung zu `lib/cr-katalog-nein.ts`: Nein gibt es nur, wenn der deutsche Crunchyroll-Katalog Deutsch verneint und keine Quelle es nennt
 * (N-812, 20.12.2026). Fehlende Auskunft, Widerspruch, Mehrdeutigkeit, leere Serie und der US-Katalog bleiben `false`.
 * Läuft in `check:logic`.
 */
import { crKatalogNein } from './lib/cr-katalog-nein.ts'
import { zweifelAn } from './lib/katalog-ohne-weg.ts'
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

/* Amazon-Kanal (N-824): JustWatch weist am Kanal `de` aus, so sicher wie beim Bestandswächter → das Nein der Crunchyroll-Seite streicht ihn nicht. */
const kanalUrl = (n: number) => `https://watch.amazon.de/detail?gti=amzn1.dv.gti.${n}`
const kanalAngebot = (n: number, audio: string[]) => ({ anbieter: 'Crunchyroll Amazon Channel', art: 'FLATRATE', audio, url: kanalUrl(n) })
const befund = (jwId: string, tmdbId: number, angebote: unknown[], geprueftAm = '2026-12-10') =>
  ({ jwId, tmdbId, geprueftAm, angebote, staffeln: [{ nr: 1, folgen: 12, angebote }] }) as never
const befunde = {
  '11': befund('ts11', 1, [kanalAngebot(11, ['de', 'ja'])]),
  '12': befund('ts12', 2, [kanalAngebot(12, ['de', 'ja'])], '2026-10-01'),
  '13': befund('ts13', 3, [kanalAngebot(13, ['ja'])]),
  '14': befund('ts14', 4, [kanalAngebot(14, ['de', 'ja'])]),
  '15': befund('ts14', 5, [kanalAngebot(15, ['de', 'ja'])]),
  '16': { jwId: 'ts16', tmdbId: 6, geprueftAm: '2026-12-10', angebote: [kanalAngebot(16, ['de'])], staffeln: [{ nr: 1, folgen: 6, angebote: [kanalAngebot(16, ['de'])] }, { nr: 2, folgen: 6, angebote: [] }] } as never,
}
const mitKanal = crKatalogNein({ katalog, dub, justwatch: { befunde, heute: '2026-12-20' } })
const nTitel = (id: number) => ({ id, titleEn: 'Show A' }) as unknown as Title
pruefe('Kanal: frischer Befund mit de an jeder Staffel, Katalog Nein streicht den Kanal nicht (11)', mitKanal(nTitel(11), kanalUrl(11)) === false)
pruefe('Kanal: derselbe Titel ohne Kanalangabe bleibt Nein (die Crunchyroll-Seite)', mitKanal(nTitel(11)) === true)
pruefe('Kanal: Befund älter als 28 Tage, Nein gilt (12)', mitKanal(nTitel(12), kanalUrl(12)) === true)
pruefe('Kanal: Ton ohne de, Nein gilt (13)', mitKanal(nTitel(13), kanalUrl(13)) === true)
pruefe('Kanal: JustWatch-Kennung an zwei Titeln, Nein gilt (14)', mitKanal(nTitel(14), kanalUrl(14)) === true)
pruefe('Kanal: nicht jede Staffel deutsch, Nein gilt (16)', mitKanal(nTitel(16), kanalUrl(16)) === true)
pruefe('Kanal: Adresse nicht bei Amazon (Crunchyroll-Seite), Nein gilt', mitKanal(nTitel(11), 'https://www.crunchyroll.com/watch/G11') === true)
pruefe('Kanal: ohne JustWatch-Quelle gilt das Nein wie bisher', nein(nTitel(11), kanalUrl(11)) === true)

/* `zweifelAn` (Regeln des Bestandswächters): frisch, eindeutig und überall deutsch → kein Zweifel; sonst der Grund. */
const frisch = (befunde['11'] as never) as Parameters<typeof zweifelAn>[0]
const angebot = (befunde['11'] as { angebote: Parameters<typeof zweifelAn>[1][] }).angebote[0]
const nie = () => false
pruefe('zweifelAn: frischer eindeutiger Befund, kein Zweifel', zweifelAn(frisch, angebot, 'primevideo', nie, '2026-12-20') === undefined)
pruefe('zweifelAn: Befund älter als 28 Tage', zweifelAn(frisch, angebot, 'primevideo', nie, '2027-03-01') === 'JustWatch-Befund veraltet')
pruefe('zweifelAn: Kennung an mehreren Titeln', zweifelAn(frisch, angebot, 'primevideo', () => true, '2026-12-20') === 'JustWatch-Kennung an mehreren Titeln')

/* Adressname der Messung (N111): Der Katalog führt die Serie nicht, `de/<name>` verneint Deutsch (Maken-Ki, Domestic Girlfriend). */
const seite = (name: string, seriesId: string, deutschImAngebot: boolean, katalogArt = 'de') => ({ url: `https://www.crunchyroll.com/de/${name}`, seriesId, katalog: katalogArt, deutschImAngebot })
const perName = crKatalogNein({
  katalog,
  dub: [seite('maken-ki', 'GM1', false), seite('maken-ki', 'GM9', true, 'us'), seite('domestic-girlfriend', 'GD1', false), seite('doppelt', 'GX1', false), seite('doppelt', 'GX2', false), seite('nur-us', 'GU1', false, 'us'), seite('mit-ja', 'GJ1', true), seite('show-b', 'GB9', false)],
})
pruefe('Adressname: Serie nicht im Katalog, Messung verneint (zwei Titel)', perName(titel('Maken-Ki!')) === true && perName(titel('Domestic Girlfriend')) === true)
pruefe('Adressname: nur exakt, kein Anfang', perName(titel('Maken-Ki! Battling Venus')) === false)
pruefe('Adressname: zwei Kennungen unter einem Namen, US-Katalog, Ja der Messung: keine Auskunft', [titel('Doppelt'), titel('Nur US'), titel('Mit Ja')].every((t) => perName(t) === false))
pruefe('Adressname: der Katalog geht vor (Show B sagt dort Ja)', perName(titel('Show B')) === false)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log(`CR-Katalog-Nein: ok (${faelle} Fälle)`)
