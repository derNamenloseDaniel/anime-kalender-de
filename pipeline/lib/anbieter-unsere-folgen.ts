/**
 * **Unsere Folgenliste an einer Anbieter-Seite** — Eingabe der Lückenart b (`anbieter-luecken.ts`).
 *
 * Netflix führt manche Serie unter einer Kennung als eine Staffelliste, wir als mehrere Titel (Staffeln). Die Listen dieser Titel werden nach
 * Erstjahr aneinandergereiht; die Nummern des folgenden Titels beginnen hinter der höchsten Nummer des vorigen (nicht hinter ihrer Anzahl: Sonderfolgen
 * mit Lücken in der Zählung verschöben sonst alles). Fehlt bei einem Titel die Folgenliste oder das Erstjahr, gibt es keine Liste für die ganze Seite —
 * mit Grund, damit der Bericht den Ausfall zählt statt ihn zu verschweigen.
 */
import type { UnsereFolge } from './anbieter-umwandeln.ts'

export interface TitelAnSeite {
  id: number
  jpYear?: number | null
  streams?: { platform?: string; url?: string | null }[]
}

export type UnsereFolgenErgebnis = { folgen: UnsereFolge[]; grund?: undefined } | { folgen: null; grund: 'kein-titel' | 'ohne-folgenliste' | 'ohne-erstjahr' }

export function unsereFolgenAnSeite(
  kennung: string,
  titel: readonly TitelAnSeite[],
  ladeFolgen: (id: number) => { f?: [number, string][] } | null,
): UnsereFolgenErgebnis {
  const muster = new RegExp(`/title/${kennung}(?:\\D|$)`)
  const an = titel.filter((t) => (t.streams ?? []).some((s) => s.platform === 'netflix' && muster.test(s.url ?? '')))
  if (!an.length) return { folgen: null, grund: 'kein-titel' }
  if (an.length > 1 && an.some((t) => !t.jpYear)) return { folgen: null, grund: 'ohne-erstjahr' }
  const geordnet = [...an].sort((a, b) => (a.jpYear ?? 0) - (b.jpYear ?? 0))
  const aus: UnsereFolge[] = []
  for (const t of geordnet) {
    const liste = ladeFolgen(t.id)?.f
    if (!liste?.length) return { folgen: null, grund: 'ohne-folgenliste' }
    const versatz = aus.length ? Math.max(...aus.map((a) => a[0])) : 0
    for (const [n, name] of liste) aus.push([versatz + n, name])
  }
  return { folgen: aus }
}
