/** Eine frisch gelesene Folgenliste ersetzt eine vorhandene nur, wenn sie nicht leer ist (aniSearch-Umbau der Episodenseite, 30.11.2026: 120 Listen wurden mit 0 Folgen überschrieben). */
export function ersetztBestand(alt: { folgen: unknown[] } | undefined, neu: unknown[]): boolean {
  return neu.length > 0 || !alt?.folgen.length
}

/** Leere Listen in Folge, ab denen der Abruf endet: die Seite hat dann ein anderes Format, weitere Abrufe kosten aniSearch nur Last. */
export const LEER_IN_FOLGE_ABBRUCH = 3
