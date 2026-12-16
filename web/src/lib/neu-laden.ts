import { merkeLesestelle, ortJetzt } from './lesestelle.ts'
import { speicherHandle, speicherLesen, speicherLoeschen, speicherSchreiben } from './speicher.ts'

/** Service-Worker aktualisieren und die Zwischenspeicher der Seite verwerfen, damit das Neuladen die neue Fassung holt. */
export async function cacheLeeren(): Promise<void> {
  try {
    await (await navigator.serviceWorker?.getRegistration())?.update()
    for (const name of await caches.keys()) if (/^(shell|data)-/.test(name)) await caches.delete(name)
  } catch {
    /* Die Seite lädt auch ohne aufgeräumten Cache neu. */
  }
}

/** Merkstelle (Sitzungsspeicher): Was nach dem Neuladen von selbst weiterlaufen soll, z. B. die Patch Notes öffnen. */
const DANACH = 'ak-nach-neuladen'
export type Danach = 'patchnotes'

/**
 * **Neu geladen wird nur auf Klick** (Daniel, 15.12.2026): Cache leeren, Lesestelle merken, `location.reload()`.
 * Nichts in der App ruft das von selbst auf; Aufrufer sind der Hinweis „Neue Version verfügbar" (`NeueVersionHinweis.tsx`) und der Patch-Notes-Knopf
 * (`PatchnotesKnopf.tsx`, mit `danach = 'patchnotes'`: Daniel 16.12.2026, alte Fassungen werden nicht aufbewahrt, der Knopf lädt neu und öffnet danach).
 */
export async function neuLadenAufWunsch(danach?: Danach, jetzt: number = Date.now()): Promise<void> {
  await cacheLeeren()
  merkeLesestelle(document, speicherHandle('sitzung'), ortJetzt(), jetzt)
  if (danach) speicherSchreiben(DANACH, danach, 'sitzung')
  location.reload()
}

/** Liest die Merkstelle einmal und löscht sie (wer sie liest, führt die Aktion aus; ein zweites Neuladen wiederholt sie nicht). */
export function nachNeuladen(wofuer: Danach): boolean {
  if (speicherLesen(DANACH, 'sitzung') !== wofuer) return false
  speicherLoeschen(DANACH, 'sitzung')
  return true
}
