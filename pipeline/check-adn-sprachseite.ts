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
import { archiveMitFranzoesischenSeiten, istFranzoesischeSeite, ratscheAdnSprachseite } from './lib/adn-sprachriegel.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const DE = 'https://animationdigitalnetwork.com/de/video/561-one-piece/32731-folge-1180'
const FR = 'https://animationdigitalnetwork.com/video/561-one-piece/32731-folge-1180'
const video = (id: number, url: string | undefined, languages: string[]) => ({
  id,
  shortNumber: String(id),
  number: `Folge ${id}`,
  title: `Folge ${id}`,
  releaseDate: `2026-02-0${id}T10:00:00Z`,
  url,
  languages,
})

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

const unbekannt = ratscheAdnSprachseite(['9999'], ['561'])
pruefe('Ratsche: unbekanntes Archiv mit Treffer ist neu, nicht leer', unbekannt.neu.join() === '9999' && unbekannt.erledigt.join() === '561', unbekannt)
const sauber = ratscheAdnSprachseite([], ['561', '1208'])
pruefe('Ratsche: bekannt und sauber ist erledigt, nicht neu', sauber.neu.length === 0 && sauber.erledigt.join() === '561,1208', sauber)
const wieBekannt = ratscheAdnSprachseite(['561'], ['561'])
pruefe('Ratsche: bekannt mit Treffer ist weder neu noch erledigt', wieBekannt.neu.length === 0 && wieBekannt.erledigt.length === 0, wieBekannt)

// Teil 2: der echte Ablauf.
const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/adn-franzoesisch-mock.mjs')).href

