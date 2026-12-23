/** „Gesehen bis“ eines Abos (Spalte `gesehen`, Migration 068): Text `12:7,15:3`, Kennung → Folge. */

/** Mehr Titel nimmt eine Anfrage nicht an; der ganze Bestand hat keine 10.000. */
const TITEL_MAX = 10_000
const FOLGE_MAX = 100_000

/** Der Stand aus dem Browser als Text; `null` ohne lesbaren Stand (dann bleibt der gespeicherte), `''` für einen leeren. */
export function schreibeGesehen(input: unknown): string | null {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null
  return Object.entries(input)
    .filter(([id, n]) => Number.isInteger(Number(id)) && Number(id) !== 0 && Number.isInteger(n) && (n as number) >= 0 && (n as number) <= FOLGE_MAX)
    .slice(0, TITEL_MAX)
    .map(([id, n]) => `${Number(id)}:${n as number}`)
    .join(',')
}

export function leseGesehen(raw: string | null | undefined): Record<string, number> {
  const stand: Record<string, number> = {}
  for (const teil of (raw ?? '').split(',')) {
    const [id, n] = teil.split(':')
    if (id && n) stand[id] = Number(n)
  }
  return stand
}
