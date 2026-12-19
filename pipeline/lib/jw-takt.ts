/**
 * Der Takt des JustWatch-Abrufs: wie viele Titel je Lauf, damit jeder Befund erneuert wird, bevor er verfällt (`BEFUND_MAX_TAGE`).
 * Ein fester Wert wuchs nicht mit dem Bestand mit (19.12.2026: 3.977 Befunde bei 1.200 je Woche = Umlauf über 23 Tage, 639 Befunde über 28 Tage alt).
 */

/** Gemessen 1,3 s je Titel (800 in 17–19 min, Wochenläufe 12.–26.10.2026), einschließlich der Pause von einer Sekunde. */
export const SEKUNDEN_JE_TITEL = 1.3

/** Zeitbudget des Wochenlaufs in Minuten (die Schrittgrenze in refresh-weekly.yml liegt 5 Minuten darüber). */
export const WOCHEN_BUDGET_MINUTEN = 40

/** Tägliche Nachlese der ältesten Befunde (`data:justwatch-nachlese`, Tageslauf außer montags). */
export const NACHLESE_JE_TAG = 150

/** Wie viele fällige Titel der Lauf holt: alle, soweit das Zeitbudget reicht (älteste zuerst, die Warteschlange ist sortiert). */
export function limitNachBudget(faellig: number, budgetMinuten: number, sekundenJeTitel = SEKUNDEN_JE_TITEL): number {
  return Math.max(0, Math.min(faellig, Math.floor((budgetMinuten * 60) / sekundenJeTitel)))
}

/** Umlauf in Tagen: in wie vielen Tagen jeder Titel einmal drankommt, bei `jeWoche` Abrufen im Wochenlauf und `jeTag` an sechs Tagen (ohne Montag). */
export function umlaufTage(bestand: number, jeWoche: number, jeTag = 0): number {
  const jeWocheGesamt = jeWoche + jeTag * 6
  return jeWocheGesamt > 0 ? (bestand / jeWocheGesamt) * 7 : Number.POSITIVE_INFINITY
}
