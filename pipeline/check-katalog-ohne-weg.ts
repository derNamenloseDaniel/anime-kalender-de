/**
 * Katalogtreffer bei Titeln ohne Streaming-Weg (`lib/katalog-ohne-weg.ts`, Wächter `check-katalog-ohne-weg-bestand.ts`). Fälle nach echten Befunden
 * aus `data/justwatch-audio.json` (Stand 17.12.2026): Ishura 161476, Kamisama Kiss 20801, Legend of the Galactic Heroes 100780, Bobobo 1050, Kino’s Journey 486,
 * Mission: Yozakura Family 158898; je Zusicherung ein Gegenfall. Aufruf: `npm run check:logic`.
 */
import { readFileSync } from 'node:fs'
import { katalogPlattform, katalogTreffer, katalogZeile, type KatalogEingabe } from './lib/katalog-ohne-weg.ts'
import { urteil } from './check-katalog-ohne-weg-bestand.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-17'
type Befund = KatalogEingabe['justwatch'][string]
const disney = (audio: string[]) => ({ anbieter: 'Disney Plus', art: 'FLATRATE', audio, url: 'https://www.disneyplus.com/browse/entity-811bac64-a492-4f1e-ba7a-393c825daeec' })
/** Ishura: Staffel 1 deutsch, Staffel 2 nicht. */
const ishura = (staffeln: unknown[] = [{ nr: 1, angebote: [disney(['de', 'en'])] }, { nr: 2, angebote: [disney(['en', 'ja'])] }], extra: object = {}) =>
  ({ geprueftAm: '2026-12-10', jwId: 'ts400', tmdbId: 220286, angebote: [disney(['de', 'en', 'fr', 'ja'])], staffeln, ...extra }) as unknown as Befund
const titel = (id: number, mitWeg = false) => ({ id, titleDe: `T${id}`, streams: mitWeg ? [{ platform: 'netflix', url: 'x' }] : [], watchLinks: [] }) as unknown as KatalogEingabe['titel'][number]
const lauf = (e: Partial<KatalogEingabe>) => katalogTreffer({ titel: [titel(161476)], justwatch: { 161476: ishura() }, handbelege: [], entfernt: [], heute: HEUTE, ...e })
type Beleg = KatalogEingabe['handbelege'][number]
const nein: Beleg = { anilistId: 161476, platform: 'disneyplus', dub: false, checkedAt: '2026-12-13' }
const ja: Beleg = { anilistId: 161476, platform: 'disneyplus', dub: true, checkedAt: '2026-12-14' }

console.log('\nUrteile')
pruefe('Ishura: Staffel 2 ohne de → unsicher', lauf({})[0]?.urteil === 'unsicher' && lauf({})[0]?.grund === 'nicht jede Staffel beim Anbieter deutsch', lauf({}))
const eineStaffel = lauf({ justwatch: { 161476: ishura([{ nr: 1, angebote: [disney(['de'])] }]) } })
pruefe('Gegenfall: jede Staffel deutsch → eindeutig', eineStaffel.length === 1 && eineStaffel[0].urteil === 'eindeutig' && !eineStaffel[0].grund, eineStaffel)
pruefe('Joyn kostenlos (FREE), de → eindeutig', lauf({ justwatch: { 161476: ishura([], { angebote: [{ anbieter: 'Joyn', art: 'FREE', audio: ['de'], url: 'https://www.joyn.de/serien/x' }] }) } })[0]?.urteil === 'eindeutig')
pruefe('Film ohne Staffeln, de → eindeutig', lauf({ justwatch: { 161476: ishura(undefined, { staffeln: undefined }) } })[0]?.urteil === 'eindeutig')
const mitNein = lauf({ justwatch: { 161476: ishura([]) }, handbelege: [nein] })
pruefe('Handbeleg nein → erklärt', mitNein[0]?.urteil === 'erklaert' && mitNein[0]?.grund === 'Handbeleg: nein', mitNein)
pruefe('jüngerer Handbeleg ja hebt das Nein auf → eindeutig', lauf({ justwatch: { 161476: ishura([]) }, handbelege: [nein, ja] })[0]?.urteil === 'eindeutig')
pruefe('älterer Handbeleg ja hebt das jüngere Nein nicht auf → erklärt', lauf({ justwatch: { 161476: ishura([]) }, handbelege: [ja, { ...nein, checkedAt: '2026-12-15' }] })[0]?.urteil === 'erklaert')
pruefe('Handbeleg nein bei anderem Anbieter erklärt nichts', lauf({ justwatch: { 161476: ishura([]) }, handbelege: [{ ...nein, platform: 'netflix' as const }] })[0]?.urteil === 'eindeutig')
const entfernt = lauf({ justwatch: { 161476: ishura([]) }, entfernt: [{ titleId: 161476, plattform: 'disneyplus', grund: 'belegtes Nein' }] })
pruefe('entfernter Verweis → erklärt mit Grund', entfernt[0]?.urteil === 'erklaert' && entfernt[0]?.grund === 'entfernt: belegtes Nein', entfernt)
pruefe('Befund älter als 28 Tage → unsicher', lauf({ justwatch: { 161476: ishura([], { geprueftAm: '2026-11-18' }) } })[0]?.grund === 'JustWatch-Befund veraltet')
pruefe('Befund 27 Tage alt gilt → eindeutig', lauf({ justwatch: { 161476: ishura([], { geprueftAm: '2026-11-20' }) } })[0]?.urteil === 'eindeutig')
const kamisama = lauf({ titel: [titel(20800), titel(20801)], justwatch: { 20800: ishura([]), 20801: ishura([]) } })
pruefe('Kamisama Kiss: dieselbe JustWatch-Kennung an zwei Titeln → unsicher', kamisama.length === 2 && kamisama.every((t) => t.grund === 'JustWatch-Kennung an mehreren Titeln'), kamisama)
const kino = lauf({ justwatch: { 161476: ishura([], { angebote: [{ anbieter: 'Netflix', art: 'FLATRATE', audio: [], url: 'https://www.netflix.com/title/80193421' }] }) } })
pruefe('Kino’s Journey: Netflix ohne Tonspurangabe → unsicher', kino[0]?.urteil === 'unsicher' && kino[0]?.plattform === 'netflix' && kino[0]?.grund === 'Angebot ohne Tonspurangabe', kino)

