/**
 * Konflikt-Alarm des Nacht-Mergers (Auftrag merger-ereignis-0812). Anlass: elf PRs (#6201–#6220) standen am 07.12.2026 von ~00:40 bis ~12:15Z auf
 * DIRTY, der Merger lief alle 20 min grün und schrieb nur „ÜBERSPRUNGEN … Mergestatus DIRTY“; niemand wurde alarmiert.
 *
 * Ein PR mit Basis zug, Freigabe (ok, auch über Vorgänger) und echtem Konflikt (auch mit Union-Treiber kein Nachzug möglich) bekommt beim ersten
 * Mal das Label `zug-konflikt` und genau einen Kommentar je Kopf; solange das Label steht, meldet der Merger nicht erneut. Ist der PR nicht mehr
 * DIRTY, nimmt der Merger das Label wieder ab (UNKNOWN zählt nicht: GitHub rechnet dann noch). Fehler beim Setzen oder Entfernen stehen im
 * Protokoll, der Lauf bleibt grün (wie `markiereMerger`).
 */
import { MIN_HASH } from './abnahme-freigabe.mjs'
import { ZUG } from './zug-aktiv.mjs'

export const KONFLIKT_LABEL = 'zug-konflikt'
export const KONFLIKT_TEXT = `Konflikt mit ${ZUG}, Freigabe liegt vor: bitte ${ZUG} einmergen und Konflikt lösen`
/** Mergestatus, bei denen das Label stehen bleibt: DIRTY (Konflikt) und UNKNOWN (noch nicht berechnet). */
const NOCH_KONFLIKT = new Set(['DIRTY', 'UNKNOWN'])

const kurz = (kopf) => String(kopf).slice(0, MIN_HASH)
export const alarmKommentar = (kopf) => `${KONFLIKT_TEXT} (Kopf ${kurz(kopf)})`
const ersteZeile = (e) => String(e?.message ?? e).split('\n')[0]

/** Steht der Alarm-Kommentar zu genau diesem Kopf schon da (z. B. Label-Setzen scheiterte im Vorlauf)? */
export const schonKommentiert = (kommentare, kopf) => (kommentare ?? []).some((k) => String(k.body ?? '') === alarmKommentar(kopf))

/**
 * Alarm für einen abgenommenen DIRTY-PR, den der Union-Nachzug nicht lösen kann (`pr` = Stand aus `welt.leicht`, mit `labels` und `kommentare`).
 * Nur Basis zug; Label schon gesetzt: nichts. Trockenlauf: nur die Zeile.
 */
export function konfliktAlarm(welt, pr, { trocken }) {
  if (pr.basis !== ZUG || (pr.labels ?? []).includes(KONFLIKT_LABEL)) return
  const wo = `KONFLIKT-ALARM #${pr.nummer} Kopf ${kurz(pr.kopf)}`
  if (trocken) {
    welt.zeile(`${wo}: Label ${KONFLIKT_LABEL} und Kommentar fielen an (Trockenlauf, nichts gesetzt)`)
    return
  }
  try {
    const neu = !schonKommentiert(pr.kommentare, pr.kopf)
    if (neu) welt.kommentiere(pr.nummer, alarmKommentar(pr.kopf))
    welt.markiere(pr.nummer, KONFLIKT_LABEL)
    welt.zeile(`${wo}: Freigabe liegt vor, echter Konflikt mit ${ZUG}; Label ${KONFLIKT_LABEL} gesetzt, ${neu ? 'Kommentar geschrieben' : 'Kommentar stand schon da'}`)
  } catch (e) {
    welt.zeile(`${wo}: Melden fehlgeschlagen (${ersteZeile(e)}), nächster Lauf versucht es neu`)
  }
}

/** Label `zug-konflikt` von offenen PRs abnehmen, die nicht mehr DIRTY sind (Liste aus `welt.offene()`, ohne weitere Abrufe). */
export function konfliktLabelAufraeumen(welt, offene, { trocken }) {
  for (const pr of offene) {
    if (!(pr.labels ?? []).includes(KONFLIKT_LABEL) || NOCH_KONFLIKT.has(pr.mergeStateStatus)) continue
    const wo = `KONFLIKT-ALARM ENDE #${pr.nummer}: Mergestatus ${pr.mergeStateStatus}`
    if (trocken) {
      welt.zeile(`${wo}, Label ${KONFLIKT_LABEL} fiele weg (Trockenlauf)`)
      continue
    }
    try {
      welt.labelEntfernen(pr.nummer, KONFLIKT_LABEL)
      welt.zeile(`${wo}, Label ${KONFLIKT_LABEL} entfernt`)
    } catch (e) {
      welt.zeile(`${wo}, Label entfernen fehlgeschlagen (${ersteZeile(e)})`)
    }
  }
}
