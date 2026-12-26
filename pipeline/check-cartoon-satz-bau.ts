/**
 * Ablauftest zur Handlung der Cartoons im Bau (`bau/cartoon-handlungen.ts`, 26.12.2026): TMDB-Text und Satz aus `data/curated/ein-satz-handlung/`
 * stehen danach in `synopses/c<n>.json`, nicht in `cartoons.json` und nicht im Kern; die Gruppen der Anime bleiben, und die Ausgabe in eigenen
 * Kennungen (`lib/ausgabe-kennung.ts`) lässt die Cartoon-Dateien, wie sie sind.
 * Läuft auf einer Kulisse im Temp-Ordner (`AK_ROOT`) mit erfundenen Titeln.
 */
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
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

const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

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
  const eintraege = [eintrag(900011, 'Text A'), eintrag(900012, 'Text B'), eintrag(900013), eintrag(900044, 'Text D')]
  writeFileSync(join(wurzel, 'data', 'cartoons.json'), JSON.stringify(Object.fromEntries(eintraege.map((e) => [String(e.id), e]))))
  writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data', 'dub-confirmed.yaml'), '[]\n')
  const zeile = (id: number, satz: string) => `- id: ${id}\n  satz: ${satz}\n  quellen: [tmdb]\n  geprueftAm: 2026-12-26\n`
  writeFileSync(join(satzOrdner, 'cartoons-01.yaml'), zeile(-900012, 'Satz B'))
  writeFileSync(join(satzOrdner, 'cartoons-02.yaml'), zeile(-900013, 'Satz C') + zeile(-900019, 'Satz ohne Cartoon'))
  writeFileSync(join(satzOrdner, 'teil-01.yaml'), zeile(900011, 'Satz eines Anime'))

  const { schreibeCartoons } = await import('./bau/nebendateien.ts')
  const { schreibeKern } = await import('./bau/cartoon-kern.ts')
  const { lagereCartoonHandlungenAus } = await import('./bau/cartoon-handlungen.ts')
  const { gleicheKernAn } = await import('./bau/13-5-kern-gleich.ts')
  const aus = join(wurzel, 'public', 'data')
  const lies = <T = Title[]>(datei: string) => JSON.parse(readFileSync(join(aus, datei), 'utf8')) as T
  /* 900011, 900012, 900013, 900044 % 32 = 11, 12, 13, 12; die Anime-Gruppe 12 entstand vorher und bleibt, die alte Cartoon-Gruppe 9 geht. */
  for (const ordner of ['synopses', 'disc']) mkdirSync(join(aus, ordner))
  writeFileSync(join(aus, 'synopses', '12.json'), '{"12":{"de":"Anime"}}')
  writeFileSync(join(aus, 'synopses', 'c9.json'), '{"-9":{"de":"entfallen"}}')

  schreibeCartoons()
  schreibeKern([], new Set([-900012, -900044]))
  const warnungen: string[] = []
  const warnen = console.warn
  console.warn = (...teile: unknown[]) => void warnungen.push(teile.join(' '))
  lagereCartoonHandlungenAus()
  console.warn = warnen
  gleicheKernAn()

  const quelle = (id: number) => ({ name: 'themoviedb.org', url: `https://www.themoviedb.org/tv/${id}` })
  erwarte('Gruppendateien: je Sorte eigene, alte Cartoon-Datei weg', readdirSync(join(aus, 'synopses')).sort().join() === '12.json,c11.json,c12.json,c13.json', readdirSync(join(aus, 'synopses')))
  erwarte('Cartoon ohne Satz: Text und Quelle', gleich(lies('synopses/c11.json'), { [-900011]: { de: 'Text A', deSource: quelle(900011) } }), lies('synopses/c11.json'))
  erwarte('zwei Cartoons einer Gruppe, Satz am richtigen', gleich(lies('synopses/c12.json'), { [-900044]: { de: 'Text D', deSource: quelle(900044) }, [-900012]: { de: 'Text B', deSource: quelle(900012), satz: 'Satz B' } }), lies('synopses/c12.json'))
  erwarte('Cartoon ohne TMDB-Text: nur der Satz', gleich(lies('synopses/c13.json'), { [-900013]: { satz: 'Satz C' } }), lies('synopses/c13.json'))
  erwarte('Anime-Gruppe unberührt', gleich(lies('synopses/12.json'), { 12: { de: 'Anime' } }))
  const ohneText = (liste: Title[]) => liste.length > 0 && liste.every((t) => !('synopsis' in t) && !('satz' in t) && t.titleEn!.startsWith('Erfunden'))
  erwarte('cartoons.json: alle vier Titel, keine Handlung mehr', lies('cartoons.json').length === 4 && ohneText(lies('cartoons.json')), lies('cartoons.json'))
  erwarte('titles-core.json: beide Cartoons, keine Handlung mehr', lies('titles-core.json').length === 2 && ohneText(lies('titles-core.json')), lies('titles-core.json'))
  const zuSaetzen = warnungen.filter((w) => w.includes('Ein-Satz-Handlung'))
  erwarte('Warnung nur zum unbekannten Cartoon, nicht zum Satz eines Anime', zuSaetzen.length === 1 && zuSaetzen[0]!.includes('-900019'), zuSaetzen)

  /* Ohne Quelldatei bleibt cartoons.json auf dem vorigen Stand, also schon ohne Texte: Die Gruppendateien bleiben dann ebenso. */
  lagereCartoonHandlungenAus()
  erwarte('zweiter Lauf auf dem vorigen Stand: die Handlungen gehen nicht verloren', gleich(lies('synopses/c11.json'), { [-900011]: { de: 'Text A', deSource: quelle(900011) } }))

  /* Ausgabe in eigenen Kennungen (`dist/data`): Cartoons behalten Kennung und Datei, Anime wechseln beides; die Texte der Quellen bleiben im Bestand. */
  const { uebersetzeVerzeichnis } = await import('./lib/ausgabe-kennung.ts')
  writeFileSync(join(wurzel, 'data', 'kennungen.json'), JSON.stringify({ titel: [[35, 12, 0], [67, 44, 0], [100, 76, 0]] }))
  for (const datei of ['cartoons.json', 'titles-core.json']) rmSync(join(aus, datei))
  writeFileSync(join(aus, 'synopses', '12.json'), JSON.stringify({ 12: { de: 'Anime', en: 'Anime en', satz: 'Satz 12', asUrl: 'https://www.anisearch.de/anime/12', cg: ['/p.jpg', 7, 10] }, 44: { de: 'Reihe', satz: 'Satz der Reihe', satzReihe: true, deSource: quelle(44) }, 76: { en: 'Nur Englisch', satz: 'Satz 76' } }))
  writeFileSync(join(aus, 'disc', '12.json'), '{"12":[["de","b"]]}')
  uebersetzeVerzeichnis(aus, join(wurzel, 'data', 'kennungen.json'))
  erwarte('Ausgabe: Cartoon-Dateien gleich benannt, Anime 12 und 44 in Gruppe 3, 76 in Gruppe 4', readdirSync(join(aus, 'synopses')).sort().join() === '3.json,4.json,c11.json,c12.json,c13.json', readdirSync(join(aus, 'synopses')))
  erwarte('Ausgabe: Cartoons ohne TMDB-Text, Satz und Quelle bleiben', gleich(lies('synopses/c12.json'), { [-900044]: { deSource: quelle(900044) }, [-900012]: { deSource: quelle(900012), satz: 'Satz B' } }), lies('synopses/c12.json'))
  erwarte('Ausgabe: ein Satz ohne Beschreibung einer Quelle behauptet kein Englisch', gleich(lies('synopses/c13.json'), { [-900013]: { satz: 'Satz C' } }), lies('synopses/c13.json'))
  erwarte('Ausgabe: Anime ohne die Texte, Satz, aniSearch-Seite und Plakat bleiben; ein Satz zur Reihe geht nicht mit', gleich(lies('synopses/3.json'), { 35: { asUrl: 'https://www.anisearch.de/anime/12', cg: ['/p.jpg', 7, 10], satz: 'Satz 12' }, 67: { deSource: quelle(44) } }), lies('synopses/3.json'))
  erwarte('Ausgabe: nur auf Englisch beschrieben steht als Merkmal da, nicht als Text', gleich(lies('synopses/4.json'), { 100: { satz: 'Satz 76', nurEn: true } }), lies('synopses/4.json'))
  erwarte('Ausgabe: Disc-Ausgaben unverändert', gleich(lies('disc/3.json'), { 35: [['de', 'b']] }), lies('disc/3.json'))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(verletzt ? `Cartoon-Satz im Bau: ${verletzt} Zusicherung(en) verletzt.` : 'Cartoon-Satz im Bau: alle Zusicherungen halten.')
if (verletzt) process.exit(1)
