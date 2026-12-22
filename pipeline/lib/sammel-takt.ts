/**
 * **Wochentakt und angebrochene Staffel in einem Sammelartikel** (Oshi no Ko bei Joyn, Anime2You 1088208, 20.12.2026).
 *
 * Der Leser kannte als Taktangabe nur „Simulcast“. Der Eintrag „Episoden: 1 von 11 … Neue Episoden erscheinen jeweils nach der
 * TV-Ausstrahlung“ (in der Übersicht oben: „Oshi no Ko – Staffel 1 (wöchentlich)“) galt damit als „alle Folgen“ am ersten Tag.
 *
 * - Wöchentlich sagt der Artikel in der Klammer am Titel („(wöchentlich)“, auch in der Übersicht) oder im Hinweis zu neuen Folgen
 *   („wöchentlich“, „freitags“). „Neue Episoden erscheinen“ allein reicht nicht: YAIBA kam bei Joyn montags bis freitags.
 * - „Episoden: 3 von 12“ heißt: am Starttag sind drei Folgen da. Mehr als eine schließt den Takt „eine Folge je Woche“ aus
 *   (Elainas Reise: drei Folgen je Freitag), deshalb bleibt es dann bei Folge 1–3.
 */
import type { SammelEintrag } from './sammelartikel.ts'

const VERMERK = /\(wöchentlich\)$/i
/** Tag vor dem Titel, wenn die Übersicht ihn in dieselbe Zeile schreibt: „26.12.“, „26. Dezember:“, „Samstag:“. */
const TAG_DAVOR = /^(?:ab\s+)?(?:\d{1,2}\.\s*(?:\d{1,2}\.|\p{L}+):?|\p{L}+tag:)\s*/iu
const NEUE_FOLGEN = /\b(?:neue|weitere)\s+(?:folgen?|episoden?)\b/i
const WOCHENTAGE = /\b(?:jeden\s+)?((?:mon|diens|mitt|donners|frei|sams|sonn)(?:tag|woch))(s?)\b/gi
const TEIL = /^(\d{1,3})\s+von\s+(\d{1,3})(?:\s+verfügbar)?$/i

const schluessel = (titel: string, zusatz?: string): string =>
  `${titel}${zusatz ? ` – ${zusatz}` : ''}`.replace(/[»«]/g, '').replace(/\s+[–-]\s+/g, ' – ').replace(/\s+/g, ' ').trim().toLowerCase()

/** Alle Titel (samt Staffel), die eine Zeile des Artikels als „(wöchentlich)“ führt. */
export function wochentaktVermerke(zeilen: string[]): Set<string> {
  const raus = new Set<string>()
  for (const zeile of zeilen) {
    if (VERMERK.test(zeile)) raus.add(schluessel(zeile.replace(VERMERK, '').replace(TAG_DAVOR, '')))
  }
  return raus
}

/** Sagt der Hinweis, dass neue Folgen im Wochentakt kommen? Mehrere Wochentage („montags bis freitags“) sind keiner. */
export function hinweisWoechentlich(hinweis: string): boolean {
  if (!NEUE_FOLGEN.test(hinweis)) return false
  if (/wöchentlich/i.test(hinweis)) return true
  const tage = [...hinweis.matchAll(WOCHENTAGE)].filter((m) => m[2] || /^jeden/i.test(m[0])).map((m) => m[1]!.toLowerCase())
  return new Set(tage).size === 1
}

/** „1 von 11“ → 1; „(komplett)“, „24 von 24“ und Zusätze wie „10 von 11 (Episode 3 fehlt)“ → `undefined`. */
export function teilZahl(episoden: string): number | undefined {
  const m = TEIL.exec(episoden)
  return m && Number(m[1]) > 0 && Number(m[1]) < Number(m[2]) ? Number(m[1]) : undefined
}

/** Ergänzt Takt oder Teilzahl; ein Simulcast und ein Komplettpaket bleiben, wie sie sind. */
export function mitTakt<E extends SammelEintrag>(e: E, feld: { episoden?: string; hinweise?: string[] }, vermerke: Set<string>): E {
  if (e.woechentlich || e.folgen || !e.deutsch) return e
  const teil = teilZahl(feld.episoden ?? '')
  if (teil !== undefined && teil > 1) return { ...e, erste: teil }
  if (vermerke.has(schluessel(e.titel, e.zusatz)) || feld.hinweise?.some(hinweisWoechentlich)) return { ...e, woechentlich: true }
  return teil ? { ...e, erste: teil } : e
}
