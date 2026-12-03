/**
 * Zusicherung zu `pipeline/bau/beleg-art-laden.ts` (Auflage A5 des Prüfers, PR 5802): Der Lader liest die Quelldateien und schreibt `dubBeleg` an die Wege.
 * Kulisse in einem Wegwerf-Ordner (`AK_ROOT`, vor dem Import gesetzt): je ein Handbeleg, ein Crunchyroll-Katalogeintrag, eine Prime-Meldung,
 * eine gesperrte Prime-Meldung und ein Weg aus `motnTon`. Kein Lesen des echten Bestands. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { StreamLink, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'beleg-art-lader-'))
process.env.AK_ROOT = wurzel
const daten = join(wurzel, 'data')
mkdirSync(join(daten, 'curated'), { recursive: true })
/* JSON ist gültiges YAML: die Handdateien dürfen so geschrieben werden. */
const schreibe = (name: string, inhalt: unknown) => writeFileSync(join(daten, name), JSON.stringify(inhalt))
const PRIME_OFFEN = 'https://www.amazon.de/dp/B0AAAAAAAA'
const PRIME_GESPERRT = 'https://www.amazon.de/dp/B0CCCCCCCC'
schreibe('dub-confirmed.yaml', [{ anilistId: 1, platform: 'netflix', dub: true, checkedAt: '2026-11-12' }])
schreibe('crunchyroll-dub.json', { scrapedAt: '2026-11-23T00:00:00Z', serien: [{ url: 'http://www.crunchyroll.com/de/x', seriesId: 'SER1', geprueftAm: '2026-11-23', deutschImAngebot: true }] })
schreibe('prime-zugeordnet.json', {
  [PRIME_OFFEN]: { titleId: 2, asin: 'B0AAAAAAAA', folgen: [{ unsere: 1, sprachen: ['Deutsch'] }] },
  [PRIME_GESPERRT]: { titleId: 3, asin: 'B0CCCCCCCC', folgen: [{ unsere: 1, sprachen: ['Deutsch'] }] },
})
schreibe('belege-entfernt.yaml', [{ anilistId: 3, url: PRIME_GESPERRT }])

const { kennzeichneBelegeAusDateien } = await import('./bau/beleg-art-laden.ts')
const { motnTonSchluessel } = await import('./lib/belegstaerke.ts')

const weg = (extra: Partial<StreamLink>): StreamLink => ({ zugang: 'abo', dub: true, ...extra }) as StreamLink
const MOTN_URL = 'https://www.disneyplus.com/series/x/1'
const titel = [
  { id: 1, streams: [weg({ platform: 'netflix', url: 'https://www.netflix.com/title/1' }), weg({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/SER1/x' })] },
  { id: 2, streams: [weg({ platform: 'primevideo', url: PRIME_OFFEN })] },
  { id: 3, streams: [weg({ platform: 'primevideo', url: PRIME_GESPERRT })] },
  { id: 4, streams: [weg({ platform: 'disneyplus', url: MOTN_URL })] },
  { id: 5, streams: [weg({ platform: 'adn', url: 'https://animationdigitalnetwork.com/x' })] },
] as unknown as Title[]
const n = kennzeichneBelegeAusDateien(titel, new Set([motnTonSchluessel(4, MOTN_URL)]))
const beleg = (i: number, j = 0) => titel[i]!.streams[j]!.dubBeleg

console.log('\nLader mit Kulisse:')
pruefe('Handbeleg aus der Handdatei: hand@Prüfdatum', beleg(0) === 'hand@2026-11-12', beleg(0))
pruefe('Crunchyroll-Katalog aus der Katalogdatei: katalog@Abrufdatum', beleg(0, 1) === 'katalog@2026-11-23', beleg(0, 1))
pruefe('Prime-Meldung aus der Meldungsdatei: meldung', beleg(1) === 'meldung', beleg(1))
pruefe('gesperrte Prime-Seite (belege-entfernt) zählt nicht: kein Beleg', beleg(2) === undefined, beleg(2))
pruefe('Weg aus motnTon: tonspur', beleg(3) === 'tonspur', beleg(3))
pruefe('Weg ohne jede Quelle bleibt ohne Beleg', beleg(4) === undefined, beleg(4))
pruefe('der Lader zählt die Wege mit Beleg', n === 4, n)

if (verletzt) {
  console.error(`\n✖ ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\n✓ Belegart-Lader: Zusicherungen ok')
