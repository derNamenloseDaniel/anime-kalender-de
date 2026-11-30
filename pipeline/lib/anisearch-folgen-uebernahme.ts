/** Leere Listen in Folge, ab denen der Abruf endet: die Seite hat dann ein anderes Format, weitere Abrufe kosten aniSearch nur Last. */
export const LEER_IN_FOLGE_ABBRUCH = 3

/** Eine frisch gelesene Folgenliste ersetzt eine vorhandene nur, wenn sie nicht leer ist (aniSearch-Umbau der Episodenseite, 30.11.2026: 120 Listen wurden mit 0 Folgen überschrieben). */
export function ersetztBestand(alt: { folgen: unknown[] } | undefined, neu: unknown[]): boolean {
  return neu.length > 0 || !alt?.folgen.length
}

/** Urteil je gelesener Liste: übernehmen oder Bestand behalten; `abbruch`, sobald `LEER_IN_FOLGE_ABBRUCH` behaltene in Folge erreicht sind. */
export function urteilFolgenliste(alt: { folgen: unknown[] } | undefined, neu: unknown[], leerInFolge: number): { uebernehmen: boolean; leerInFolge: number; abbruch: boolean } {
  if (ersetztBestand(alt, neu)) return { uebernehmen: true, leerInFolge: 0, abbruch: false }
  const n = leerInFolge + 1
  return { uebernehmen: false, leerInFolge: n, abbruch: n >= LEER_IN_FOLGE_ABBRUCH }
}
