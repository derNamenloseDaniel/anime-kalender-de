/**
 * Zweite Quelle für „≈“ (Issue 7911, Nachtrag 23.12.2026): Die Meldung allein genügt nicht, bei Prime auch JustWatch dazu nicht (DRAMAtical Murder).
 * Aufruf: `npm run check:logic`.
 */
import { angeboteDerStaffel, bestaetigeFaellige, jwBelegtTitel, type HandbelegKurz, type JwBefundKurz } from './lib/faellig-bestaetigung.ts'
import type { Release } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-23'
const MELDUNG = 'https://www.anime2you.de/news/1088372/aniverse-motto-to-love-ru-und-mehr/'
const rel = (o: Partial<Release> = {}): Release =>
  ({ slug: 's', titleId: 7, name: 'Serie', platform: 'primevideo', kanal: 'Aniverse', releaseType: 'batch', dateMeaning: 'available-from', schedule: { firstEpisodeDate: '2026-12-21', estimated: true }, sources: [MELDUNG], ...o }) as Release
const GTI = 'amzn1.dv.gti.fff5a93d-9b0c-4d3f-9d20-f5f3eda5fd30'
const aniverse = { anbieter: 'Aniverse Amazon Channel', art: 'FLATRATE', audio: ['de', 'ja'], url: `https://watch.amazon.de/detail?gti=${GTI}` }
const jw = (o: Partial<JwBefundKurz> = {}): JwBefundKurz => ({ geprueftAm: '2026-12-22', jwPfad: '/de/Serie/x', staffeln: [{ nr: 1, angebote: [aniverse] }], angebote: [aniverse], ...o })
/** Eine Messung genau der Seite, die JustWatch nennt, nach dem Start und mit Deutsch. */
const messung = (o: Partial<HandbelegKurz> = {}): HandbelegKurz => ({
  anilistId: 7,
  platform: 'primevideo',
  checkedAt: '2026-12-22',
  url: 'https://www.amazon.de/gp/video/detail/0UB4SA78D8SYA59JN6RTWUCQ40',
  note: `Abos: aniversede, gti=${GTI}`,
  kanalMessung: 'ja',
  ...o,
})
const lauf = (r: Release, befund?: JwBefundKurz, belege: HandbelegKurz[] = []) => bestaetigeFaellige([r], befund ? { '7': befund } : {}, HEUTE, belege)

