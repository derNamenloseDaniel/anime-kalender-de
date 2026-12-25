/**
 * Vorlader (`--require`) für `tools/zeitprobe.mjs`: Die Uhr eines Prozesses geht um `UHR_VERSATZ_MS` Millisekunden vor und läuft normal weiter.
 * Anders als `tools/feste-uhr.ts` (steht, gilt im eigenen Prozess) erreicht er über `NODE_OPTIONS` jeden Kindprozess und lässt Warteschleifen enden.
 * Gestellt sind `Date.now()`, `new Date()`, `Date()`, `performance.timeOrigin` und ein `Intl.DateTimeFormat`, dem kein Zeitpunkt gegeben wird. Nicht
 * gestellt: Dauern (`performance.now`), Zeitstempel von Dateien, `git`, `date` und ein eigener `vm`-Kontext. Ohne die Variable (oder mit 0) ändert er nichts.
 */
'use strict'

/** Versatz aus dem Text der Variablen; leer und 0 heißt keiner, Unlesbares bricht ab (sonst liefe die Probe still an heute). */
function versatzAus(text) {
  if (!text) return 0
  const ms = Number(text)
  if (!Number.isInteger(ms)) throw new Error(`UHR_VERSATZ_MS ist keine ganze Zahl: „${text}“`)
  return ms
}

/**
 * Ersatz für `Echt`, dessen Jetzt um `versatz` ms verschoben ist; alles mit Argumenten verhält sich wie beim Original. Ein Proxy auf dem Original statt einer
 * Unterklasse: So ist auch ein Datum aus nativem Code (`structuredClone`, `v8.deserialize`, `fs.stat`) `instanceof Date`.
 */
function verschobenesDate(Echt, versatz) {
  const jetzt = () => Echt.now() + versatz
  return new Proxy(Echt, {
    apply: () => new Echt(jetzt()).toString(),
    construct: (ziel, a, neu) => Reflect.construct(ziel, a.length ? a : [jetzt()], neu),
    get: (ziel, name) => (name === 'now' ? jetzt : Reflect.get(ziel, name)),
  })
}

/** `format()` und `formatToParts()` ohne Zeitpunkt lesen die Uhr in V8 selbst; hier bekommen sie das verschobene Jetzt. */
function stelleIntl(DateTimeFormat, jetzt) {
  const teile = DateTimeFormat.prototype.formatToParts
  DateTimeFormat.prototype.formatToParts = function (wann = jetzt()) {
    return teile.call(this, wann)
  }
  const { get, ...rest } = Object.getOwnPropertyDescriptor(DateTimeFormat.prototype, 'format')
  Object.defineProperty(DateTimeFormat.prototype, 'format', {
    ...rest,
    get() {
      const format = get.call(this)
      return (wann = jetzt()) => format(wann)
    },
  })
}

const versatz = versatzAus(process.env.UHR_VERSATZ_MS)
if (versatz) {
  globalThis.Date = verschobenesDate(globalThis.Date, versatz)
  Object.defineProperty(performance, 'timeOrigin', { value: performance.timeOrigin + versatz })
  stelleIntl(Intl.DateTimeFormat, () => globalThis.Date.now())
}

module.exports = { versatzAus, verschobenesDate }
