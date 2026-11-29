import { readJson } from './util.ts'

/**
 * Der Vorstand: eine ausgelieferte Datei von `public/data/`, wie sie vor diesem Bau lag. Jede Stelle des Baus, die den vorigen Stand
 * braucht, liest ihn hier; nur dieser Ort kennt die Quelle. Fehlt die Datei, ist der Vorstand leer (`[]`).
 * Nicht für Dateien, die der Bau selbst schon geschrieben hat: Das ist der Nachstand und bleibt eine Dateilesung.
 */
export function ladeVorstand<T = unknown[]>(pfad: string): T {
  return readJson<T>(pfad, [] as unknown as T)
}
