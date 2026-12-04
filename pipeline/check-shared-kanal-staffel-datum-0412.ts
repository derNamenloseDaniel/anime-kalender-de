/**
 * Zusicherung für drei Entscheidungen aus `shared/` (Q6ad, 04.12.2026):
 * - `primeKanalAnbieter`: welcher Anbieter hinter dem Prime-Kanal eines Titels steht (nur ein eindeutiger gilt);
 * - `istStaffel`: welches AniList-Format als Staffel zählt;
 * - `erstesFreiesDatum`: der erste Tag, der nicht in einer Sendepause liegt (eine Woche weiter je Pause).
 * Sollwerte sind eigene Literale, nicht aus dem Prüfling gerechnet.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-shared-kanal-staffel-datum-0412.ts`
 */
import type { StreamLink, Title } from '../shared/types.ts'
import { erstesFreiesDatum } from '../shared/synchro-original.ts'
import { istStaffel } from '../shared/titles.ts'
import { primeKanalAnbieter } from '../shared/zweitanbieter.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const weg = (platform: StreamLink['platform'], kanal?: string): StreamLink => ({ platform, url: `https://example.org/${platform}`, ...(kanal === undefined ? {} : { kanal }) }) as StreamLink
const titel = (id: number, streams: StreamLink[]): Title => ({ id, slug: `t-${id}`, streams }) as unknown as Title

console.log('\nprimeKanalAnbieter:')
{
  const je = primeKanalAnbieter([
    titel(1, [weg('primevideo', 'Crunchyroll')]),
    titel(2, [weg('primevideo', 'adn')]),
    titel(3, [weg('primevideo', 'Aniverse')]),
    titel(4, [weg('primevideo', 'crunchyroll'), weg('primevideo', 'CRUNCHYROLL')]),
    titel(5, [weg('primevideo', 'crunchyroll'), weg('primevideo', 'adn')]),
    titel(6, [weg('primevideo', 'crunchyroll'), weg('primevideo', 'Aniverse')]),
    titel(7, []),
    titel(8, [weg('primevideo')]),
    titel(9, [weg('netflix', 'crunchyroll')]),
    titel(10, [weg('netflix', 'crunchyroll'), weg('primevideo', 'adn')]),
    titel(11, [weg('primevideo', 'Aniverse'), weg('primevideo', 'Aniverse')]),
  ])
  pruefe('Kanal „Crunchyroll“ (Großbuchstabe) → crunchyroll', je.get(1) === 'crunchyroll', je.get(1))
  pruefe('Kanal „adn“ → adn', je.get(2) === 'adn', je.get(2))
  pruefe('Kanal ohne eigenen Anbieter (Aniverse) → kein Eintrag', !je.has(3))
  pruefe('zwei Prime-Wege, beide Crunchyroll (andere Schreibweise) → crunchyroll', je.get(4) === 'crunchyroll', je.get(4))
  pruefe('zwei Prime-Wege mit verschiedenen Anbietern → kein Eintrag', !je.has(5))
  pruefe('ein Anbieter-Kanal neben einem Kanal ohne Anbieter → kein Eintrag (nicht eindeutig)', !je.has(6))
  pruefe('Titel ohne Wege → kein Eintrag', !je.has(7))
  pruefe('Prime-Weg ohne Kanal → kein Eintrag', !je.has(8))
  pruefe('Kanal an einem Nicht-Prime-Weg zählt nicht', !je.has(9))
  pruefe('Nicht-Prime-Weg mit anderem Kanal daneben: der Prime-Kanal adn gilt', je.get(10) === 'adn', je.get(10))
  pruefe('zwei Prime-Wege ohne Anbieter → kein Eintrag', !je.has(11))
  pruefe('genau die Titel 1, 2, 4 und 10 sind erfasst', je.size === 4 && [1, 2, 4, 10].every((i) => je.has(i)), [...je.keys()])
  pruefe('leere Eingabe → leere Karte', primeKanalAnbieter([]).size === 0)
  /* Jede Iterable, nicht nur Felder: ein Set wird gelesen wie eine Liste. */
  const ausSet = primeKanalAnbieter(new Set([titel(21, [weg('primevideo', 'adn')]), titel(22, [weg('primevideo', 'crunchyroll')])]))
  pruefe('Set als Eingabe: beide Titel mit ihrem Anbieter', ausSet.get(21) === 'adn' && ausSet.get(22) === 'crunchyroll' && ausSet.size === 2, [...ausSet])
}