console.log('\nKein Treffer')
pruefe('Bobobo: Crunchyroll nur ja → kein Treffer', lauf({ justwatch: { 161476: ishura([], { angebote: [{ anbieter: 'Crunchyroll', art: 'FLATRATE', audio: ['ja'], url: 'https://www.crunchyroll.com/watch/G0DUMGEWN' }] }) } }).length === 0)
pruefe('Titel mit Streaming-Weg → kein Treffer', lauf({ titel: [titel(161476, true)] }).length === 0)
pruefe('ohneTreffer → kein Treffer', lauf({ justwatch: { 161476: ishura([], { ohneTreffer: true }) } }).length === 0)
pruefe('Kauf → kein Treffer', lauf({ justwatch: { 161476: ishura([], { angebote: [{ ...disney(['de']), art: 'BUY' }] }) } }).length === 0)
pruefe('Angebot ohne Adresse → kein Treffer', lauf({ justwatch: { 161476: ishura([], { angebote: [{ ...disney(['de']), url: undefined }] }) } }).length === 0)
pruefe('fremder Anbieter (Pluto TV) → kein Treffer', lauf({ justwatch: { 161476: ishura([], { angebote: [{ anbieter: 'Pluto TV', art: 'FREE', audio: ['de'], url: 'https://pluto.tv/x' }] }) } }).length === 0)
const doppelt = lauf({ justwatch: { 161476: ishura([], { angebote: [disney(['de']), { ...disney(['de']), art: 'ADS' }] }) } })
pruefe('zwei Angebote derselben Plattform → ein Treffer', doppelt.length === 1, doppelt)

console.log('\nPlattformen')
pruefe('Aniverse Amazon Channel → primevideo', katalogPlattform('Aniverse Amazon Channel') === 'primevideo')
pruefe('Crunchyroll Amazon Channel → primevideo, nicht crunchyroll', katalogPlattform('Crunchyroll Amazon Channel') === 'primevideo')
pruefe('RTL+ Max Amazon Channel → primevideo', katalogPlattform('RTL+ Max Amazon Channel') === 'primevideo')
pruefe('Netflix Standard with Ads → netflix', katalogPlattform('Netflix Standard with Ads') === 'netflix')
pruefe('Animation Digital Network → adn', katalogPlattform('Animation Digital Network') === 'adn')
pruefe('WOW → wow, Wow Fiction ist kein WOW-Abo', katalogPlattform('WOW') === 'wow' && katalogPlattform('Wow Fiction') === undefined)
pruefe('RTL+ → rtlplus, Joyn Plus → joyn', katalogPlattform('RTL+') === 'rtlplus' && katalogPlattform('Joyn Plus') === 'joyn')

console.log('\nWächter und Zählzeile')
const still = () => {}
pruefe('eindeutig → Exit 1, ein Verstoß', urteil(eineStaffel, still).code === 1 && urteil(eineStaffel, still).verstoesse === 1)
pruefe('nur unsicher und erklärt → Exit 0, kein Verstoß', urteil([...lauf({}), ...mitNein], still).code === 0 && urteil([...lauf({}), ...mitNein], still).verstoesse === 0)
const marken: [number, string][] = []
urteil([...eineStaffel, ...lauf({}), ...mitNein], (id, pruefung) => void marken.push([id, pruefung]))
pruefe('Marke je eindeutigem Titel, nicht für unsichere und erklärte', JSON.stringify(marken) === JSON.stringify([[161476, 'katalog-ohne-weg']]), marken)
pruefe('leer → Exit 0', urteil([], still).code === 0)
pruefe('Zählzeile je Urteil und Grund', katalogZeile([...lauf({}), ...mitNein, ...eineStaffel]) === 'Katalogtreffer ohne Weg: 3 — eindeutig 1, erklaert (Handbeleg: nein) 1, unsicher (nicht jede Staffel beim Anbieter deutsch) 1', katalogZeile([...lauf({}), ...mitNein, ...eineStaffel]))
pruefe('Zählzeile zählt gleiche Gründe zusammen', katalogZeile(kamisama) === 'Katalogtreffer ohne Weg: 2 — unsicher (JustWatch-Kennung an mehreren Titeln) 2', katalogZeile(kamisama))
pruefe('Wächter nennt Titel und Plattform', urteil(eineStaffel, still).zeilen.some((z) => z.includes('T161476 (161476, disneyplus)')))
pruefe('build.ts ruft schreibeKatalogPruefliste()', /\n  schreibeKatalogPruefliste\(\)\n/.test(readFileSync(new URL('./build.ts', import.meta.url), 'utf8')))

if (verletzt) {
  console.error(`\n${verletzt} Verletzung(en)`)
  process.exit(1)
}
console.log('\nkatalog-ohne-weg: alle Zusicherungen erfüllt')
