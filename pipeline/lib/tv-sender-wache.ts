/**
 * Wächter für stille Senderausfälle im TV-Bestand (04.12.2026).
 *
 * Anlass: Seit dem 13.11.2026 kamen für ProSieben MAXX, ProSieben FUN und Disney Channel keine Sichtungen mehr
 * (tv.de sperrt die Runner mit HTTP 403, `docs/wissen/quellen.md`), drei Wochen lang ohne Zeile im Sammellauf.
 * Die Quellen-Health kannte nur `tv-de` als Ganzes; ein einzelner Sender fiel nicht auf.
 *
 * Regel: Ein Sender, dessen letzte Sichtung (`gesehenAm`) mindestens `TV_SENDER_STILL_TAGE` Tage zurückliegt,
 * bekommt eine `⚠ WARNUNG`-Zeile mit Sender und Datum der letzten Sichtung. Nur bisher gesehene Sender
 * kommen vor; ein nie gesehener Sender ist nicht erfassbar.
 */

export const TV_SENDER_STILL_TAGE = 3

type Sichtung = { sender: string; gesehenAm: string }

/** Ganze Tage zwischen zwei ISO-Daten (`YYYY-MM-DD`), unabhängig von Uhrzeit und Zeitzone. */
function tageZwischen(von: string, bis: string): number {
  return Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${von}T00:00:00Z`)) / 864e5)
}

/** Je Sender die letzte Sichtung, wenn sie `schwelle` Tage oder länger zurückliegt; älteste zuerst. */
export function stilleSender(
  bestand: Record<string, Sichtung>,
  heute: string,
  schwelle: number = TV_SENDER_STILL_TAGE,
): { sender: string; letzte: string; tage: number }[] {
  const letzte = new Map<string, string>()
  for (const s of Object.values(bestand)) {
    if (!s.gesehenAm) continue
    if (!letzte.has(s.sender) || s.gesehenAm > letzte.get(s.sender)!) letzte.set(s.sender, s.gesehenAm)
  }
  return [...letzte]
    .map(([sender, l]) => ({ sender, letzte: l, tage: tageZwischen(l, heute) }))
    .filter((e) => e.tage >= schwelle)
    .sort((a, b) => b.tage - a.tage || a.sender.localeCompare(b.sender))
}

/** Die Warnzeilen, eine je stillem Sender; leer, wenn alle Sender frisch sind. */
export function stilleSenderZeilen(bestand: Record<string, Sichtung>, heute: string, schwelle: number = TV_SENDER_STILL_TAGE): string[] {
  return stilleSender(bestand, heute, schwelle).map(
    (e) =>
      `⚠ WARNUNG TV-Sender ${e.sender}: seit ${e.tage} Tagen keine Sichtung (letzte ${e.letzte}) — Quelle ausgefallen oder gesperrt?`,
  )
}
