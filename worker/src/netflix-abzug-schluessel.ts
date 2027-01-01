/** Der Schlüssel der Netflix-Abzüge in `titel_zeile` (`netflix-abzug.ts`); eigene Datei, damit die Leser der Titelzeilen keinen Import-Kreis bilden. */

export const ABZUG_PLATTFORM = 'netflix-abzug'
export const ABZUG_VORSATZ = `${ABZUG_PLATTFORM}:`

/** Netflix' Titelkennung aus einer Titeladresse, sonst `null`. */
export const reiheAus = (url: unknown): string | null =>
  /^https:\/\/www\.netflix\.com\/(?:[a-z-]+\/)?title\/(\d+)(?:[/?#]|$)/i.exec(String(url ?? '').trim())?.[1] ?? null

/** Der Schlüssel des Abzugs zu einer Netflix-Adresse; `null`, wenn die Adresse keine ist. */
export function abzugSchluessel(url: string): string | null {
  const reihe = reiheAus(url)
  return reihe === null ? null : ABZUG_VORSATZ + reihe
}
