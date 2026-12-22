/** „Gesehen bis“ je Titel: Kennung → Folge. */
export type GesehenStand = Record<string, number>

/** Fester Text eines Stands (`12:7,15:3`), zum Vergleichen und als gemerkte Basis. */
export const gesehenText = (stand: GesehenStand): string =>
  Object.keys(stand)
    .sort((a, b) => Number(a) - Number(b))
    .map((id) => `${id}:${stand[id]}`)
    .join(',')

export function gesehenAusText(text: string): GesehenStand {
  const stand: GesehenStand = {}
  for (const teil of text.split(',')) {
    const [id, n] = teil.split(':')
    if (id && n) stand[id] = Number(n)
  }
  return stand
}

/** Der weitere Stand gewinnt; hat nur eine Seite einen, dann dieser. */
const weiter = (a: number | undefined, b: number | undefined): number | undefined => (a === undefined ? b : b === undefined ? a : Math.max(a, b))

/**
 * Drei-Wege-Vereinigung je Titel (Daniel, 22.12.2026: Handy und PC sollen dasselbe „Verpasst?“ zeigen). `basis` ist der Stand des letzten
 * gelungenen Abgleichs: Es gilt die Seite, die sich seither geändert hat, auch nach unten und beim Löschen. Haben beide geändert oder gibt es
 * noch keine Basis, gewinnt der weitere Stand; so geht nie Gesehenes verloren.
 */
export function vereinigeGesehen(basis: GesehenStand | null, lokal: GesehenStand, server: GesehenStand): GesehenStand {
  const ergebnis: GesehenStand = {}
  for (const id of new Set([...Object.keys(lokal), ...Object.keys(server)])) {
    const [l, s, b] = [lokal[id], server[id], basis?.[id]]
    const n = !basis ? weiter(l, s) : l === b ? s : s === b ? l : weiter(l, s)
    if (n !== undefined) ergebnis[id] = n
  }
  return ergebnis
}
