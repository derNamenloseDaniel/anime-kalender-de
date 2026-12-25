/**
 * Vorlader (`--require`) für `tools/zeitprobe.mjs`: `fetch` erreicht nur noch den eigenen Rechner. Die Probe fährt dieselben Prüfungen
 * vierzehnmal; ohne Sperre fragte jede Runde dieselben fremden Server. Eine Prüfung, die das Netz braucht, endet damit an jedem Tag gleich.
 */
'use strict'

const EIGENER_RECHNER = new Set(['localhost', '127.0.0.1', '[::1]'])
const echt = globalThis.fetch

/** Host einer Anfrage (Text, URL oder Request); eine Adresse ohne Host (`data:`) liefert leer. */
const hostVon = (ziel) => new URL(ziel instanceof Request ? ziel.url : ziel).hostname

globalThis.fetch = async (ziel, optionen) => {
  const host = hostVon(ziel)
  if (host && !EIGENER_RECHNER.has(host)) throw new TypeError('fetch failed', { cause: new Error(`Zeitprobe: kein Netz (${host})`) })
  return echt(ziel, optionen)
}