console.log('\nistStaffel:')
{
  const ja = ['TV', 'TV_SHORT', 'ONA']
  const nein = ['MOVIE', 'OVA', 'SPECIAL', 'MUSIC', 'MANGA', 'NOVEL', '', 'tv', 'Tv', 'ona', 'tv_short', ' TV']
  for (const f of ja) pruefe(`Format ${f} zählt als Staffel`, istStaffel(f) === true)
  for (const f of nein) pruefe(`Format „${f}“ zählt nicht als Staffel`, istStaffel(f) === false)
  pruefe('kein Format (undefined) zählt nicht als Staffel', istStaffel(undefined) === false)
}

console.log('\nerstesFreiesDatum:')
{
  const leer = new Set<string>()
  pruefe('keine Pause → derselbe Tag', erstesFreiesDatum('2026-10-15', leer) === '2026-10-15')
  pruefe('Pause an anderen Tagen → derselbe Tag', erstesFreiesDatum('2026-10-15', new Set(['2026-10-16', '2026-10-14', '2026-10-08'])) === '2026-10-15')
  pruefe('Pause auf dem Tag → eine Woche später', erstesFreiesDatum('2026-10-15', new Set(['2026-10-15'])) === '2026-10-22')
  pruefe('zwei Pausenwochen hintereinander → zwei Wochen später', erstesFreiesDatum('2026-10-15', new Set(['2026-10-15', '2026-10-22'])) === '2026-10-29')
  pruefe('Pause nur eine Woche später, Tag selbst frei → Tag bleibt', erstesFreiesDatum('2026-10-15', new Set(['2026-10-22'])) === '2026-10-15')
  pruefe('Lücke: Pause am Tag und in der übernächsten Woche → die frei gebliebene Woche', erstesFreiesDatum('2026-10-15', new Set(['2026-10-15', '2026-10-29'])) === '2026-10-22')
  pruefe('Monatswechsel: 29.10. gesperrt → 05.11.', erstesFreiesDatum('2026-10-29', new Set(['2026-10-29'])) === '2026-11-05')
  pruefe('Jahreswechsel: 28.12.2026 gesperrt → 04.01.2027', erstesFreiesDatum('2026-12-28', new Set(['2026-12-28'])) === '2027-01-04')
  pruefe('Jahreswechsel, zwei Pausen: 28.12. und 04.01. → 11.01.2027', erstesFreiesDatum('2026-12-28', new Set(['2026-12-28', '2027-01-04'])) === '2027-01-11')
  pruefe('Schaltjahr: 26.02.2028 gesperrt → 04.03.2028', erstesFreiesDatum('2028-02-26', new Set(['2028-02-26'])) === '2028-03-04')
  pruefe('kein Schaltjahr: 26.02.2027 gesperrt → 05.03.2027', erstesFreiesDatum('2027-02-26', new Set(['2027-02-26'])) === '2027-03-05')
  /* Obergrenze: 400 Wochenschritte, danach wird der erreichte Tag zurückgegeben, auch wenn er gesperrt ist (kein Endlosdurchlauf). */
  const start = Date.UTC(2026, 0, 1)
  const woche = (n: number): string => new Date(start + n * 7 * 864e5).toISOString().slice(0, 10)
  const gesperrt = (anzahl: number): Set<string> => new Set(Array.from({ length: anzahl }, (_, n) => woche(n)))
  pruefe('Wochenzähler im Test stimmt: Woche 400 ist der 01.09.2033', woche(400) === '2033-09-01', woche(400))
  const mit401 = erstesFreiesDatum('2026-01-01', gesperrt(401))
  pruefe('401 gesperrte Wochen → nach 400 Schritten Schluss, 01.09.2033', mit401 === '2033-09-01', mit401)
  const mit400 = erstesFreiesDatum('2026-01-01', gesperrt(400))
  pruefe('400 gesperrte Wochen → die 401. Woche (01.09.2033) ist frei', mit400 === '2033-09-01', mit400)
}

if (verletzt > 0) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nalle Zusicherungen erfüllt.')