console.log('\nDie zwei Fälle aus dem Nachtrag:')
{
  const dramatical = () => rel({ slug: 'auto-20677-primevideo' })
  const bleibt = (name: string, belege: HandbelegKurz[], befund = jw()) => {
    const r = dramatical()
    pruefe(`DRAMAtical Murder, ${name}: „≈“ bleibt`, lauf(r, befund, belege).length === 0 && r.schedule.estimated === true && r.sources?.length === 1, r)
  }
  bleibt('Meldung und JustWatch, Seite nie gemessen', [])
  bleibt('Seite ohne Deutsch', [messung({ kanalMessung: 'nein' })])
  bleibt('Seite ohne Deutsch als Handbeleg', [messung({ kanalMessung: undefined, dub: false })])
  bleibt('altes Ja mit neuem Nein in einer Zeile', [messung({ dub: true, kanalMessung: 'nein' })])
  bleibt('Seite vor dem Start gemessen', [messung({ checkedAt: '2026-12-20' })])
  bleibt('andere Seite gemessen', [messung({ note: 'gti=amzn1.dv.gti.00000000-0000' })])
  bleibt('Beleg ohne gti, JustWatch ohne Adresse', [messung({ note: undefined })], jw({ angebote: [{ ...aniverse, url: undefined as unknown as string }] }))
  bleibt('Ja eines anderen Titels', [messung({ anilistId: 8 })])
  bleibt('Ja eines anderen Anbieters', [messung({ platform: 'netflix' })])
  bleibt('Seite mit Deutsch, JustWatch ohne', [messung()], jw({ angebote: [{ ...aniverse, audio: ['ja'] }] }))
  bleibt('erst Ja, dann Nein', [messung({ checkedAt: '2026-12-21' }), messung({ checkedAt: '2026-12-23', kanalMessung: 'nein' })])
  const belegt = (name: string, belege: HandbelegKurz[]) => {
    const r = dramatical()
    pruefe(`Seite mit Deutsch (${name}): „≈“ weg, die Seite ist die Quelle`, lauf(r, jw(), belege).length === 1 && !r.schedule.estimated && r.sources?.[1] === belege.at(-1)!.url && r.quellen?.[0]?.name === 'amazon.de', r)
  }
  belegt('gti in der Notiz', [messung()])
  belegt('gti in der Adresse, am Starttag', [messung({ url: `https://www.amazon.de/gp/video/detail/${GTI}`, note: undefined, checkedAt: '2026-12-21' })])
  belegt('Handbeleg mit Deutsch', [messung({ kanalMessung: undefined, dub: true })])
  belegt('erst Nein, dann Ja', [messung({ checkedAt: '2026-12-21', kanalMessung: 'nein' }), messung({ checkedAt: '2026-12-23' })])
  const cr = rel({ platform: 'crunchyroll', kanal: undefined })
  pruefe('anderer Anbieter: Meldung plus JustWatch genügt', lauf(cr, jw({ angebote: [{ ...aniverse, anbieter: 'Crunchyroll', audio: ['de'] }] })).length === 1 && !cr.schedule.estimated && cr.quellen?.[0]?.url === 'https://www.justwatch.com/de/Serie/x', cr)
  const irregular = rel({ slug: 'auto-112300-primevideo', name: 'The Irregular at Magic High School: Visitor Arc' })
  pruefe('The Irregular: nur die Meldung, JustWatch ohne Treffer → „≈“ bleibt', lauf(irregular, { geprueftAm: '2026-12-22', ohneTreffer: true }).length === 0 && irregular.schedule.estimated === true, irregular)
}

console.log('\nStaffel:')
{
  const zwei = { nr: 2, angebote: [aniverse] }
  const nurZwei = jw({ staffeln: [{ nr: 1, angebote: [] }, zwei] })
  pruefe('„Staffel 2“ im Namen: die Staffel zählt', jwBelegtTitel(rel({ name: 'Serie – Staffel 2' }), nurZwei))
  pruefe('falsche Staffel zählt nicht', !jwBelegtTitel(rel({ name: 'Serie – Staffel 1' }), nurZwei))
  pruefe('mehrere Staffeln ohne Nummer im Namen: nicht eindeutig', !jwBelegtTitel(rel(), nurZwei))
  pruefe('einstaffelig: die Titelangabe zählt', jwBelegtTitel(rel(), jw()))
  pruefe('Film ohne Staffeln zählt', jwBelegtTitel(rel({ releaseType: 'movie' }), jw({ staffeln: undefined })))
}

