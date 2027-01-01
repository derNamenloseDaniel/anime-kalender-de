/**
 * Prime-Belege von Staffeln, die auf der Seite einer anderen Ausgabe lagen (Issue 8049 G): Wo Messung und aniSearch dieselbe eigene
 * Seite nennen, führt der Beleg dorthin; wo die Seite ein anderes Werk zeigt, entfallen Beleg und Weg. Ohne Netz.
 *
 *   npx tsx pipeline/check-prime-seite-je-staffel.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { belegFuerAus, checksNachPlattform } from './bau/09-1-1-beleg-index.ts'
import { entferneGesperrteWege } from './bau/gesperrte-belege-streichen.ts'
import { ladeBelegeEntfernt } from './lib/belege-entfernt.ts'
import { ladeHandbelege } from './lib/dub-confirmed.ts'
import type { Release, Title } from '../shared/types.ts'

const SEITE = 'https://www.amazon.de/gp/video/detail/'
const alleChecks = ladeHandbelege()
const { belegFuer } = belegFuerAus({ ...checksNachPlattform({ alleChecks }), alleChecks })
const haengtAn = (id: number, asin: string): boolean => alleChecks.some((c) => c.anilistId === id && c.url?.endsWith(`/${asin}`))

for (const [id, alt, neu] of [[21364, 'B0DNDCFJ4N', 'B0DNDD5YX2']] as const) {
  const beleg = belegFuer(id, 'primevideo', SEITE + alt, 1)
  assert.equal(beleg?.url, SEITE + neu, `${id}: der Beleg zeigt nicht auf die eigene Seite`)
  assert.equal(beleg?.dub, true, `${id}: der Beleg gilt weiter`)
  assert.ok(!haengtAn(id, alt), `${id}: an der alten Adresse hängt noch ein Beleg`)
}
for (const [id, asin] of [[2225, 'B0F6Y9H5Q4'], [21518, 'B0FW93J46S']] as const) assert.ok(!haengtAn(id, asin), `${id}: Beleg an der fremden Seite ${asin}`)

/* Der Weg entfällt auch, wenn eine andere Quelle ihn liefert; der Schwestertitel und der andere Anbieter behalten ihren. */
const titel = (id: number, ...urls: string[]): Title => ({ id, streams: urls.map((url) => ({ platform: 'primevideo', url })) }) as unknown as Title
const rtl = 'https://plus.rtl.de/heidi-classics-p_269133'
const heidi = titel(2225, `${SEITE}B0F6Y9H5Q4`, rtl)
const film = titel(9548, `${SEITE}B0F6Y9H5Q4`)
const staffel2 = titel(21518, 'https://www.amazon.de/dp/B0FW93J46S', `${SEITE}B0GRJ77R15`)
const staffel1 = titel(20923, `${SEITE}B0FW93J46S`)
const termin = { titleId: 2225, platformUrl: `${SEITE}B0F6Y9H5Q4` } as Release
const fremd = { titleId: 9548, platformUrl: `${SEITE}B0F6Y9H5Q4` } as Release
const sperrliste = ladeBelegeEntfernt(fileURLToPath(new URL('../data/belege-entfernt.yaml', import.meta.url)))
const weg = entferneGesperrteWege([heidi, film, staffel2, staffel1], [termin, fremd], sperrliste)
const adressen = (t: Title): string[] => t.streams.map((s) => s.url!)
assert.deepEqual(adressen(heidi), [rtl], '2225: der Prime-Weg auf die Filmseite bleibt nicht')
assert.deepEqual(adressen(film), [`${SEITE}B0F6Y9H5Q4`], '9548 behält die Filmseite')
assert.deepEqual(adressen(staffel2), [`${SEITE}B0GRJ77R15`], '21518: nur die eigene Seite bleibt')
assert.deepEqual(adressen(staffel1), [`${SEITE}B0FW93J46S`], '20923 behält die erste Staffel')
assert.deepEqual([termin.platformUrl, fremd.platformUrl], [undefined, `${SEITE}B0F6Y9H5Q4`], 'der Termin verliert nur seine gesperrte Adresse')
assert.deepEqual(weg, [`2225 primevideo ${SEITE}B0F6Y9H5Q4`, '21518 primevideo https://www.amazon.de/dp/B0FW93J46S'], 'genau die entfallenen Wege werden gemeldet')
assert.deepEqual(entferneGesperrteWege([titel(1, `${SEITE}B0CWLSM344`)], [], [{ anilistId: 1, url: `${SEITE}B0CWLSM344`, grund: 'x', entferntAm: 'x' }]), [], 'ohne wegEntfaellt bleibt der Verweis')

/* Derselbe Weg unter „Weitere Anbieter“: Café Terrace Staffel 2 (166477), Amazon-Seite ohne Folgen. */
const cr = { name: 'Crunchyroll', url: 'https://www.crunchyroll.com/de/series/GQWH0MPQ7/the-caf-terrace-and-its-goddesses' }
const leer = { name: 'Amazon Prime (Crunchyroll)', url: `${SEITE}B0D72JZL6K` }
const cafe = (id: number, ...watchLinks: object[]): Title => ({ id, streams: [], watchLinks }) as unknown as Title
const cafe2 = cafe(166477, leer, cr)
const cafe1 = cafe(154412, leer)
assert.deepEqual(entferneGesperrteWege([cafe2, cafe1], [], sperrliste), [`166477 Amazon Prime (Crunchyroll) ${SEITE}B0D72JZL6K`], 'der entfallene weitere Weg wird gemeldet')
assert.deepEqual(cafe2.watchLinks, [cr], '166477: der Weg zur leeren Amazon-Seite bleibt nicht, die übrigen schon')
assert.deepEqual(cafe1.watchLinks, [leer], 'ein anderer Titel behält seinen weiteren Weg')

const schreiben = readFileSync(new URL('./bau/13-schreiben.ts', import.meta.url), 'utf8')
assert.ok(schreiben.includes('entferneGesperrteWegeImBau(allTitles, [...releases, ...events])'), '13-schreiben ruft den Schritt')
console.log('check-prime-seite-je-staffel: 1 Adresse berichtigt, 3 Wege entfernt ✓')
