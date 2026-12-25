/**
 * **Die Überschrift des Crunchyroll-Wochenprogramms lesen** (30.09.2026 aus dem Abruf gelöst).
 *
 * Anlass: Am 28.09.2026 wechselte derselbe Artikel auf die kurze Schreibweise
 * („Crunchyrolls aktuelles Wochenprogramm vom 28.9. bis 4.10."). Der Leser kannte nur
 * ausgeschriebene Monate, warf seither einen Fehler, und `data/crunchyroll-woche.json` blieb drei
 * Tage lang auf der Vorwoche stehen — niemandem fiel es auf (der Lauf selbst blieb grün).
 *
 * Eigene Datei, damit der Prüflauf beide Schreibweisen festhalten kann, ohne den Browser-Abruf zu
 * laden: `check-logic` importiert diese Datei, nicht das Skript mit Playwright.
 */
import { addDays } from './time.ts'

/** Übersicht der Wochenprogramm-Artikel: stabiler Link (der Wochenartikel wechselt je Woche). */
export const WOCHENPROGRAMM_UEBERSICHT = 'https://www.crunchyroll.com/de/news/seasonal-lineup'

export const MONATE: Record<string, number> = {
  januar: 1, februar: 2, märz: 3, maerz: 3, april: 4, mai: 5, juni: 6, juli: 7,
  august: 8, september: 9, oktober: 10, november: 11, dezember: 12,
}

const iso = (j: number, m: number, t: number) => `${j}-${String(m).padStart(2, '0')}-${String(t).padStart(2, '0')}`

/** So weit vor ihrem Montag kann die Überschrift einer Woche schon dastehen; der Artikel wechselt am Wochenende oder am Montag. */
const VORLAUF_TAGE = 14

/** Ein Monat als Wort („September") oder als Zahl („9."). */
function monatAus(name?: string, zahl?: string): number | undefined {
  if (zahl) {
    const n = Number(zahl)
    return n >= 1 && n <= 12 ? n : undefined
  }
  return name ? MONATE[name.toLowerCase()] : undefined
}

/**
 * **„… vom 21. bis 27. September", „… vom 28.9. bis 4.10.", auch gemischt** → Montag als ISO-Datum.
 *
 * Der erste Monat darf fehlen („vom 21. bis 27. September") — dann gilt der zweite.
 *
 * Die Überschrift nennt kein Jahr, `jahr` ist das der letzten Aktualisierung. Um Neujahr ist es für den Montag um eins daneben:
 * „vom 28. Dezember bis 3. Januar“ steht am 28.12.2026 mit „Aktualisiert: … 2026“ da, am 02.01.2027 mit „2027“. Deshalb gilt der
 * späteste Montag, der höchstens `VORLAUF_TAGE` nach `heute` (Tag des Abrufs) liegt. Bis zum 25.12.2026 rechnete die Regel immer
 * ein Jahr zurück; die Woche ab 28.12.2026 hätte 2025 geheißen, und jede ihrer Folgen wäre als vergangen verworfen worden.
 */
export function wocheAus(ueberschrift: string, jahr: number, heute: string): string | null {
  const m = /vom\s+(\d{1,2})\.\s*(?:([A-Za-zäöü]+)|(\d{1,2})\.)?\s*bis\s+(\d{1,2})\.\s*([A-Za-zäöü]+|\d{1,2})/i.exec(ueberschrift)
  if (!m) return null
  const zweiter = m[5]
  const monatBis = monatAus(/^[A-Za-zäöü]+$/.test(zweiter) ? zweiter : undefined, /^\d+$/.test(zweiter) ? zweiter : undefined)
  const monatVon = monatAus(m[2], m[3]) ?? monatBis
  if (!monatVon || !monatBis) return null
  const spaetestens = addDays(heute, VORLAUF_TAGE)
  const montage = [jahr + 1, jahr, jahr - 1].map((j) => iso(j, monatVon, Number(m[1])))
  return montage.find((montag) => montag <= spaetestens) ?? null
}

/**
 * Der neueste Wochenprogramm-Artikel unter den Adressen der Kategorie: nach dem Datum in der Adresse („…/2026/10/5/…"), nicht nach dem Text.
 * Anlass (05.10.2026): `links.sort().at(-1)` hielt „…/2026/7/6/…" für neuer als „…/2026/10/5/…" („7" > „1"); die eingefrorene Sommer-Seite blieb gewählt,
 * und `data/crunchyroll-woche.json` kam seit 12:07 UTC nicht mehr an. Adressen ohne Datum zählen zuletzt.
 */
export function neuesterWochenartikel(links: string[]): string | undefined {
  const tag = (l: string): number => {
    const m = /\/(\d{4})\/(\d{1,2})\/(\d{1,2})\//.exec(l)
    return m ? Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : -1
  }
  return [...links].sort((a, b) => tag(b) - tag(a))[0]
}
