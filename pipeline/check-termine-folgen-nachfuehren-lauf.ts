/**
 * Zusicherung (14.12.2026, Psyren Folge 7: „2 Folgen verfügbar“ statt 6): `termine-pruefen.ts` führt die Zahl „Folgen verfügbar“
 * offener Ausbleib-Vermerke aus der frischeren Quelle nach (`folgenNachfuehrenAusQuellen`, `pipeline/lib/folgen-beim-anbieter.ts`).
 * Die Funktion deckt `check-folgen-beim-anbieter.ts`; ob das Skript sie aufruft, deckt nur dieser Lauf. Das Skript läuft beim Import
 * los und liest feste Pfade, deshalb läuft es als eigener Prozess in einer Kopie mit Fixture-Daten (kein Netz, kein echter Bestand).
 * Je Fall ein eigener Vermerk mit eigener Serie.
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-termine-folgen-nachfuehren-lauf.ts`
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const wurzel = resolve(fileURLToPath(new URL('..', import.meta.url)))
const arbeit = mkdtempSync(join(tmpdir(), 'termine-folgen-'))
let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const schreibe = (pfad: string, inhalt: unknown) => {
  mkdirSync(join(arbeit, pfad, '..'), { recursive: true })
  writeFileSync(join(arbeit, pfad), JSON.stringify(inhalt))
}

const JETZT = '2026-12-14T12:00:00Z'
const kennung = (slug: string) => `G${slug.toUpperCase()}`
const adresse = (slug: string) => `https://www.crunchyroll.com/de/series/${kennung(slug)}/`
const folgen = (bis: number) => [{ staffel: 'Staffel 1', deutscheFolgen: Array.from({ length: bis }, (_, i) => ({ nummer: i + 1 })) }]
/* Dub-Eintrag: `geprueftAm` frisch (≤ 14 Tage vor JETZT) oder alt; `bis` = höchste deutsche Folge, ohne Angabe keine Folgen. */
const dubEintrag = (slug: string, geprueftAm: string, bis?: number) => ({ seriesId: kennung(slug), url: adresse(slug), geprueftAm, staffeln: bis ? folgen(bis) : [] })
const FRISCH = '2026-12-07'
const ALT = '2026-11-02'

/* Ein offener Vermerk, Folge 7 erwartet, mit der veralteten Zahl 2. */
const offen = (slug: string) => ({ id: `${slug}@2026-12-10`, slug, titleId: 1, name: slug, platform: 'crunchyroll', episode: 7, erwartetAm: '2026-12-10T09:30:00.000Z', bemerktAm: '2026-12-10T12:00:00.000Z', erschienenAm: null, folgenVerfuegbar: 2 })
const SLUGS = ['psyren', 'ohnezahl', 'nurdub', 'nurkatalog']

