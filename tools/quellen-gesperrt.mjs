/**
 * Gesperrte Quelle = Blocker, unabhängig von der Frist der Quelle (`quellen-fristen.mjs`).
 *
 * Anlass 05.12.2026: `tv-de` stand seit 30 Tagen auf „gesperrt (HTTP 403)“, aber seine Frist ist 30 (bewusst, damit der
 * tägliche Alarm das Bekannte nicht wiederholt) — die Statusanzeige blieb leer. Eine Sperre, die eine Woche anhält, gehört
 * dorthin, wo Daniel sie sieht (`public/data/blocker.json`); der Alarm bleibt still, nur die Anzeige kommt dazu.
 */

const TAG_MS = 86_400_000
/** Ab so vielen Tagen ohne Erfolg wird eine Quelle mit Fehler oder Sperre ein Blocker. */
export const GESPERRT_TAGE = 7

/** Namen der Quellen, die gesperrt sind oder einen Fehler melden und seit mehr als `tage` Tagen (oder nie) nichts geliefert haben; sortiert. */
export function gesperrteQuellen(gesundheit, jetztMs, tage = GESPERRT_TAGE) {
  return Object.keys(gesundheit)
    .sort()
    .filter((name) => {
      const z = gesundheit[name]
      if (!z?.lastError && z?.gesperrt !== true) return false
      const ok = Date.parse(z.lastOk ?? '')
      return !Number.isFinite(ok) || (jetztMs - ok) / TAG_MS > tage
    })
}
