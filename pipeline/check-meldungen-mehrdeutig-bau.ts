/**
 * Ablauftest zu `schreibeMeldungen` (`bau/nebendateien.ts`): Eine Meldung, deren »Name« zwei Titel tragen, landet nicht in `public/data/meldungen.json`,
 * sondern als namentliche Logzeile (`mehrdeutigeMeldungenZeile`); die mit Jahr in Klammern und die mit eindeutigem Namen bleiben (13.12.2026).
 * Kulisse im Temp-Ordner (`AK_ROOT`), erfundene Titel ab 900000.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { festeUhr } from '../tools/feste-uhr.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'meldungen-mehrdeutig-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')

const vorschlag = (name: string, extra: Record<string, unknown> = {}) => ({
  articleTitle: `${name} erscheint im Februar`,
  articleUrl: `https://www.anime2you.de/news/9000${name.length}/`,
  publishedAt: '2026-12-01',
  category: 'disc',
  platforms: ['disc'],
  dates: [{ month: '2027-02', context: 'im Februar 2027' }],
  ...extra,
})
const titel = (id: number, titleEn: string, franchiseId: number, jpYear: number) => ({ id, franchiseId, titleEn, format: 'TV', jpYear, episodes: 12 })
writeFileSync(
  join(wurzel, 'data', 'proposals', 'anime2you.json'),
  JSON.stringify({ proposals: [vorschlag('»Doppelgaenger«'), vorschlag('»Doppelgaenger« (2016)'), vorschlag('»Einzelgaenger«'), vorschlag('»Zwillingsserie«'), vorschlag('»Zwillingsserie« (1999)')] }),
)
const slim = [titel(900401, 'Doppelgaenger', 900401, 1997), titel(900402, 'Doppelgaenger', 900402, 2016), titel(900403, 'Einzelgaenger', 900403, 2020), titel(900404, 'Zwillingsserie', 900404, 1999), titel(900405, 'Zwillingsserie', 900405, 2001)]

let verletzt = 0
const pruefe = (name: string, ok: boolean, gefunden?: unknown) => {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}
const zeilen: string[] = []
const echtesLog = console.log
const uhrZurueck = festeUhr('2026-12-13T10:00:00Z')
try {
  const { schreibeMeldungen } = await import('./bau/nebendateien.ts')
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  schreibeMeldungen(slim as never)
  console.log = echtesLog
  const meldungen = JSON.parse(readFileSync(join(wurzel, 'public', 'data', 'meldungen.json'), 'utf8')) as { titleId: number; titel: string }[]
  const ids = meldungen.map((m) => m.titleId).sort()
  pruefe('Bau: der Meldetag („gesehenAm“) ist der heutige Tag (3. Argument von meldungenAus)', meldungen.length > 0 && meldungen.every((m) => (m as unknown as { quelle: { gesehenAm: string } }).quelle.gesehenAm === '2026-12-13'), meldungen[0])
  pruefe('Bau: nur die Meldungen mit Jahr oder eindeutigem Namen stehen in meldungen.json (900402, 900403, 900404)', ids.join() === '900402,900403,900404', meldungen)
  const zeile = zeilen.find((z) => z.includes('Namen, den mehrere Titel tragen'))
  pruefe('Bau: die mehrdeutigen Überschriften stehen namentlich im Log (zwei: Doppelgaenger, Zwillingsserie)', !!zeile?.includes('2 Meldungen') && !!zeile.includes('»Doppelgaenger« erscheint im Februar') && !!zeile.includes('»Zwillingsserie« erscheint im Februar') && !zeile.includes('(2016)'), zeile)
} finally {
  console.log = echtesLog
  uhrZurueck()
  rmSync(wurzel, { recursive: true, force: true })
}
if (verletzt) process.exit(1)