/** Lässt `fetch-adn.ts --laufend` mit einer Serie 2001 im Archiv laufen, die Attrappe antwortet mit `antwort`; liefert Archivdatei davor/danach und Ausgabe. */
function lauf(antwort: unknown[], extra: { nach?: unknown[]; modus?: string; katalog?: unknown[] } = {}) {
  const kulisse = mkdtempSync(join(tmpdir(), 'adn-seite-lauf-'))
  try {
    const raw = join(kulisse, 'data', 'adn-raw')
    mkdirSync(raw, { recursive: true })
    mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
    writeFileSync(join(kulisse, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
    const katalogPfad = join(kulisse, 'data', 'adn-catalog.json')
    writeFileSync(katalogPfad, JSON.stringify({ scrapedAt: '', window: { from: '', to: '' }, shows: extra.katalog ?? [] }))
    const katalogVorher = readFileSync(katalogPfad)
    // Teils vertont (ein Video ohne vde), sonst zählt `laufendeSerien` die Serie nicht als laufend.
    const alt = [video(1, DE, ['vde', 'vostde']), video(2, DE, ['vostde'])]
    const pfad = join(raw, '2001.json.gz')
    writeFileSync(pfad, gzipSync(JSON.stringify({ showId: 2001, videos: alt }), { level: 9 }))
    const vorher = readFileSync(pfad)
    const antwortDatei = join(kulisse, 'antwort.json')
    writeFileSync(antwortDatei, JSON.stringify(antwort))
    const nachDatei = join(kulisse, 'nach.json')
    if (extra.nach) writeFileSync(nachDatei, JSON.stringify(extra.nach))
    const l = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-adn.ts'), extra.modus ?? '--laufend'], {
      cwd: wurzel,
      encoding: 'utf8',
      timeout: 120_000,
      env: { ...process.env, AK_ROOT: kulisse, AK_ADN_ANTWORT: antwortDatei, AK_ADN_LISTE: '', AK_ADN_STATUS: '', AK_ADN_WIEDERHOLUNG_MS: '0', ...(extra.nach ? { AK_ADN_ANTWORT_NACH: nachDatei } : {}) },
    })
    return { l, ausgabe: `${l.stdout}${l.stderr}`, vorher, nachher: readFileSync(pfad), katalogVorher, katalogNachher: readFileSync(katalogPfad) }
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
pruefe('deutsche Antwort: Bilanz zählt keine verworfene Serie', deutsch.ausgabe.includes('ADN-Sprachriegel: 0 Serien'), deutsch.ausgabe.slice(-300))
pruefe('deutsche Antwort: Prozess endet grün', deutsch.l.status === 0, deutsch.l.status)
pruefe('gemischte Antwort: Bilanz nennt die Kennung', gemischt.ausgabe.includes('verworfen (Grenze 5, 1 gefragt): 2001'), gemischt.ausgabe.slice(-300))

// Erst gemischt, bei der Wiederholung der Seite deutsch (Auflage 1a): Archiv wird geschrieben, die Seite wird einmal neu gefragt.
const gefangen = lauf([video(1, DE, ['vde', 'vostde']), video(2, FR, ['vf', 'vostf'])], {
  nach: [video(1, DE, ['vde', 'vostde']), video(2, DE, ['vostde']), video(3, DE, ['vostde'])],
})
pruefe('Wiederholung deutsch: Archiv wird geschrieben', !gefangen.vorher.equals(gefangen.nachher))
pruefe('Wiederholung deutsch: nichts verworfen, Exit 0', gefangen.l.status === 0 && gefangen.ausgabe.includes('ADN-Sprachriegel: 0 Serien'), gefangen.ausgabe.slice(-300))
pruefe('Wiederholung deutsch: Seite genau einmal neu gefragt', gefangen.ausgabe.split('Versuch 1 von 3').length === 2 && !gefangen.ausgabe.includes('Versuch 2 von 3'), gefangen.ausgabe.slice(-500))

// --refresh mit gemischter Antwort (Auflage 1b): der Katalogeintrag bleibt unverändert, `schreibeArchiv` fängt das nicht.
const EINTRAG = {
  showId: 2001,
  title: 'Serie 2001',
  url: 'https://animationdigitalnetwork.com/de/video/2001',
  episodes: [{ date: '2026-01-01', time: '12:00', number: '1', title: 'Folge 1', id: 1 }],
  batch: false,
  fromCatalog: true,
}
const aufgefrischt = lauf([video(1, DE, ['vde', 'vostde']), video(2, FR, ['vf', 'vostf']), video(3, DE, ['vostde'])], { modus: '--refresh', katalog: [EINTRAG] })
const eintraege = (b: Buffer) => JSON.stringify((JSON.parse(b.toString()) as { shows: unknown[] }).shows)
pruefe('--refresh gemischt: Katalogeintrag bleibt unverändert', eintraege(aufgefrischt.katalogVorher) === eintraege(aufgefrischt.katalogNachher), eintraege(aufgefrischt.katalogNachher))
pruefe('--refresh gemischt: Serie als verworfen gezählt', aufgefrischt.ausgabe.includes('ADN-Sprachriegel: 1 Serien'), aufgefrischt.ausgabe.slice(-300))

// Der Bestandswächter als eigener Prozess gegen einen Fixture-Ordner: ein französisches Archiv außerhalb von BEKANNT (9999) ergibt Exit 1, ein sauberes Archiv Exit 0.
function waechter(archive: Record<string, unknown[]>) {
  const kulisse = mkdtempSync(join(tmpdir(), 'adn-seite-bestand-'))
  try {
    const raw = join(kulisse, 'data', 'adn-raw')
    mkdirSync(raw, { recursive: true })
    for (const [id, videos] of Object.entries(archive)) writeFileSync(join(raw, `${id}.json.gz`), gzipSync(JSON.stringify({ showId: Number(id), videos })))
    const l = spawnSync(process.execPath, [tsx, join(wurzel, 'pipeline/check-adn-sprachseite-bestand.ts')], { cwd: wurzel, encoding: 'utf8', timeout: 60_000, env: { ...process.env, AK_ROOT: kulisse } })
    return { status: l.status, ausgabe: `${l.stdout}${l.stderr}` }
  } finally {
    rmSync(kulisse, { recursive: true, force: true })
  }
}
const rot = waechter({ 10: [video(1, DE, ['vde'])], 9999: [video(1, DE, ['vde']), video(2, FR, ['vf'])] })
pruefe('Wächter: unbekanntes französisches Archiv ergibt Exit 1 und nennt es', rot.status === 1 && rot.ausgabe.includes('data/adn-raw/9999.json.gz'), rot)
const gruen = waechter({ 10: [video(1, DE, ['vde'])], 561: [video(1, DE, ['vde']), video(2, FR, ['vf'])] })
pruefe('Wächter: bekanntes französisches Archiv (561) bleibt Exit 0', gruen.status === 0, gruen)

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nSeitenriegel: alle Zusicherungen erfüllt.')
