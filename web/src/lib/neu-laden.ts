import { merkeLesestelle, ortJetzt } from './lesestelle.ts'
import { speicherHandle } from './speicher.ts'

const MARKE = 'ak-neu-geladen'
const WIEDERHOLUNG_MS = 2 * 60_000 // Marke gilt so lange; danach neuer Versuch (CDN-Verzögerung)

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
 * Kam der Besucher zurück, während das Neuladen im Verborgenen vorbereitet wurde, wird nicht mehr sichtbar neu geladen. Die Schleifensperre
 * fällt, damit der Rückfall bei der Rückkehr (`pruefeNachPause`, Tab war ≥ `PAUSE_MS` verborgen) den Versuch sofort erneuert.
 */
function abgebrochen(): void {
  try {
    sessionStorage.removeItem(MARKE)
  } catch {
    /* ohne Speicher gab es keine Marke */
  }
}

/** Cache leeren, Lesestelle merken, `location.reload()`. Eine Marke (Kennung + Zeit) in `sessionStorage` verhindert eine Schleife. */
export async function neuLaden(version: string, nurVerborgen = false): Promise<void> {
  try {
    const [v, zeit] = (sessionStorage.getItem(MARKE) ?? '').split('|')
    if (v === version && Date.now() - Number(zeit) < WIEDERHOLUNG_MS) return
    sessionStorage.setItem(MARKE, `${version}|${Date.now()}`)
  } catch {
    /* Ohne Speicher gibt es keine Schleifensperre — dann lieber nicht neu laden. */
    return
  }
  await cacheLeeren()
  if (nurVerborgen && !document.hidden) return abgebrochen()
  merkeLesestelle(document, speicherHandle('sitzung'), ortJetzt(), Date.now())
  location.reload()
}
