import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { deserialize, serialize } from 'node:v8'

/**
 * **Auszug aus dem Seitenarchiv einmal je Prüflauf statt einmal je Prozess** (22.12.2026).
 *
 * `ladeBeziehungen` und `ladeBewertungen` entpacken je Aufruf 17.590 Archivseiten (rund 3 s). In `check:logic` tun das Dutzende Prüfungen, jede in ihrem
 * eigenen Prozess (gemessen: über 110 s je Lauf). Setzt der Läufer `AK_ARCHIV_SPEICHER` (tools/check-logic-alle.mjs, Ordner im Temp des Laufs, am Ende gelöscht),
 * legt der erste Prozess den fertigen Auszug dort ab und die übrigen lesen ihn. Ohne die Variable (jeder Bau und Sammler) wird wie bisher immer gelesen.
 *
 * Der Schlüssel enthält Name, Größe und Änderungszeit jeder Archivdatei und den Quelltext der Parser: Eine andere Seite, eine Kulisse mit eigenem Archiv
 * oder ein geänderter Parser trifft nie einen fremden Auszug. Geschrieben wird über eine Zwischendatei, ein Leser sieht nichts oder alles.
 */
export function ausArchiv<T>(name: string, dir: string, parser: readonly URL[], lies: () => T): T {
  const speicher = process.env.AK_ARCHIV_SPEICHER
  if (!speicher || !existsSync(dir)) return lies()
  const ziel = join(speicher, `${name}-${schluessel(dir, parser)}.v8`)
  if (existsSync(ziel)) return deserialize(readFileSync(ziel)) as T
  const auszug = lies()
  mkdirSync(speicher, { recursive: true })
  const zwischen = `${ziel}.${process.pid}`
  writeFileSync(zwischen, serialize(auszug))
  renameSync(zwischen, ziel)
  return auszug
}

function schluessel(dir: string, parser: readonly URL[]): string {
  const hash = createHash('sha1').update(resolve(dir))
  for (const datei of parser) hash.update(readFileSync(datei))
  for (const datei of readdirSync(dir).sort()) {
    const s = statSync(join(dir, datei))
    hash.update(`${datei}:${s.size}:${s.mtimeMs};`)
  }
  return hash.digest('hex')
}
