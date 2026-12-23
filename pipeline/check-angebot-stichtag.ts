/**
 * Zusicherung: ein Erfassungsstichtag (viele Titel eines Anbieters mit demselben `seit`-Tag in MOTN) wird nie zum „Im Angebot seit“-Termin
 * (`pipeline/bau/angebot-stichtag.ts`, gemessen 13.10.2026: Crunchyroll 31.03.2026 mit 234 Titeln, 08.01.2026 mit 29).
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-angebot-stichtag.ts`
 */
import { readFileSync } from 'node:fs'
import { STICHTAG_AB, erfassungsStichtage, stichtagSchluessel } from './bau/angebot-stichtag.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const tag = (anbieter: string, seit: string, n: number) => Array.from({ length: n }, () => ({ dienste: { [anbieter]: { seit } } }))

console.log('\nErfassungsstichtag (Schwelle):')
{
  const shows = [...tag('crunchyroll', '2026-03-31', STICHTAG_AB), ...tag('crunchyroll', '2026-04-01', STICHTAG_AB - 1), ...tag('netflix', '2026-03-31', 3)]
  const st = erfassungsStichtage(shows)
  pruefe(`ab ${STICHTAG_AB} Titeln desselben Anbieters an einem Tag ist es ein Stichtag`, st.has(stichtagSchluessel('crunchyroll', '2026-03-31')), [...st])
  pruefe('einer weniger ist keiner', !st.has(stichtagSchluessel('crunchyroll', '2026-04-01')))
  pruefe('gezählt wird je Anbieter: derselbe Tag bei einem anderen Anbieter zählt nicht mit', !st.has(stichtagSchluessel('netflix', '2026-03-31')))
  pruefe('Shows ohne Tag werden nicht mitgezählt', erfassungsStichtage(Array.from({ length: 40 }, () => ({ dienste: { crunchyroll: {} } }))).size === 0)
}

console.log('\nErfassungsstichtag (MOTN-Archiv in data/motn.json):')
{
  const motn = JSON.parse(readFileSync(new URL('../data/motn.json', import.meta.url), 'utf8')) as { shows?: Record<string, { dienste?: Record<string, { seit?: string }> }> }
  const st = erfassungsStichtage(Object.values(motn.shows ?? {}))
  /*
    Kein fester Anbietertag (23.12.2026): `fetch-motn.ts` ersetzt den Eintrag einer Serie, verlässt sie den Anbieter, sinkt die Zahl des Tages
    (Netflix 05.03.2024 lag mit 14 nur zwei über der Schwelle). Eigene Zählung als Gegenstück, die Schwelle 12 steht hier als Zahl.
  */
  const gruppen = Object.values(motn.shows ?? {}).flatMap((s) => Object.entries(s.dienste ?? {}).flatMap(([anbieter, d]) => (d.seit ? [`${anbieter}|${d.seit}`] : [])))
  const anzahl = new Map<string, number>()
  for (const g of gruppen) anzahl.set(g, (anzahl.get(g) ?? 0) + 1)
  const soll = [...anzahl].filter(([, n]) => n >= 12).map(([g]) => g).sort()
  if (!soll.length) console.log('  ⚠ WARNUNG Erfassungsstichtag: kein Anbietertag mit 12 Titeln in data/motn.json, nur die Kunstfälle haben geprüft')
  pruefe(`Stichtage sind genau die Anbietertage mit mindestens 12 Titeln (${soll.length} von ${anzahl.size})`, [...st].sort().join() === soll.join(), { gefunden: [...st].sort(), soll })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nErfassungsstichtag: alle Zusicherungen erfüllt.')
