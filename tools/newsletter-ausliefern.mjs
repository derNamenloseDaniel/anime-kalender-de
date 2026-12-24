/**
 * Urteile für `.github/workflows/newsletter-ausliefern.yml` (F193, 24.12.2026): Darf der Newsletter-Worker jetzt auf den Server, und antwortet er danach?
 *   - `veraltet <neuer.txt>`: sagt, ob `main` schon neueren Worker-Code hat (Dateiliste von `git diff --name-only`). Exit immer 0, den Schritt entscheidet der Workflow.
 *   - `migrationen`: wartet, bis die D1 keine offene Migration mehr hat; nach der Frist Exit 1.
 *   - `probe`: `/health` antwortet mit 200 und `ok: true`; Cloudflare verteilt eine neue Fassung nicht sofort, daher mehrere Versuche.
 * Eine unlesbare Liste gilt nie als leer (`parseOffen` wirft).
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { parseOffen } from './d1-migration-tor.mjs'

export const HEALTH = 'https://newsletter.animekalender.workers.dev/health'
/** 25 Versuche mit 30 s Pause: 12 Minuten. `d1-migrationen.yml` braucht gut zwei. */
const MIGRATION_VERSUCHE = 25
const MIGRATION_PAUSE_MS = 30_000
const PROBE_VERSUCHE = 6
const PROBE_PAUSE_MS = 10_000

const WRANGLER = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url))

const warteMs = (ms) => new Promise((fertig) => setTimeout(fertig, ms))

export function veraltetText(dateien) {
  const neuer = dateien.split('\n').filter(Boolean)
  return neuer.length
    ? `Nicht ausgeliefert: main hat inzwischen neueren Worker-Code (${neuer.length} Dateien), der jüngere Lauf bringt ihn.`
    : 'Dieser Stand ist der jüngste Worker-Code auf main.'
}

/** Wartet auf eine leere Liste offener Migrationen; `''` = frei, sonst der Grund. `lies()` liefert die Ausgabe von `migrations list`. */
export async function warteAufMigrationen(lies, { versuche, pauseMs, warte = warteMs, melde = console.log }) {
  let grund = ''
  for (let i = 1; i <= versuche; i++) {
    try {
      const offen = parseOffen(await lies())
      if (!offen.length) return ''
      grund = `offene Migration: ${offen.join(', ')}`
    } catch (fehler) {
      grund = `Liste der Migrationen nicht lesbar: ${fehler.message}`
    }
    melde(`Versuch ${i} von ${versuche}: ${grund}`)
    if (i < versuche) await warte(pauseMs)
  }
  return grund
}

/** Urteil über eine Antwort von `/health`: `''` oder der Befund. */
export function urteilHealth(status, text) {
  if (status !== 200) return `/health: Status ${status} statt 200`
  try {
    return JSON.parse(text)?.ok === true ? '' : '/health: „ok“ fehlt in der Antwort'
  } catch {
    return '/health: Antwort ist kein JSON'
  }
}

export async function probiere(hole, { versuche, pauseMs, warte = warteMs, melde = console.log }) {
  let befund = ''
  for (let i = 1; i <= versuche; i++) {
    try {
      const { status, text } = await hole()
      befund = urteilHealth(status, text)
    } catch (fehler) {
      befund = `/health: ${fehler.message}`
    }
    if (!befund) return ''
    melde(`Versuch ${i} von ${versuche}: ${befund}`)
    if (i < versuche) await warte(pauseMs)
  }
  return befund
}

const listeOffen = () =>
  execFileSync(process.execPath, [WRANGLER, 'd1', 'migrations', 'list', 'DB', '--remote', '--config', 'wrangler.toml'], { cwd: 'worker', encoding: 'utf8', timeout: 60_000 })
const holeHealth = async () => {
  const antwort = await fetch(HEALTH, { signal: AbortSignal.timeout(15_000) })
  return { status: antwort.status, text: await antwort.text() }
}
const urteile = (befund, gut) => {
  console.log(befund ? `::error::${befund}` : gut)
  return befund ? 1 : 0
}

const BEFEHLE = {
  veraltet: async ([datei]) => urteile('', veraltetText(readFileSync(datei, 'utf8'))),
  migrationen: async () => urteile(await warteAufMigrationen(listeOffen, { versuche: MIGRATION_VERSUCHE, pauseMs: MIGRATION_PAUSE_MS }), 'Keine offene Migration.'),
  probe: async () => urteile(await probiere(holeHealth, { versuche: PROBE_VERSUCHE, pauseMs: PROBE_PAUSE_MS }), 'Der Dienst antwortet.'),
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [befehl, ...rest] = process.argv.slice(2)
  if (!Object.hasOwn(BEFEHLE, befehl ?? '')) {
    console.error('Aufruf: node tools/newsletter-ausliefern.mjs veraltet <datei> | migrationen | probe')
    process.exit(2)
  }
  process.exit(await BEFEHLE[befehl](rest))
}
