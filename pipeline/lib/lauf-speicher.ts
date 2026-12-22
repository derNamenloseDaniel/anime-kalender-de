import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { deserialize, serialize } from 'node:v8'
import yaml from 'js-yaml'

/**
 * **Teure Auszüge einmal je Prüflauf statt einmal je Prozess** (22.12.2026).
 *
 * In `check:logic` läuft jede Prüfung in ihrem eigenen Prozess. Dutzende davon entpacken dieselben 17.590 Archivseiten von aniSearch (rund 3 s, gemessen über
 * 110 s je Lauf) oder lesen dieselbe große YAML-Datei. Setzt der Läufer `AK_LAUF_SPEICHER` (tools/lauf-tempo.mjs, Ordner im Temp des Laufs, am Ende gelöscht),
 * legt der erste Prozess das Ergebnis dort ab und die übrigen lesen es; wer gleichzeitig startet, wartet auf ihn. Jeder Prozess bekommt eine eigene Kopie.
 * Ohne die Variable (jeder Bau und Sammler) wird wie bisher immer gelesen.
 *
 * Der Schlüssel muss alles enthalten, wovon das Ergebnis abhängt. Geschrieben wird über eine Zwischendatei, ein Leser sieht nichts oder alles.
 */
function einmalJeLauf<T>(name: string, schluessel: () => string, lies: () => T): T {
  const speicher = process.env.AK_LAUF_SPEICHER
  if (!speicher) return lies()
  mkdirSync(speicher, { recursive: true })
  const ziel = join(speicher, `${name}-${schluessel()}.v8`)
  const sperre = `${ziel}.arbeit`
  const eigene = !existsSync(ziel) && belege(sperre)
  if (!eigene && !existsSync(ziel)) warteAuf(ziel, sperre)
  if (existsSync(ziel)) return deserialize(readFileSync(ziel)) as T
  try {
    const auszug = lies()
    const zwischen = `${ziel}.${process.pid}`
    writeFileSync(zwischen, serialize(auszug))
    renameSync(zwischen, ziel)
    return auszug
  } finally {
    if (eigene) rmSync(sperre, { force: true })
  }
}

/**
 * Auszug aus einem Archivordner. Schlüssel: Name, Größe und Änderungszeit jeder Datei und der Quelltext der Parser; eine andere Seite, eine Kulisse mit
 * eigenem Archiv oder ein geänderter Parser trifft nie einen fremden Auszug.
 */
export function ausArchiv<T>(name: string, dir: string, parser: readonly URL[], lies: () => T): T {
  if (!existsSync(dir)) return lies()
  return einmalJeLauf(name, () => archivSchluessel(dir, parser), lies)
}

/** Ab dieser Länge lohnt der Umweg über den Speicher. */
const YAML_AB = 100_000

/** `yaml.load`, bei großen Texten einmal je Lauf; der Schlüssel ist der Text selbst. */
export function ladeYaml(text: string): unknown {
  if (text.length < YAML_AB) return yaml.load(text)
  return einmalJeLauf('yaml', () => createHash('sha1').update(text).digest('hex'), () => yaml.load(text))
}

function archivSchluessel(dir: string, parser: readonly URL[]): string {
  const hash = createHash('sha1').update(resolve(dir))
  for (const datei of parser) hash.update(readFileSync(datei))
  for (const datei of readdirSync(dir).sort()) {
    const s = statSync(join(dir, datei))
    hash.update(`${datei}:${s.size}:${s.mtimeMs};`)
  }
  return hash.digest('hex')
}

/** `true`, wenn dieser Prozess das Ergebnis bauen soll; die Datei trägt seine Kennung. */
function belege(sperre: string): boolean {
  try {
    writeFileSync(sperre, String(process.pid), { flag: 'wx' })
    return true
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e
    return false
  }
}

/** So lange wartet ein Prozess höchstens auf einen anderen, danach liest er selbst. */
const WARTEN_MS = 60_000
const TAKT_MS = 25

/** Wartet, bis das Ergebnis da ist oder der andere Prozess aufgegeben hat (Sperre weg, Prozess tot, Frist um). Nicht über `Date`: Prüfungen stellen die Uhr. */
function warteAuf(ziel: string, sperre: string): void {
  const ruhe = new Int32Array(new SharedArrayBuffer(4))
  for (let gewartet = 0; gewartet < WARTEN_MS; gewartet += TAKT_MS) {
    if (existsSync(ziel) || !lebt(sperre)) return
    Atomics.wait(ruhe, 0, 0, TAKT_MS)
  }
}

function lebt(sperre: string): boolean {
  if (!existsSync(sperre)) return false
  try {
    const pid = Number(readFileSync(sperre, 'utf8'))
    // Eben angelegt und noch leer: zählt als lebend.
    if (pid) process.kill(pid, 0)
    return true
  } catch (e) {
    // Sperre eben entfernt (ENOENT) oder Prozess tot (ESRCH): der Aufrufer liest selbst.
    if (['ENOENT', 'ESRCH'].includes((e as NodeJS.ErrnoException).code ?? '')) return false
    throw e
  }
}