console.log('\nHandbeleg:')
{
  const beleg: HandbelegKurz = { anilistId: 7, platform: 'crunchyroll', dub: true, checkedAt: '2026-12-21', url: 'https://www.crunchyroll.com/x' }
  const cr = () => rel({ platform: 'crunchyroll', kanal: undefined })
  const r = cr()
  pruefe('am Starttag, gleicher Anbieter → bestätigt', lauf(r, undefined, [beleg]).length === 1 && !r.schedule.estimated && r.sources?.includes(beleg.url!) === true, r)
  const nein = (name: string, b: HandbelegKurz, release = cr()) => pruefe(`Gegenfall: ${name}`, lauf(release, undefined, [b]).length === 0, release)
  nein('vor dem Start geprüft', { ...beleg, checkedAt: '2026-08-25' })
  nein('anderer Anbieter', { ...beleg, platform: 'netflix' })
  nein('ohne deutschen Ton', { ...beleg, dub: false })
  nein('anderer Titel', { ...beleg, anilistId: 8 })
  nein('Kanal-Termin: der Beleg unterscheidet den Kanal nicht', { ...beleg, platform: 'primevideo' }, rel())
  nein('Kanal-Messung ist kein Sprachbeleg (Demon Slayer, Hashira Training Arc)', { ...beleg, kanalMessung: 'ja' })
  const mitSeite = () => rel({ platform: 'primevideo', kanal: undefined, sprache: 'offen', platformUrl: 'https://www.amazon.de/gp/video/detail/B0DVL9GK6H' })
  nein('andere Seite desselben Anbieters', { ...beleg, platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0HG7S7624' }, mitSeite())
  pruefe('ein Beleg ohne Adresse zählt', lauf(mitSeite(), undefined, [{ ...beleg, platform: 'primevideo', url: undefined }]).length === 1)
  nein('Prime-Termin ohne Adresse: kein Beleg zuzuordnen', { ...beleg, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0HG7S7624' }, rel({ platform: 'primevideo', kanal: undefined }))
  pruefe('dieselbe Seite in anderer Schreibweise zählt', lauf(mitSeite(), undefined, [{ ...beleg, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0DVL9GK6H' }]).length === 1)
}

console.log('\nGegenfälle JustWatch (die Seite ist jeweils mit Deutsch gemessen):')
{
  const nein = (name: string, release: Release, befund: JwBefundKurz | undefined) => pruefe(`Gegenfall: ${name}`, lauf(release, befund, [messung()]).length === 0 && Boolean(release.schedule.estimated || release.sprache), release)
  nein('kein Befund', rel(), undefined)
  nein('ohne Treffer mit sonst gültigen Angaben', rel(), jw({ ohneTreffer: true }))
  pruefe('angeboteDerStaffel nennt nur die Angebote der Staffel im Namen', angeboteDerStaffel(rel({ name: 'Serie – Staffel 2' }), jw({ staffeln: [{ nr: 1 }, { nr: 2, angebote: [] }] }))?.length === 0)
  nein('Befund ohne Seite', rel(), jw({ jwPfad: undefined }))
  nein('ohne deutschen Ton', rel(), jw({ angebote: [{ ...aniverse, audio: ['ja'] }] }))
  nein('nur zum Kauf', rel(), jw({ angebote: [{ ...aniverse, art: 'BUY' }] }))
  nein('anderer Kanal', rel(), jw({ angebote: [{ ...aniverse, anbieter: 'Crunchyroll Amazon Channel' }] }))
  nein('direkt statt Kanal', rel(), jw({ angebote: [{ ...aniverse, anbieter: 'Amazon Prime Video' }] }))
  nein('vor dem Start geprüft', rel(), jw({ geprueftAm: '2026-12-20' }))
  pruefe('am Starttag geprüft zählt', jwBelegtTitel(rel(), jw({ geprueftAm: '2026-12-21' })))
  nein('Wochenfolge', rel({ releaseType: 'weekly' }), jw())
  nein('Start in der Zukunft', rel({ schedule: { firstEpisodeDate: '2026-12-30', estimated: true } }), jw({ geprueftAm: '2026-12-30' }))
  nein('widerlegt', rel({ widerlegt: {} as never }), jw())
  nein('ADN auch mit Kanalangabe', rel({ platform: 'adn' }), jw())
  nein('Erscheinungstermin ohne „im Angebot“', rel({ dateMeaning: undefined }), jw())
  const offen = rel({ platform: 'crunchyroll', kanal: undefined, releaseType: 'movie', sprache: 'offen', schedule: { firstEpisodeDate: '2026-12-15' }, dateMeaning: undefined })
  pruefe('„offen“: bestätigter deutscher Ton klärt die Sprache', lauf(offen, jw({ staffeln: undefined, angebote: [{ anbieter: 'Crunchyroll', art: 'FLATRATE', audio: ['de'] }] })).length === 1 && offen.sprache === undefined, offen)
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
