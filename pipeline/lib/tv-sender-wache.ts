/**
 * Wächter für stille Senderausfälle im TV-Programm (04.12.2026, neu gefasst 27.12.2026).
 *
 * Anlass: Seit dem 13.11.2026 kommt für ProSieben MAXX, ProSieben FUN und Disney Channel kein Programm mehr
 * (tv.de sperrt die Runner mit HTTP 403, `docs/wissen/quellen.md`). Die erste Fassung maß die letzte **Anime-Sichtung**:
 * RTL (zuletzt ein Film am 15.11.) und Super RTL (Weihnachtspause) standen damit als „ausgefallen“ neben den gesperrten
 * Sendern, und nach 120 Tagen, wenn die letzte Sendung aus dem Bestand fällt, wäre MAXX still verschwunden.
 *
 * Regel: Gemessen wird, wann das **Programm** eines Senders zuletzt gelesen wurde, mit oder ohne Anime darin
 * (`senderGelesen` in `data/tv-programm.json`). Ab `TV_SENDER_STILL_TAGE` Tagen ohne Programm steht je Lauf eine
 * `⚠ WARNUNG`-Zeile im Protokoll. In den Posteingang (`meldeAnClaude`) kommt eine Sammelmeldung, wenn ein Sender neu
 * verstummt, danach alle `TV_SENDER_ERINNERUNG_TAGE` Tage. Ein Sender mit Programm, aber ohne Anime, bleibt still.
 */

export const TV_SENDER_STILL_TAGE = 3
export const TV_SENDER_ERINNERUNG_TAGE = 28

/** Sender → Tag (`YYYY-MM-DD`). */
export type SenderTage = Record<string, string>
export type StillerSender = { sender: string; letzte?: string; tage: number }

/** Ganze Tage zwischen zwei ISO-Daten (`YYYY-MM-DD`), unabhängig von Uhrzeit und Zeitzone. */
function tageZwischen(von: string, bis: string): number {
  return Math.round((Date.parse(`${bis}T00:00:00Z`) - Date.parse(`${von}T00:00:00Z`)) / 864e5)
}

/**
 * Schreibt fort, wann das Programm je Sender zuletzt gelesen wurde. Auch eine gespeicherte Sichtung (`gesehenAm`) belegt
 * einen Lesetag: So hat der Stand vom ersten Lauf an Werte und behält sie, wenn die Sendung aus dem Bestand fällt.
 */
export function senderGelesenNeu(
  alt: SenderTage,
  bestand: Record<string, { sender: string; gesehenAm: string }>,
  gelesen: Iterable<string>,
  heute: string,
): SenderTage {
  const stand = { ...alt }
  for (const s of Object.values(bestand)) {
    if (s.gesehenAm && s.gesehenAm > (stand[s.sender] ?? '')) stand[s.sender] = s.gesehenAm
  }
  for (const sender of gelesen) stand[sender] = heute
  return Object.fromEntries(Object.entries(stand).sort(([a], [b]) => a.localeCompare(b)))
}

/** Sender, deren Programm seit `TV_SENDER_STILL_TAGE` Tagen oder nie gelesen wurde; `erwartet` nennt die Sender, die der Lauf abfragt. Älteste zuerst. */
export function stilleSender(gelesen: SenderTage, erwartet: string[], heute: string): StillerSender[] {
  return [...new Set([...erwartet, ...Object.keys(gelesen)])]
    .map((sender) => {
      const letzte = gelesen[sender]
      return { sender, letzte, tage: letzte ? tageZwischen(letzte, heute) : Number.POSITIVE_INFINITY }
    })
    .filter((e) => e.tage >= TV_SENDER_STILL_TAGE)
    .sort((a, b) => (a.letzte ?? '').localeCompare(b.letzte ?? '') || a.sender.localeCompare(b.sender))
}

/** Die Warnzeilen fürs Protokoll, eine je stillem Sender. */
export function stilleSenderZeilen(stille: StillerSender[]): string[] {
  return stille.map(({ sender, letzte, tage }) =>
    letzte
      ? `⚠ WARNUNG TV-Sender ${sender}: seit ${tage} Tagen kein Programm gelesen (zuletzt ${letzte}) — Quelle ausgefallen oder gesperrt?`
      : `⚠ WARNUNG TV-Sender ${sender}: noch nie ein Programm gelesen — Quelle ausgefallen oder gesperrt?`,
  )
}

/**
 * Die Sammelmeldung für den Posteingang: fällig, sobald ein stiller Sender noch nicht oder vor `TV_SENDER_ERINNERUNG_TAGE`
 * Tagen gemeldet wurde. `gemeldet` ist der neue Merkstand; ein Sender mit Programm fällt heraus und wird beim nächsten
 * Ausfall sofort wieder gemeldet.
 */
export function senderMeldung(stille: StillerSender[], gemeldet: SenderTage, heute: string): { text?: string; gemeldet: SenderTage } {
  const faellig = stille.some(({ sender }) => !gemeldet[sender] || tageZwischen(gemeldet[sender], heute) >= TV_SENDER_ERINNERUNG_TAGE)
  if (!faellig) {
    return { gemeldet: Object.fromEntries(stille.map(({ sender }) => [sender, gemeldet[sender]!])) }
  }
  const liste = stille.map(({ sender, letzte }) => `${sender} (${letzte ? `zuletzt gelesen ${letzte}` : 'noch nie gelesen'})`)
  return {
    text: `TV-Sender ohne Programm, neue Sendungen und Endzeiten fehlen: ${liste.join(', ')}. Grund je Quelle: Quellen-Gesundheit, tv-de und tv-programm.`,
    gemeldet: Object.fromEntries(stille.map(({ sender }) => [sender, heute])),
  }
}
