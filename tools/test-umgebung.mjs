/**
 * Umgebung für Kindprozesse in Tests, die kein echtes `gh` erreichen dürfen.
 * Anlass: Ein Start eines Werkzeugs, das `gh` ruft, kostete mit echtem `gh` im PATH (Netz, Proxy) ~39 s, ohne 0,5 s
 * (tools/laeufe-abruf.test.mjs, 13.12.2026); außerdem hängt ein Test mit echtem `gh` am Netz (Flake-Quelle).
 *
 * `ohneGh(extra, { pfad })` gibt die Umgebung des laufenden Prozesses zurück, deren PATH keinen Ordner mehr enthält, in dem
 * ein `gh`, `gh.exe` oder `gh.cmd` liegt (Dateiname exakt). Zusatzvariablen aus `extra` kommen danach und gewinnen. Der
 * Ordner der laufenden Node-Datei bleibt immer im PATH (zuerst), damit `process.execPath`-Kinder und `node` laufen.
 * Hinweis: liegt `gh` im selben Ordner wie ein anderes gebrauchtes Werkzeug (z. B. /usr/local/bin), verschwindet auch dieses.
 * Reine Funktion: `pfad` (Standard `process.env.PATH`, unter Windows `Path`) und `umgebung` sind überschreibbar.
 */
import { existsSync } from 'node:fs'
import { delimiter, dirname, join } from 'node:path'

const GH_NAMEN = ['gh', 'gh.exe', 'gh.cmd']

/** Ist in `ordner` ein `gh` zu finden? */
export const hatGh = (ordner) => GH_NAMEN.some((n) => existsSync(join(ordner, n)))

/** Schlüssel der PATH-Variable in `umgebung` (Windows schreibt `Path`). */
const pfadSchluessel = (umgebung) => Object.keys(umgebung).find((s) => s.toUpperCase() === 'PATH') ?? 'PATH'

export function ohneGh(extra = {}, { pfad, umgebung = process.env, node = process.execPath } = {}) {
  const schluessel = pfadSchluessel(umgebung)
  const roh = pfad ?? umgebung[schluessel] ?? ''
  const nodeOrdner = dirname(node)
  const rest = roh.split(delimiter).filter((o) => o !== '' && o !== nodeOrdner && !hatGh(o))
  return { ...umgebung, [schluessel]: [nodeOrdner, ...rest].join(delimiter), ...extra }
}
