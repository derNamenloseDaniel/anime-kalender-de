import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { readJson } from './util.ts'

/**
 * Der Vorstand: eine ausgelieferte Datei von `public/data/`, wie sie vor diesem Bau lag. Jede Stelle des Baus, die den vorigen Stand
 * braucht, liest ihn hier; nur dieser Ort kennt die Quelle. Fehlt die Datei, ist der Vorstand leer (`[]`).
 * Nicht für Dateien, die der Bau selbst schon geschrieben hat: Das ist der Nachstand und bleibt eine Dateilesung.
 */
export function ladeVorstand<T = unknown[]>(pfad: string): T {
  return readJson<T>(pfad, [] as unknown as T)
}

/** Der Vorstand eines Verzeichnisses (`public/data/voices/`): die `.json`-Dateien, wie sie vor diesem Bau lagen; der Text wird erst beim Aufruf gelesen. Fehlt der Ordner: keine. */
export function ladeVorstandVerzeichnis(ordner: string): { name: string; text: () => string }[] {
  if (!existsSync(ordner)) return []
  return readdirSync(ordner)
    .filter((name) => name.endsWith('.json'))
    .map((name) => ({ name, text: () => readFileSync(`${ordner}/${name}`, 'utf8') }))
}
