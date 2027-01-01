/**
 * **Halb geladene Folgenlisten von Amazon** („nur 26 von 52 Folgen geladen“).
 *
 * Amazon führt manche Staffeln in zwei Ausgaben auf derselben Seite: je Folge eine Zeile mit deutschem und eine mit englischem Ton. Lädt
 * die Seite nur einen Teil der Zeilen, steht bei einer Folge die deutsche und bei der nächsten die englische da. Gemessen an der
 * Meldungskopie vom 25.12.2026: My Little Pony Staffel 1 (52 Zeilen, 26 Folgen), 14 Folgen „ohne Deutsch“ mit ausschließlich englischer
 * und französischer Spur; Staffel 6 nennt „Scherzkekse“ einmal englisch und einmal deutsch; Solo Leveling Staffel 2 (B0DQTBWY5K) ergab
 * in zwei Messungen zwei verschiedene Muster.
 * Das Ja einer Zeile gilt, ihr Nein nicht: Die zweite Ausgabe kann unter den ungeladenen Zeilen stehen.
 */

/** Zahl aller Zeilen der Seite, wenn mindestens eine und nicht alle geladen waren; sonst `null`. */
export function zeilenBeiTeilladung(notiz: string | null | undefined): number | null {
  const t = /nur (\d+) von (\d+) Folgen geladen/.exec(notiz ?? '')
  return t && Number(t[1]) > 0 && Number(t[1]) < Number(t[2]) ? Number(t[2]) : null
}

/** Ja und Nein nebeneinander aus einer halb geladenen Liste: Das Nein belegt nichts. */
export function gemischteTeilladung(notizen: readonly (string | null | undefined)[], befunde: readonly { dub: boolean }[]): boolean {
  return notizen.some((n) => zeilenBeiTeilladung(n) !== null) && befunde.some((b) => b.dub) && befunde.some((b) => !b.dub)
}
