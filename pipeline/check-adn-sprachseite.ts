/**
 * Zusicherungen für den Seitenriegel des ADN-Sammlers (Anlass: Wochenlauf vom 30.11.2026, PR 5503, Serie 561 One Piece).
 *
 * ADN lieferte für einzelne Seiten (je 100 Videos) die französische Sicht — Adresse ohne `/de/`, Bild `thumbnail.fr` — und für die übrigen
 * Seiten derselben Serie die deutsche. Die Sprachkürzel blieben gemischt (vostf, vf, vostde, vde), `istFranzoesischeSicht` schlug nicht an.
 * Die Adressen unten sind wörtlich aus `data/adn-raw/561.json.gz` (Folge 1180).
 *
 * Teil 1: reine Funktionen und Archivscan. Teil 2: der echte Ablauf von `fetch-adn.ts --laufend` gegen die Attrappe
 * `tools/adn-franzoesisch-mock.mjs` — eine gemischte Antwort lässt das Archiv byte-gleich, eine rein deutsche schreibt es.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { archiveMitFranzoesischenSeiten, istFranzoesischeSeite } from './lib/adn-sprachriegel.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const DE = 'https://animationdigitalnetwork.com/de/video/561-one-piece/32731-folge-1180'
const FR = 'https://animationdigitalnetwork.com/video/561-one-piece/32731-folge-1180'
const video = (id: number, url: string | undefined, languages: string[]) => ({ id, shortNumber: String(id), url, languages })

console.log('ADN-Seitenriegel: eine französische Seite kommt nicht ins Archiv\n')

pruefe('deutsche Adresse ist keine französische Seite', !istFranzoesischeSeite([{ url: DE }]))
pruefe('Adresse ohne /de/ ist eine französische Seite', istFranzoesischeSeite([{ url: FR }]))
pruefe('ein Video ohne /de/ unter deutschen genügt (Mitte)', istFranzoesischeSeite([{ url: DE }, { url: FR }, { url: DE }]))
pruefe('Videos ohne Adresse sind keine französische Seite', !istFranzoesischeSeite([{}, { url: undefined }]))
pruefe('leere Seite ist keine französische Seite', !istFranzoesischeSeite([]))

const dir = mkdtempSync(join(tmpdir(), 'adn-seite-'))
try {
  const archiv = join(dir, 'archiv')
  mkdirSync(archiv)
  const ablegen = (id: number, videos: unknown[]) => writeFileSync(join(archiv, `${id}.json.gz`), gzipSync(JSON.stringify({ showId: id, videos })))
  ablegen(10, [video(1, DE, ['vde'])])
  ablegen(561, [video(1, DE, ['vde', 'vostde']), video(2, FR, ['vf', 'vostf'])])
  ablegen(30, [video(1, DE, ['vostde'])])
  writeFileSync(join(archiv, 'notiz.txt'), 'kein Archiv')
  const treffer = archiveMitFranzoesischenSeiten(archiv)
  pruefe('Archivscan findet genau das gemischte Archiv', treffer.join() === '561', treffer)
  pruefe('Archivscan eines fehlenden Ordners ist leer', archiveMitFranzoesischenSeiten(join(dir, 'gibtsnicht')).length === 0)
} finally {
  rmSync(dir, { recursive: true, force: true })
}

// Teil 2: der echte Ablauf.
const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/adn-franzoesisch-mock.mjs')).href

/** Lässt `fetch-adn.ts --laufend` mit einer Serie 2001 im Archiv laufen, die Attrappe antwortet mit `antwort`; liefert Archivdatei davor/danach und Ausgabe. */
function lauf(antwort: unknown[]) {
  const kulisse = mkdtempSync(join(tmpdir(), 'adn-seite-lauf-'))
  try {
    const raw = join(kulisse, 'data', 'adn-raw')
    mkdirSync(raw, { recursive: true })
    mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
    writeFileSync(join(kulisse, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
    writeFileSync(join(kulisse, 'data', 'adn-catalog.json'), JSON.stringify({ scrapedAt: '', window: { from: '', to: '' }, shows: [] }))
    // Teils vertont (ein Video ohne vde), sonst zählt `laufendeSerien` die Serie nicht als laufend.
    const alt = [video(1, DE, ['vde', 'vostde']), video(2, DE, ['vostde'])]
    const pfad = join(raw, '2001.json.gz')
    writeFileSync(pfad, gzipSync(JSON.stringify({ showId: 2001, videos: alt }), { level: 9 }))
    const vorher = readFileSync(pfad)
    const antwortDatei = join(kulisse, 'antwort.json')
    writeFileSync(antwortDatei, JSON.stringify(antwort))
    const l = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-adn.ts'), '--laufend'], {
      cwd: wurzel,
      encoding: 'utf8',
      timeout: 120_000,
      env: { ...process.env, AK_ROOT: kulisse, AK_ADN_ANTWORT: antwortDatei, AK_ADN_LISTE: '', AK_ADN_STATUS: '', AK_ADN_WIEDERHOLUNG_MS: '0' },
    })
    return { l, ausgabe: `${l.stdout}${l.stderr}`, vorher, nachher: readFileSync(pfad) }
  } finally {
    rmSync(kulisse, { recursive: true, force: true })
  }
}

const gemischt = lauf([video(1, DE, ['vde', 'vostde']), video(2, FR, ['vf', 'vostf']), video(3, DE, ['vostde'])])
pruefe('gemischte Antwort: Prozess endet grün', gemischt.l.status === 0, gemischt.l.status)
pruefe('gemischte Antwort: Archiv bleibt byte-gleich', gemischt.vorher.equals(gemischt.nachher))
pruefe('gemischte Antwort: Bilanz zählt eine verworfene Serie', gemischt.ausgabe.includes('ADN-Sprachriegel: 1 Serien'), gemischt.ausgabe.slice(-300))

const deutsch = lauf([video(1, DE, ['vde', 'vostde']), video(2, DE, ['vostde']), video(3, DE, ['vostde'])])
pruefe('deutsche Antwort: Archiv wird geschrieben', !deutsch.vorher.equals(deutsch.nachher))
pruefe('deutsche Antwort: nichts verworfen', !deutsch.ausgabe.includes('ADN-Sprachriegel: 1 Serien'), deutsch.ausgabe.slice(-300))

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nSeitenriegel: alle Zusicherungen erfüllt.')
