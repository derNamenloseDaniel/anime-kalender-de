/**
 * Zusicherung (25.12.2026): Das Crunchyroll-Wochenprogramm über Neujahr steht im richtigen Jahr. Die Überschrift nennt keins, der Artikel nur das der letzten
 * Aktualisierung. Bis dahin hieß jede Woche „Dezember bis Januar“ das Vorjahr: Am 28.12.2026 gelesen wäre sie 2025 gewesen, ihre Folgen „vergangen“ und verworfen.
 *
 * Kein Netz: `AK_ROOT` zeigt auf einen Wegwerf-Ordner. Aufruf: `tsx pipeline/check-woche-jahreswechsel.ts`
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { wocheAus } from '../shared/wochenprogramm.ts'

const ordner = mkdtempSync(join(tmpdir(), 'woche-jahreswechsel-'))
mkdirSync(join(ordner, 'data'))
process.env.AK_ROOT = ordner
const { artikelAuswerten } = await import('./scrape-crunchyroll-woche.ts')

let verletzt = 0
function pruefe(name: string, gefunden: unknown, erwartet: unknown): void {
  if (JSON.stringify(gefunden) === JSON.stringify(erwartet)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — erwartet ${JSON.stringify(erwartet)}, gefunden ${JSON.stringify(gefunden)}`)
}

const kopf = (spanne: string) => `Crunchyrolls aktuelles Wochenprogramm vom ${spanne}`
const UEBER_NEUJAHR = kopf('28. Dezember bis 3. Januar')

// Die Überschrift allein: [Fall, Überschrift, Jahr der Aktualisierung, Tag des Abrufs, Montag]
const FAELLE: [string, string, number, string, string | null][] = [
  ['am Montag gelesen, im alten Jahr aktualisiert', UEBER_NEUJAHR, 2026, '2026-12-28', '2026-12-28'],
  ['am Neujahrstag, noch der alte Stempel', UEBER_NEUJAHR, 2026, '2027-01-01', '2026-12-28'],
  ['am 2. Januar neu gestempelt', UEBER_NEUJAHR, 2027, '2027-01-02', '2026-12-28'],
  ['kurze Schreibweise', kopf('28.12. bis 3.1.'), 2026, '2026-12-28', '2026-12-28'],
  ['ganze Dezemberwoche', kopf('21. bis 27. Dezember'), 2026, '2026-12-25', '2026-12-21'],
  ['erste Januarwoche, schon an Silvester da', kopf('4. bis 10. Januar'), 2026, '2026-12-31', '2027-01-04'],
  ['erste Januarwoche, am Montag', kopf('4. bis 10. Januar'), 2027, '2027-01-04', '2027-01-04'],
  ['genau 14 Tage voraus gilt noch', kopf('4. bis 10. Januar'), 2026, '2026-12-21', '2027-01-04'],
  ['15 Tage voraus ist es das Jahr davor', kopf('4. bis 10. Januar'), 2026, '2026-12-20', '2026-01-04'],
  ['alte Sommerseite im Herbst bleibt im selben Jahr', kopf('6. bis 12. Juli'), 2026, '2026-10-05', '2026-07-06'],
  ['Stempel weit in der Zukunft: unlesbar statt geraten', kopf('6. bis 12. Juli'), 2028, '2026-10-05', null],
]
for (const [name, ueberschrift, jahr, heute, montag] of FAELLE) pruefe(name, wocheAus(ueberschrift, jahr, heute), montag)

// Der ganze Weg des Sammlers: zwei Serien im Kalender, je eine deutsche Folge vor und nach Neujahr
const serie = (key: string, seriesId: string, folge: number, tag: string) => [key, { time: '17:00', weekday: 1, dates: [tag], rawTitle: key, seriesId, observations: [{ date: tag, episode: folge }] }]
const kalender = Object.fromEntries([serie('serie eins', 'GEINS', 9, '2026-12-22'), serie('serie zwei', 'GZWEI', 4, '2026-12-26')])
writeFileSync(join(ordner, 'data', 'crunchyroll.json'), JSON.stringify({ scrapedAt: '2026-12-21T20:00:00.000Z', german: kalender, slots: [] }))
const zeile = (tag: string, id: string, titel: string, text: string) => ({ tag, seriesUrl: `https://www.crunchyroll.com/de/series/${id}/x`, titel, zeilen: [{ flagge: 'https://x/deutschland-flagge.png', text }] })
const roh = (jahr: string | null) => ({
  ueberschrift: UEBER_NEUJAHR,
  jahr,
  eintraege: [zeile('Dienstag', 'GEINS', 'Serie Eins', 'Folge 10\n17:00 Uhr'), zeile('Samstag', 'GZWEI', 'Serie Zwei', 'Folge 5\n17:00 Uhr'), zeile('Mittwoch', 'GEINS', 'Serie Eins', 'Folge 11\n17:00 Uhr\nerscheint am 6. Januar')],
})
const lies = () => JSON.parse(readFileSync(join(ordner, 'data', 'crunchyroll-woche.json'), 'utf8')) as { wocheAb: string; uebernommen: { episode: number; date: string }[] }
for (const [name, jahr] of [['mit Stempel 2026', '2026'], ['ohne Stempel', null]] as const) {
  await artikelAuswerten(roh(jahr), 'https://example.invalid/artikel', '2026-12-28')
  pruefe(`Sammler ${name}: Montag der Woche`, lies().wocheAb, '2026-12-28')
  pruefe(`Sammler ${name}: Folgen vor und nach Neujahr übernommen`, lies().uebernommen.map((f) => `${f.episode} ${f.date}`), ['10 2026-12-29', '5 2027-01-02'])
}

rmSync(ordner, { recursive: true, force: true })
if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('check-woche-jahreswechsel: alle Fälle grün')
