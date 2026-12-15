import { merkeLesestelle, ortJetzt } from './lesestelle.ts'
import { speicherHandle } from './speicher.ts'

/** Service-Worker aktualisieren und die Zwischenspeicher der Seite verwerfen, damit das Neuladen die neue Fassung holt. */
export async function cacheLeeren(): Promise<void> {
  try {
    await (await navigator.serviceWorker?.getRegistration())?.update()
    for (const name of await caches.keys()) if (/^(shell|data)-/.test(name)) await caches.delete(name)
  } catch {
    /* Die Seite lädt auch ohne aufgeräumten Cache neu. */
  }
}

/**
 * **Neu geladen wird nur auf Klick** (Daniel, 15.12.2026): Cache leeren, Lesestelle merken, `location.reload()`.
 * Nichts in der App ruft das von selbst auf; der Hinweis „Neue Version verfügbar" (`NeueVersionHinweis.tsx`) ist der einzige Aufrufer.
 */
export async function neuLadenAufWunsch(): Promise<void> {
  await cacheLeeren()
  merkeLesestelle(document, speicherHandle('sitzung'), ortJetzt(), Date.now())
  location.reload()
}
