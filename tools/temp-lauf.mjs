/**
 * Eigener Temp-Ordner je Prüflauf (N-767, 19.12.2026): `tempLauf()` legt einen frischen Ordner im System-Temp an, `umgebung` setzt `TMPDIR`, `TEMP` und `TMP` darauf
 * (Node `os.tmpdir()` liest TMPDIR auf Linux/macOS, TEMP/TMP auf Windows), und beim Ende des Läufers – auch bei rotem Lauf, per `process.exit` oder Signal – wird er gelöscht.
 * Damit schließt ein Weg alle Lecks der Tests und Prüfungen, die `mkdtemp` ohne Aufräumen nutzen (Ratsche: tools/temp-leck-pruefen.mjs). Kosten: ein `mkdtemp` und ein `rm` je Lauf.
 * Bleibt ein Ordner übrig (Absturz mit SIGKILL), räumt ihn tools/temp-aufraeumen.mjs (Präfix `lauf-temp-`) nach 24 h.
 */
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const LAUF_PRAEFIX = 'lauf-temp-'

/** Umgebung mit allen drei Temp-Variablen auf `ordner`; `basis` (das ursprüngliche Temp) geht als AK_TEMP_BASIS mit, damit die Bestandssperre Attrappen dort weiter als Temp kennt. */
export const umgebungMit = (ordner, env = {}, basis = '') => ({ ...env, TMPDIR: ordner, TEMP: ordner, TMP: ordner, ...(basis ? { AK_TEMP_BASIS: basis } : {}) })

/**
 * Legt den Ordner an und löscht ihn beim Ende des Prozesses. `umgebung(env)` ergänzt eine Umgebung um die drei Variablen, `aufraeumen()` löscht sofort (idempotent).
 * `basis` ist der Ort des Ordners (Standard: das System-Temp des laufenden Prozesses).
 */
export function tempLauf(basis = tmpdir()) {
  const ordner = mkdtempSync(join(basis, LAUF_PRAEFIX))
  let weg = false
  const aufraeumen = () => {
    if (weg) return
    weg = true
    try {
      rmSync(ordner, { recursive: true, force: true, maxRetries: 3 })
    } catch {
      // Ein Rest bleibt für tools/temp-aufraeumen.mjs; der Lauf darf daran nicht scheitern.
    }
  }
  process.on('exit', aufraeumen)
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => {
      aufraeumen()
      process.exit(128 + (signal === 'SIGINT' ? 2 : 15))
    })
  }
  return { ordner, aufraeumen, umgebung: (env = {}) => umgebungMit(ordner, env, basis) }
}
