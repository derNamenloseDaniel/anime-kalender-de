/**
 * Hosts, die nie automatisch abgerufen werden: Amazon (alle Länder und Unterdomänen), Prime Video, Amazons Kurzlinks und Joyn
 * (25.12.2026, „nie automatisch auslesen“). Jeder Abruf der Linkprüfung läuft durch `abrufeErlaubt`, auch jedes Weiterleitungsziel.
 * Geprüft wird nur der Rechnername am Ende: `amazon.de.example.org` ist ein fremder Host.
 */
const NIE_ABRUFEN = /(^|\.)(amazon\.(com?\.[a-z]{2}|[a-z]{2,3})|amazonvideo\.com|primevideo\.com|amzn\.(to|eu|asia)|a\.co|joyn\.(de|at|ch))$/

/** Ab so vielen Weiterleitungen gibt der Abruf auf (wie `fetch`). */
export const HOECHSTENS_WEITERLEITUNGEN = 20

export function istNieAbrufen(adresse: string): boolean {
  try {
    return NIE_ABRUFEN.test(new URL(adresse).hostname.replace(/\.+$/, ''))
  } catch {
    return false
  }
}

/**
 * `fetch` mit gefolgten Weiterleitungen, aber nie zu einem gesperrten Host.
 * `null`: Die Adresse selbst oder ein Weiterleitungsziel ist gesperrt, dorthin ging keine Anfrage.
 */
export async function abrufeErlaubt(adresse: string, init: RequestInit = {}): Promise<Response | null> {
  let url = adresse
  for (let i = 0; i <= HOECHSTENS_WEITERLEITUNGEN; i++) {
    if (istNieAbrufen(url)) return null
    const res = await fetch(url, { ...init, redirect: 'manual' })
    const ziel = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null
    if (!ziel) return res
    await res.body?.cancel()
    url = new URL(ziel, url).href
  }
  throw new Error('zu viele Weiterleitungen')
}