try {
  mkdirSync(join(arbeit, 'pipeline', 'bau'), { recursive: true })
  cpSync(join(wurzel, 'pipeline', 'termine-pruefen.ts'), join(arbeit, 'pipeline', 'termine-pruefen.ts'))
  cpSync(join(wurzel, 'pipeline', 'lib'), join(arbeit, 'pipeline', 'lib'), { recursive: true })
  cpSync(join(wurzel, 'shared'), join(arbeit, 'shared'), { recursive: true })
  cpSync(join(wurzel, 'pipeline', 'bau', 'widerlegung-staffel.ts'), join(arbeit, 'pipeline', 'bau', 'widerlegung-staffel.ts'))
  cpSync(join(wurzel, 'pipeline', 'bau', 'remake-von.ts'), join(arbeit, 'pipeline', 'bau', 'remake-von.ts'))
  cpSync(join(wurzel, 'pipeline', 'bau', 'unterreihe.ts'), join(arbeit, 'pipeline', 'bau', 'unterreihe.ts'))
  cpSync(join(wurzel, 'package.json'), join(arbeit, 'package.json'))
  mkdirSync(join(arbeit, 'daniel-zum-abarbeiten', 'listen'), { recursive: true })
  symlinkSync(join(wurzel, 'node_modules'), join(arbeit, 'node_modules'), 'junction')

  schreibe('public/data/events.json', [])
  schreibe('public/data/releases.json', SLUGS.map((slug) => ({ slug, titleId: 1, platformUrl: adresse(slug) })))
  schreibe('public/data/titles.json', [])
  schreibe('data/crunchyroll.json', { scrapedAt: '2026-10-21T08:00:00.000Z', window: { from: '2026-10-12', to: '2026-10-21' }, german: {}, slots: [] })
  /* Katalog: eine deutsche Folge 5 (`…DEDE`) der Serie „nurkatalog“, sonst nichts; die Folgen liegen vor dem Termin, der Vermerk bleibt offen. */
  schreibe('data/crunchyroll-neu.json', {
    geholtAm: '2026-12-14T08:00:00.000Z',
    folgen: [{ serieId: kennung('nurkatalog'), serie: 'nurkatalog', staffel: 'Staffel 1', nummer: 5, guid: 'GNURKATALOGDEDE', verfuegbarAb: '2026-12-01T09:30:00.000Z', gesehenAm: '2026-12-01' }],
  })
  schreibe('data/crunchyroll-dub.json', {
    serien: [
      /* Psyren: der alte Eintrag steht vorn (so nahm `find` ihn), der frische hat 6 Folgen. */
      dubEintrag('psyren', ALT, 2),
      dubEintrag('psyren', FRISCH, 6),
      /* Gegenfall: Eintrag ohne deutsche Folgen, kein Katalogbeleg → keine Zahl. */
      dubEintrag('ohnezahl', FRISCH),
      dubEintrag('nurdub', FRISCH, 4),
    ],
  })
  schreibe('data/termine-verpasst.json', SLUGS.map(offen))

  const umgebung = { ...process.env, BESTAND_ERLAUBT: '', BESTAND_SPUR: '' }
  const lauf = spawnSync(process.execPath, [join(arbeit, 'node_modules', 'tsx', 'dist', 'cli.mjs'), 'pipeline/termine-pruefen.ts', '--jetzt', JETZT], { cwd: arbeit, encoding: 'utf8', env: umgebung, timeout: 120_000 })
  const dateiPfad = join(arbeit, 'data', 'termine-verpasst.json')
  const vermerke = existsSync(dateiPfad) ? (JSON.parse(readFileSync(dateiPfad, 'utf8')) as { slug: string; folgenVerfuegbar?: number | null; erschienenAm: string | null; gestrichen?: boolean }[]) : []
  const je = (slug: string) => vermerke.find((v) => v.slug === slug)
  console.log('\ntermine-pruefen.ts als Prozess, offene Vermerke mit veralteter Zahl „Folgen verfügbar“ (2):')
  pruefe('der Lauf endet ohne Fehler', lauf.status === 0, { status: lauf.status, aus: lauf.stdout.slice(-400), fehler: lauf.stderr.slice(-400) })
  pruefe('alle vier Vermerke sind noch offen (der Katalog belegt keine Folge 7)', SLUGS.every((s) => je(s) && je(s)?.erschienenAm === null && !je(s)?.gestrichen), vermerke)
  pruefe('Psyren: die frischere Quelle (Dub vom 07.12. mit 6 Folgen) führt 2 → 6 nach, nicht der alte Eintrag', je('psyren')?.folgenVerfuegbar === 6, je('psyren'))
  pruefe('Dub ohne Folgenzahl, kein Katalogbeleg → Vermerk unverändert (2)', je('ohnezahl')?.folgenVerfuegbar === 2, je('ohnezahl'))
  pruefe('nur Dub-Eintrag (4 Folgen) → 2 → 4', je('nurdub')?.folgenVerfuegbar === 4, je('nurdub'))
  pruefe('nur Katalog (deutsche Folge 5) → 2 → 5', je('nurkatalog')?.folgenVerfuegbar === 5, je('nurkatalog'))
  pruefe('die Logzeile nennt 3 nachgeführte Vermerke', lauf.stdout.includes('3 Vermerk(e): Zahl „Folgen verfügbar“ aus frischerer Quelle nachgeführt'), lauf.stdout.slice(-600))
} finally {
  rmSync(arbeit, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
