/**
 * Umgebung für Kindprozesse in Tests, die kein echtes `gh` erreichen dürfen.
 * Anlass: Ein Start eines Werkzeugs, das `gh` ruft, kostete mit echtem `gh` im PATH (Netz, Proxy) ~39 s, ohne 0,5 s
 * (tools/laeufe-abruf.test.mjs, 13.12.2026); außerdem hängt ein Test mit echtem `gh` am Netz (Flake-Quelle).
 *
 * `ohneGh(extra, { pfad })` gibt die Umgebung des laufenden Prozesses zurück, deren PATH keinen Ordner mehr enthält, in dem
 * ein `gh`, `gh.exe` oder `gh.cmd` liegt (Dateiname exakt). Zusatzvariablen aus `extra` kommen danach und gewinnen. Der
 * Der Ordner der laufenden Node-Datei steht zuerst im PATH (damit auch `node` nach Namen läuft), AUSSER er enthält selbst ein
 * `gh` (z. B. /usr/bin, /usr/local/bin): dann fehlt er im PATH, sonst bliebe `gh` erreichbar. Kinder starten `node` in dem
 * Fall nur als absoluten Pfad (`process.execPath`); nach Namen gerufenes `node` und andere Werkzeuge dieses Ordners fehlen.
 * Gewählt gegen einen Rückgabewert `{ env, ghErreichbar }`: Die Signatur bleibt eine Umgebung, die man nicht falsch benutzen
 * kann; `gh` ist in keinem Fall erreichbar.
 * Reine Funktion: `pfad` (Standard `process.env.PATH`, unter Windows `Path`) und `umgebung` sind überschreibbar.
 */
import { existsSync } from 'node:fs'
import { delimiter, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const GH_NAMEN = ['gh', 'gh.exe', 'gh.cmd']

/**
 * Leere Liste bekannter Warnungen für Kindprozesse der Wache (`BEKANNTE_WARNUNGEN_DATEI`): ein Test hängt nie an den echten
 * Einträgen in `tools/bekannte-warnungen.json`, die mit echter Uhr ablaufen (N-438, 17.12.2026; Wächter
 * `tools/bekannte-warnungen-zeitbombe.test.mjs`).
 */
export const LEERE_BEKANNTE_WARNUNGEN = fileURLToPath(new URL('./testdaten/bekannte-warnungen-leer.json', import.meta.url))

/** Ist in `ordner` ein `gh` zu finden? */
export const hatGh = (ordner) => GH_NAMEN.some((n) => existsSync(join(ordner, n)))

/** Schlüssel der PATH-Variable in `umgebung` (Windows schreibt `Path`). */
const pfadSchluessel = (umgebung) => Object.keys(umgebung).find((s) => s.toUpperCase() === 'PATH') ?? 'PATH'

export function ohneGh(extra = {}, { pfad, umgebung = process.env, node = process.execPath } = {}) {
  const schluessel = pfadSchluessel(umgebung)
  const roh = pfad ?? umgebung[schluessel] ?? ''
  const nodeOrdner = dirname(node)
  const rest = roh.split(delimiter).filter((o) => o !== '' && o !== nodeOrdner && !hatGh(o))
  const glieder = hatGh(nodeOrdner) ? rest : [nodeOrdner, ...rest]
  return { ...umgebung, [schluessel]: glieder.join(delimiter), ...extra }
}
