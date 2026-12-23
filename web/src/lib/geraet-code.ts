import { dienstFetch } from './dienstFetch.ts'
import { WORKER_URL } from './newsletterSync.ts'

/** Löst den Code aus der Mail ein und liefert den Abgleich-Schlüssel dieses Geräts. */
export async function loeseCodeEin(email: string, code: string): Promise<string> {
  const antwort = await dienstFetch(`${WORKER_URL}/restore/code`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, code }),
  })
  const inhalt = (await antwort.json()) as { token?: string; error?: string }
  if (!antwort.ok || !inhalt.token) throw new Error(inhalt.error ?? 'Anfrage fehlgeschlagen')
  return inhalt.token
}
