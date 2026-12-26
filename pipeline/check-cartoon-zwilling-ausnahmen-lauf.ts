/**
 * Was `check-cartoon-zwilling-bestand.ts` durchgehen lässt und was nicht (26.12.2026): Ein Umzugsziel darf fehlen, wenn es zurückgestellt ist
 * (Titel-Quarantäne), sonst nie; ein übernommener Weg darf „deutsch“ tragen, wenn ein Urteil es belegt, sonst nie.
 * Die Prüfung läuft als eigener Prozess gegen einen Wegwerf-Ordner; gelesen wird nur die Zeile der jeweiligen Zusicherung.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = pathToFileURL(createRequire(join(wurzel, 'package.json')).resolve('tsx')).href

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ZIEL = 900010
const titel = (id: number, streams: object[] = []) => ({ id, slug: `t${id}`, titleRomaji: `Werk ${id}`, streams })
const netflix = { platform: 'netflix', url: 'https://netflix.example/serie', herkunft: 'tmdb', dub: true }

/** Die Zeile der Zusicherung, die mit `anfang` beginnt: `✓` oder `✖` davor. */
function zeichen(anfang: string, dateien: Record<string, unknown>): string {
  const wo = mkdtempSync(join(tmpdir(), 'zwilling-ausnahmen-'))
  try {
    const alle = {
      'data/kino-ankuendigungen.yaml': [],
      'data/ankuendigungen.yaml': [],
      'data/curated/leer.yaml': [],
      'data/dub-confirmed.yaml': [],
      'data/tmdb-titles.json': {},
      'data/cartoons.json': {},
      'data/cartoon-umzug.json': [[-ZIEL, ZIEL]],
      'data/kennungen.json': { titel: [[1, ZIEL]] },
      'public/data/cartoons.json': [],
      'public/data/titles.json': [titel(ZIEL)],
      'public/data/ohne-synchro.json': [],
      ...dateien,
    }
    for (const [pfad, inhalt] of Object.entries(alle)) {
      mkdirSync(dirname(join(wo, pfad)), { recursive: true })
      writeFileSync(join(wo, pfad), JSON.stringify(inhalt))
    }
    const r = spawnSync(process.execPath, ['--import', tsx, join(wurzel, 'pipeline/check-cartoon-zwilling-bestand.ts')], {
      cwd: wo,
      env: { ...process.env, AK_ROOT: wo, TSX_TSCONFIG_PATH: join(wurzel, 'tsconfig.json') },
      encoding: 'utf8',
      timeout: 60_000,
      windowsHide: true,
    })
    const aus = `${r.stdout}${r.stderr}`
    /* Die Marke der Quarantäne trägt denselben Namen; gemeint ist die Zeile mit dem Zeichen. */
    return aus.split('\n').map((z) => z.trim()).find((z) => z.slice(2).startsWith(anfang))?.[0] ?? `Zeile fehlt: ${aus.slice(-600)}`
  } finally {
    rmSync(wo, { recursive: true, force: true })
  }
}

const UMZUG = 'Umzug: jeder umgezogene Cartoon ist weg'
const fehlt = { 'public/data/titles.json': [titel(900011)] }
const meta = (titleId: number) => ({ 'public/data/meta.json': { quarantaene: [{ titleId, releases: [] }] } })
const da = zeichen(UMZUG, {})
pruefe('Ziel wird ausgeliefert: grün', da === '✓', da)
const zurueck = zeichen(UMZUG, { ...fehlt, ...meta(ZIEL) })
pruefe('Ziel fehlt und ist zurückgestellt: grün', zurueck === '✓', zurueck)
const verloren = zeichen(UMZUG, fehlt)
pruefe('Ziel fehlt und ist nicht zurückgestellt: rot', verloren === '✖', verloren)
const anderer = zeichen(UMZUG, { ...fehlt, ...meta(900099) })
pruefe('Ziel fehlt, zurückgestellt ist ein anderer Titel: rot', anderer === '✖', anderer)

const SPRACHE = 'Umzug: ein übernommener Anbieter'
const urteil = (schluessel: string, u: string) => ({ 'public/data/titles.json': [titel(ZIEL, [netflix])], 'data/urteile.json': { [schluessel]: { urteil: u, art: 'gemessen' } } })
const belegt = zeichen(SPRACHE, urteil(`${ZIEL}|netflix|1`, 'deutsch'))
pruefe('Übernommener Weg „deutsch“ mit Urteil: grün', belegt === '✓', belegt)
const fremd = zeichen(SPRACHE, urteil(`${ZIEL}|disneyplus|1`, 'deutsch'))
pruefe('… Urteil nur für einen anderen Anbieter: rot', fremd === '✖', fremd)
const nein = zeichen(SPRACHE, urteil(`${ZIEL}|netflix|1`, 'original'))
pruefe('… Urteil lautet Originalton: rot', nein === '✖', nein)

if (verletzt) {
  console.error(`${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-cartoon-zwilling-ausnahmen-lauf: 7 Fälle grün')
