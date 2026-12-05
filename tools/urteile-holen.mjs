/**
 * Abruf der Prüfer-Urteile des CI-Prüfers (nur gh, REST; keine Pakete, damit Workflows ohne `npm ci` es laden können).
 * Ausgelagert aus tools/tageskennzahlen.mjs (Ausgabe gleich); Zählweise der Urteile: tools/tageskennzahlen-pruefung.mjs.
 */
import { spawnSync } from 'node:child_process'

export const REPO = 'derNamenloseDaniel/anime-kalender-de'

export function ausfuehren(befehl, args, optionen = {}) {
  const r = spawnSync(befehl, args, { encoding: 'utf8', maxBuffer: 1 << 30, ...optionen })
  if (r.status !== 0) throw new Error(`${befehl} ${args.slice(0, 3).join(' ')} fehlgeschlagen: ${r.stderr.slice(0, 300)}`)
  return r.stdout
}

/** Netzabbrüche (connection reset über den Proxy) kommen vor: bis zu vier Versuche mit wachsender Pause. */
export function mitWiederholung(f) {
  for (let versuch = 1; ; versuch++) {
    try {
      return f()
    } catch (fehler) {
      if (versuch === 4) throw fehler
      spawnSync('sleep', [String(versuch * 3)])
    }
  }
}

/**
 * Prüfer-Urteile des CI-Prüfers seit `von` (Kommentare des Bots, Zählweise in tageskennzahlen-pruefung.mjs).
 * Eigene Seitenzählung: das jq filtert, die Seite endet erst, wenn die ungefilterte Liste unter 100 Kommentaren bleibt.
 * Keine Rückwärts-Schrägstriche im jq (der Befehls-Hook halbiert sie): Zeichenklassen statt Escapes.
 * Grenze: GitHub bricht die Kommentarliste nach rund 330 Seiten mit HTTP 422 ab (15.11.2026: 105 Seiten seit 2026-09-17, ~230 Kommentare am Tag);
 * bei der Vorgabe `--von` ist sie rund Februar 2027 erreicht, dann Kommentare je PR laden. Beginn: siehe `URTEILE_VORLAUF_TAGE`.
 */
export function holeUrteile(von, abruf = ausfuehren) {
  const treffer = '.[]|select(.user.login=="github-actions[bot]" and (.body|startswith("**Prüfer-Review**")))'
  const felder = '{pr:(.issue_url|split("/")|last|tonumber),zeit:.created_at,kopf:(.body|capture("^[*][*]Prüfer-Review[*][*] für (?<k>[0-9a-f]+)").k),urteil:(.body|capture("Urteil: [*][*](?<u>[^*]+)[*][*]").u)}'
  const jq = `{n:length,e:[${treffer}|${felder}]}|tojson`
  const zeilen = []
  for (let seite = 1; ; seite++) {
    const pfad = `repos/${REPO}/issues/comments?since=${von}T00:00:00Z&per_page=100&page=${seite}`
    const antwort = JSON.parse(mitWiederholung(() => abruf('gh', ['api', pfad, '--jq', jq], { timeout: 60_000 })))
    zeilen.push(...antwort.e)
    if (antwort.n < 100) return zeilen
  }
}
