/**
 * Zusicherung: Die leeren Plattform-Kalender entstehen, bevor die Inhalts-Kennungen gerechnet werden (N59, PR 8177). Der Seitenbau
 * legte sie nachträglich in `dist/data/feeds/` nach; `meta.json` nannte für `feeds/` dann eine andere Kennung als die Dateien
 * (`check:install` rot, der Bau selbst grün, weil die Prüfung vor dem Seitenbau lief). Echte Vite-Schritte gegen eine
 * Wegwerf-Wurzel, feste Daten. Aufruf: `npx tsx pipeline/check-feed-kennungen.ts`
 */
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eigeneKennungen, uebersetzteKopie } from '../tools/vite-kennungen.ts'
import { dateiKennungen } from '../tools/daten-kennungen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  console.log(`  ${ok ? '✓' : '✗'} ${name}${ok || gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
  if (!ok) verletzt++
}

const repo = process.cwd()
const skripte = (JSON.parse(readFileSync(join(repo, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts
const wurzel = mkdtempSync(join(tmpdir(), 'feed-kennungen-'))
try {
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'public/data/feeds'), { recursive: true })
  writeFileSync(join(wurzel, 'data/kennungen.json'), JSON.stringify({ titel: [] }))
  writeFileSync(join(wurzel, 'public/data/meta.json'), JSON.stringify({ platforms: ['netflix'] }))
  writeFileSync(join(wurzel, 'public/data/feeds/all.ics'), 'BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n')

  /* Wie im Bau: erst die übersetzte Kopie (an ihr werden die Kennungen gerechnet), dann `dist/data` aus `public/data`. */
  const kopie = uebersetzteKopie(wurzel)
  cpSync(join(wurzel, 'public/data'), join(wurzel, 'dist/data'), { recursive: true })
  process.chdir(wurzel)
  const nachDemBau = eigeneKennungen(kopie).closeBundle as () => void
  nachDemBau()

  const [vorab, ausgeliefert] = [kopie, join(wurzel, 'dist/data')].map((o) => dateiKennungen(o)['feeds/'])
  pruefe('Kennung für feeds/ ist vorab dieselbe wie für die ausgelieferten Dateien', !!vorab && vorab === ausgeliefert, { vorab, ausgeliefert })
  for (const [name, ordner] of [['Kopie', kopie], ['dist', join(wurzel, 'dist/data')]] as const) {
    pruefe(`${name}: der fehlende Kalender ist da`, existsSync(join(ordner, 'feeds/platform-aniverse.ics')) && existsSync(join(ordner, 'feeds/platform-netflix.ics')))
  }
  pruefe('public/data bleibt unberührt', !existsSync(join(wurzel, 'public/data/feeds/platform-aniverse.ics')))
} finally {
  process.chdir(repo)
  rmSync(wurzel, { recursive: true, force: true })
}

/* Die Prüfung der Datenadressen läuft nach dem letzten Schritt, der `dist/` schreibt, sonst bleibt der Bau bei einem Bruch grün. */
for (const name of ['build', 'build:schlank']) {
  const s = skripte[name]!
  pruefe(`${name}: Datenadressen werden nach dem Seitenbau geprüft`, s.indexOf('daten-adressen-pruefen.mjs') > s.indexOf('build-share-pages.ts') && s.includes('build-share-pages.ts'), s)
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : 'Feed-Kennungen: vorab und ausgeliefert gleich.')
process.exit(verletzt ? 1 : 0)
