/**
 * Ablauftest zu `schreibeCartoons` (`bau/nebendateien.ts`): Der Satz Handlung aus `data/curated/ein-satz-handlung/` steht nach dem Bau am Cartoon
 * in `cartoons.json` und an seiner Kopie im Kern (`titles-core.json`); der TMDB-Text und alle anderen Cartoons bleiben unverändert.
 * Läuft auf einer Kulisse im Temp-Ordner (`AK_ROOT`) mit erfundenen Titeln.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'cartoon-satz-'))
process.env.AK_ROOT = wurzel

let verletzt = 0
function erwarte(name: string, ok: boolean, info: unknown = ''): void {
  if (!ok) verletzt++
  console.log(`  ${ok ? '✓' : '✖'} ${name}${ok ? '' : ` — ${JSON.stringify(info)}`}`)
}

try {
  const satzOrdner = join(wurzel, 'data', 'curated', 'ein-satz-handlung')
  mkdirSync(satzOrdner, { recursive: true })
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  const eintrag = (tmdbId: number, beschreibungDe?: string) => ({
    id: -tmdbId,
    tmdbId,
    titleEn: `Erfunden ${tmdbId}`,
    jahr: 2020,
    start: '2020-01-01',
    genres: ['Animation'],
    anbieterDe: ['Netflix'],
    land: ['US'],
    geholtAm: '2026-12-26',
    beschreibungDe,
  })
  const eintraege = [eintrag(900011, 'Text A'), eintrag(900012, 'Text B'), eintrag(900013), eintrag(900014, 'Text D')]
  writeFileSync(join(wurzel, 'data', 'cartoons.json'), JSON.stringify(Object.fromEntries(eintraege.map((e) => [String(e.id), e]))))
  writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data', 'dub-confirmed.yaml'), '[]\n')
  const zeile = (id: number, satz: string) => `- id: ${id}\n  satz: ${satz}\n  quellen: [tmdb]\n  geprueftAm: 2026-12-26\n`
  writeFileSync(join(satzOrdner, 'cartoons-01.yaml'), zeile(-900012, 'Satz B'))
  writeFileSync(join(satzOrdner, 'cartoons-02.yaml'), zeile(-900013, 'Satz C') + zeile(-900019, 'Satz ohne Cartoon'))
  writeFileSync(join(satzOrdner, 'teil-01.yaml'), zeile(900011, 'Satz eines Anime'))

  const { schreibeCartoons } = await import('./bau/nebendateien.ts')
  const { schreibeKern } = await import('./bau/cartoon-kern.ts')
  const warnungen: string[] = []
  const warnen = console.warn
  console.warn = (...teile: unknown[]) => void warnungen.push(teile.join(' '))
  schreibeCartoons()
  console.warn = warnen
  const lies = (datei: string) => JSON.parse(readFileSync(join(wurzel, 'public', 'data', datei), 'utf8')) as Title[]
  const handlung = (liste: Title[]) => liste.map((t) => [t.id, t.synopsis, t.satz].join('|')).sort().join(' ')
  erwarte('cartoons.json: Satz am richtigen Cartoon, auch ohne TMDB-Text; Texte bleiben', handlung(lies('cartoons.json')) === '-900011|Text A| -900012|Text B|Satz B -900013||Satz C -900014|Text D|', handlung(lies('cartoons.json')))
  erwarte('cartoons.json: ohne Satz kein Feld', lies('cartoons.json').filter((t) => 'satz' in t).length === 2)

  const zuSaetzen = warnungen.filter((w) => w.includes('Ein-Satz-Handlung'))
  erwarte('Warnung nur zum unbekannten Cartoon, nicht zum Satz eines Anime', zuSaetzen.length === 1 && zuSaetzen[0]!.includes('-900019'), zuSaetzen)

  schreibeKern([], new Set([-900012, -900014]))
  erwarte('titles-core.json: der Kern trägt den Satz mit', handlung(lies('titles-core.json')) === '-900012|Text B|Satz B -900014|Text D|', handlung(lies('titles-core.json')))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(verletzt ? `Cartoon-Satz im Bau: ${verletzt} Zusicherung(en) verletzt.` : 'Cartoon-Satz im Bau: alle Zusicherungen halten.')
if (verletzt) process.exit(1)
