/**
 * Zusicherungen zu `bau/11-2-1-fsk-tmdb-geteilt.ts`: Titel, die sich einen TMDB-Film teilen (der Bau wirft dessen Angaben weg, `tmdbMehrdeutig`),
 * bekommen die FSK des Films, wenn **alle** Einträge des Films denselben Wert tragen — gekennzeichnet `fskQuelle: 'tmdb-geteilt'`.
 * Prozesstest: der echte Abschluss der Wege (`schliesseWegeAb`) läuft in einem Kindprozess gegen eine Kulisse (`AK_ROOT` = Wegwerf-Ordner
 * mit eigener `data/tmdb-titles.json`); gelesen wird nie der echte Bestand. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Fsk } from '../shared/types.ts'
import { fskAusGeteiltemFilm } from './bau/11-2-1-fsk-tmdb-geteilt.ts'
import { fskQuelleFehler } from './bau/11-2-1-fsk-justwatch.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}

type Eintrag = { tmdbId: number; kind: 'tv' | 'movie'; fsk?: Fsk }

/** Die Einträge eines TMDB-Films: Titelkennung → Wert, in der Reihenfolge der Kennungen (`kind` movie, sonst tv). */
function teile(tmdbId: number, kind: 'tv' | 'movie', ...je: [string, Fsk | undefined][]): Record<string, Eintrag> {
  return Object.fromEntries(je.map(([id, fsk]) => [id, { tmdbId, kind, fsk }]))
}

/* Drei Kandidaten je Film, der richtige in der Mitte; Kennungen ab 900000 (K41). */
const tmdb: Record<string, Eintrag> = {
  ...teile(700001, 'movie', ['900101', 12], ['900102', 12]), // A: zwei Teile, gleicher Wert
  ...teile(700002, 'movie', ['900103', 12], ['900104', 16]), // B: Widerspruch
  ...teile(700003, 'movie', ['900105', 12], ['900106', 12]), // C: einer mit eigener Freigabe 6
  ...teile(700004, 'movie', ['900107', 16], ['900108', 16], ['900109', 16]), // D: drei Teile
  ...teile(700005, 'movie', ['900110', 12], ['900111', undefined]), // E: einer ohne Wert
  ...teile(700006, 'movie', ['900112', 16], ['900113', 16]), // F: einer mit Freigabe am Termin
  ...teile(700007, 'tv', ['900114', 12], ['900115', 12]), // G: Serie
  ...teile(700008, 'movie', ['900116', 14 as Fsk], ['900117', 14 as Fsk]), // H: Wert außerhalb 0/6/12/16/18
  ...teile(700009, 'movie', ['900118', 12]), // I: Einzelfilm, nicht geteilt
  ...teile(700001, 'tv', ['900119', 12]), // Serie mit der Nummer von A, selbst in der Menge: bekommt nichts (Art zählt)
  ...teile(700001, 'tv', ['900120', 16]), // Serie mit der Nummer von A, nicht in der Menge: darf A nicht stören (eigener Nummernraum bei TMDB)
}
const mehrdeutig = new Set(Object.keys(tmdb).filter((id) => !['900118', '900120'].includes(id)))

pruefe('A: beide Teile mit gleichem Wert → 12', fskAusGeteiltemFilm(900101, tmdb, mehrdeutig) === 12 && fskAusGeteiltemFilm(900102, tmdb, mehrdeutig) === 12)
pruefe('B: verschiedene Werte → nichts, für beide', fskAusGeteiltemFilm(900103, tmdb, mehrdeutig) === undefined && fskAusGeteiltemFilm(900104, tmdb, mehrdeutig) === undefined)
pruefe('D: drei Teile, alle 16 → 16', fskAusGeteiltemFilm(900108, tmdb, mehrdeutig) === 16)
pruefe('E: ein Teil ohne Wert → nichts, auch für den mit Wert', fskAusGeteiltemFilm(900110, tmdb, mehrdeutig) === undefined && fskAusGeteiltemFilm(900111, tmdb, mehrdeutig) === undefined)
pruefe('G: eine geteilte Serie zählt nicht', fskAusGeteiltemFilm(900114, tmdb, mehrdeutig) === undefined)
pruefe('H: ungültige Stufe → nichts', fskAusGeteiltemFilm(900116, tmdb, mehrdeutig) === undefined)
pruefe('I: nicht geteilt (nicht in der Menge) → nichts', fskAusGeteiltemFilm(900118, tmdb, mehrdeutig) === undefined)
pruefe('Menge ist maßgeblich: Titel des Films, aber nicht in der Menge → nichts', fskAusGeteiltemFilm(900101, tmdb, new Set()) === undefined)
pruefe('Film mit nur einem Eintrag, obwohl in der Menge → nichts', fskAusGeteiltemFilm(900118, tmdb, new Set(['900118'])) === undefined)

const t = (id: number, fsk?: Fsk, fskQuelle?: 'tmdb-geteilt') => ({ id, fsk, fskQuelle }) as never
pruefe('Zusicherung: tmdb-geteilt gleich TMDB-Wert besteht', fskQuelleFehler([t(1, 12, 'tmdb-geteilt')], () => 12).length === 0)
pruefe('Zusicherung: tmdb-geteilt abweichend von TMDB wird gemeldet', fskQuelleFehler([t(1, 12, 'tmdb-geteilt')], () => 16).length === 1)
pruefe('Zusicherung: tmdb-geteilt ohne TMDB-Wert wird gemeldet', fskQuelleFehler([t(1, 12, 'tmdb-geteilt')], () => undefined).length === 1)

