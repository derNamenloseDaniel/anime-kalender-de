/** Was die Meldung vom Service-Worker-Behälter braucht (Prüfungen reichen eine Kulisse hinein). */
export type Steuerung = {
  controller: { postMessage: (nachricht: unknown) => void } | null
  addEventListener: (ereignis: 'controllerchange', f: () => void) => void
}

/**
 * Nennt dem Worker die Datendateien, die die Seite ohne ihn geladen hat (erster Besuch), sobald er sie steuert.
 * Er holt sie aus dem HTTP-Cache in seinen Daten-Cache (`public/sw.js`, `datenNachtragen`), sonst bliebe die Seite offline leer.
 * Der Beobachter läuft weiter: Ein Abruf, der bei der Übernahme noch unterwegs war, ging auch am Worker vorbei.
 * Steuert schon beim Start ein Worker die Seite, läuft jeder Abruf durch ihn und es gibt nichts zu melden.
 */
export function meldeGeladeneDaten(sw: Steuerung, Beobachter: typeof PerformanceObserver, herkunft: string): void {
  if (sw.controller) return
  const offen: string[] = []
  const sende = () => {
    if (sw.controller && offen.length) sw.controller.postMessage({ type: 'cache-daten', urls: offen.splice(0) })
  }
  new Beobachter((liste) => {
    for (const { name } of liste.getEntries()) if (name.startsWith(`${herkunft}/data/`)) offen.push(name)
    sende()
  }).observe({ type: 'resource', buffered: true })
  sw.addEventListener('controllerchange', sende)
}
