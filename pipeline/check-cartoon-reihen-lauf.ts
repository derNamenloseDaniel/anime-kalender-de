/**
 * Wache „grün, aber leer“ für `cartoon-reihen` (30.11.2026): der echte Sammler läuft als Prozess gegen einen Wegwerf-Ordner (`AK_ROOT`)
 * mit `--qid-datei` (kein Netz). Ist nichts fällig, gilt 0 Treffer als „nichts zu tun“ (`leerSeit` fällt weg); ist etwas fällig,
 * bleibt die Wache scharf (`leerSeit` bleibt oder entsteht).
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { todayIso } from '../shared/time.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (!ok) {
    fehler++
    console.error(`FEHLER: ${name}`, info)
  }
}

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const skript = join(wurzel, 'pipeline/fetch-cartoon-reihen.ts')
const heute = todayIso()
const frisch = (tage: number) => new Date(Date.parse(heute) - tage * 864e5).toISOString().slice(0, 10)
const seit = '2026-11-25T04:16:30.090Z'

/** Vorlauf: jede Abfrage endet mit HTTP 404 (Wikidata „nicht beantwortet“), Wartezeiten entfallen. */
const NETZ_AUS = 'data:text/javascript,' + encodeURIComponent(
  "globalThis.fetch = async () => new Response('{}', { status: 404 }); const echt = globalThis.setTimeout; globalThis.setTimeout = (f) => echt(f, 0)",
)

/** Läuft den Sammler; liefert Exit-Code, Ausgabe und den Eintrag `cartoon-reihen` aus der Gesundheitsdatei. */
function lauf(reihen: Record<string, unknown>, ohneNetz = false): { code: number | null; ausgabe: string; eintrag: Record<string, unknown> } {
  const w = mkdtempSync(join(tmpdir(), 'cartoon-reihen-'))
  const schreibe = (teile: string[], inhalt: unknown) => {
    mkdirSync(dirname(join(w, ...teile)), { recursive: true })
    writeFileSync(join(w, ...teile), JSON.stringify(inhalt))
  }
  try {
    schreibe(['data', 'cartoons.json'], { a: { tmdbId: 11 }, b: { tmdbId: 12 }, c: { tmdbId: 13 } })
    schreibe(['data', 'cartoon-reihen.json'], reihen)
    schreibe(['data', 'source-health.json'], { 'cartoon-reihen': { lastOk: seit, lastRun: seit, lastCount: 0, leerSeit: seit } })
    schreibe(['qid.json'], {})
    // Der Sammler zieht über `bau/grundlagen.ts` zwei Handdateien beim Laden; leer genügt.
    for (const yamlDatei of ['kino-ankuendigungen.yaml', 'anisearch-ids-hand.yaml']) writeFileSync(join(w, 'data', yamlDatei), '[]\n')
    const vorlauf = ohneNetz ? ['--import', NETZ_AUS] : []
    const r = spawnSync(process.execPath, ['--import', 'tsx', ...vorlauf, skript, '--qid-datei', join(w, 'qid.json')], {
      cwd: wurzel,
      env: { ...process.env, AK_ROOT: w },
      encoding: 'utf8',
      timeout: 60_000,
      windowsHide: true,
    })
    const gesund = JSON.parse(readFileSync(join(w, 'data', 'source-health.json'), 'utf8')) as Record<string, Record<string, unknown>>
    return { code: r.status, ausgabe: `${r.stdout}${r.stderr}`, eintrag: gesund['cartoon-reihen']! }
  } finally {
    rmSync(w, { recursive: true, force: true })
  }
}

const f = (t: number) => ({ qid: null, geholtAm: frisch(t) })
const nichtsFaellig = lauf({ 11: f(2), 12: f(5), 13: f(9) })
pruefe('nichts fällig: Exit 0', nichtsFaellig.code === 0, nichtsFaellig.ausgabe)
pruefe('nichts fällig: 0 Treffer, kein Fehler', nichtsFaellig.eintrag.lastCount === 0 && nichtsFaellig.eintrag.lastError === undefined, nichtsFaellig.eintrag)
pruefe('nichts fällig: kein „grün, aber leer“', nichtsFaellig.eintrag.leerSeit === undefined, nichtsFaellig.eintrag)

const einesFaellig = lauf({ 11: f(2), 12: f(40) })
pruefe('zwei fällig (fehlend und alt): Exit 0', einesFaellig.code === 0, einesFaellig.ausgabe)
pruefe('zwei fällig, 0 Items gelesen: Wache bleibt scharf', einesFaellig.eintrag.leerSeit === seit, einesFaellig.eintrag)

// Alle Kennungen frisch, aber ein Item ohne Aussagen (`rel` fehlt) und Wikidata antwortet nicht: offen geblieben, Wache bleibt scharf.
const itemOffen = lauf({ 11: { qid: 'Q9', geholtAm: frisch(2) }, 12: f(5), 13: f(9) }, true)
pruefe('Item offen, Wikidata stumm: Exit 0', itemOffen.code === 0, itemOffen.ausgabe)
pruefe('Item offen, Wikidata stumm: Wache bleibt scharf', itemOffen.eintrag.leerSeit === seit, itemOffen.eintrag)

if (fehler) {
  console.error(`${fehler} Zusicherung(en) zum Sammler cartoon-reihen verletzt`)
  process.exit(1)
}
console.log('Sammler cartoon-reihen: Zusicherungen erfüllt')