/* Prozess: der echte Abschluss der Wege gegen eine Kulisse. */
const abschluss = pathToFileURL(fileURLToPath(new URL('./bau/11-wege-abschluss.ts', import.meta.url))).href
const kind = `
const { schliesseWegeAb } = await import(${JSON.stringify(abschluss)})
const e = JSON.parse(process.env.KULISSE_EINGABE)
const titles = new Map(e.titel.map((x) => [x.id, { ...x, format: 'MOVIE', streams: [], franchiseId: x.id }]))
schliesseWegeAb({ titles, anisearch: {}, releases: e.releases, zugangJeAdresse: new Map(), tmdbMehrdeutig: new Set(e.mehrdeutig), toteAdressen: new Set(), linkBefunde: {}, verweiseEntfernt: [], crAdresseZu: () => undefined, beantworteteSuchen: new Set(), suchOffen: [], alleChecks: [], lautPruefungTot: () => false, checksJePlattform: new Map(), belegFuer: () => undefined })
console.log('ERGEBNIS ' + JSON.stringify([...titles.values()].map((x) => [x.id, x.fsk ?? null, x.fskQuelle ?? null])))
`
const wurzel = mkdtempSync(join(tmpdir(), 'fsk-tmdb-geteilt-'))
let ausgabe = { status: -1, stdout: '', stderr: '' }
try {
  mkdirSync(join(wurzel, 'data/curated'), { recursive: true }) // der Abschluss liest dieses Verzeichnis (leer genügt)
  writeFileSync(join(wurzel, 'data/tmdb-titles.json'), JSON.stringify(tmdb))
  for (const leer of ['kino-ankuendigungen.yaml', 'shop-wege-falsches-ziel.yaml']) writeFileSync(join(wurzel, 'data', leer), '[]\n') // der Abschluss liest sie (leer genügt)
  const eingabe = {
    titel: Object.keys(tmdb).map((id) => ({ id: Number(id), ...(id === '900105' ? { fsk: 6 } : {}) })),
    releases: [{ titleId: 900113, fsk: 18 }],
    mehrdeutig: [...mehrdeutig],
  }
  const lauf = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', kind, 'kulisse'], {
    env: { ...process.env, AK_ROOT: wurzel, KULISSE_EINGABE: JSON.stringify(eingabe), SUCHADRESSEN_ORDNER: join(wurzel, 'suchadressen') },
    encoding: 'utf8',
    timeout: 120_000,
  })
  ausgabe = { status: lauf.status ?? -1, stdout: lauf.stdout, stderr: lauf.stderr }
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
const zeile = /ERGEBNIS (.*)/.exec(ausgabe.stdout)?.[1]
pruefe('Abschluss läuft durch (Exit 0, Ergebniszeile)', ausgabe.status === 0 && zeile !== undefined, { status: ausgabe.status, stderr: ausgabe.stderr.slice(-600) })
const je = new Map((JSON.parse(zeile ?? '[]') as [number, number | null, string | null][]).map(([id, fsk, quelle]) => [id, { fsk, quelle }]))
const wert = (id: number) => je.get(id)
pruefe('A im Abschluss: beide 12, gekennzeichnet', wert(900101)?.fsk === 12 && wert(900101)?.quelle === 'tmdb-geteilt' && wert(900102)?.fsk === 12 && wert(900102)?.quelle === 'tmdb-geteilt', [wert(900101), wert(900102)])
pruefe('B im Abschluss: Widerspruch → beide offen', wert(900103)?.fsk === null && wert(900104)?.fsk === null && wert(900103)?.quelle === null, [wert(900103), wert(900104)])
pruefe('C im Abschluss: eigene Freigabe 6 bleibt ungekennzeichnet stehen', wert(900105)?.fsk === 6 && wert(900105)?.quelle === null, wert(900105))
pruefe('C im Abschluss: der andere Teil bekommt 12, gekennzeichnet', wert(900106)?.fsk === 12 && wert(900106)?.quelle === 'tmdb-geteilt', wert(900106))
pruefe('D im Abschluss: alle drei 16', [900107, 900108, 900109].every((id) => wert(id)?.fsk === 16 && wert(id)?.quelle === 'tmdb-geteilt'), [900107, 900108, 900109].map(wert))
pruefe('E im Abschluss: ein Teil ohne Wert → beide offen', wert(900110)?.fsk === null && wert(900111)?.fsk === null, [wert(900110), wert(900111)])
pruefe('F im Abschluss: Freigabe am Termin → bleibt offen, der Geschwister-Teil bekommt 16', wert(900113)?.fsk === null && wert(900112)?.fsk === 16 && wert(900112)?.quelle === 'tmdb-geteilt', [wert(900112), wert(900113)])
pruefe('G im Abschluss: geteilte Serie → offen', wert(900114)?.fsk === null && wert(900115)?.fsk === null, [wert(900114), wert(900115)])
pruefe('H im Abschluss: Stufe 14 → offen', wert(900116)?.fsk === null && wert(900117)?.fsk === null, [wert(900116), wert(900117)])
pruefe('Serie mit Nummer eines geteilten Films bekommt nichts', wert(900119)?.fsk === null && wert(900120)?.fsk === null, [wert(900119), wert(900120)])
pruefe('I im Abschluss: Einzelfilm außerhalb der Menge → offen', wert(900118)?.fsk === null, wert(900118))
if (verletzt) process.exit(1)
