/**
 * **Welche Staffel hat Netflix je Folgenkennung genannt?** `data/netflix-folgen-staffel.json`, `gti → Staffel`.
 *
 * Die offenen Meldungen eines Laufs zeigen nur, was noch nicht übernommen ist; eine Meldung ohne Staffel braucht aber die
 * frühere derselben Folge (`netflix-ohne-staffel.ts`). Nur Meldungen **mit** Staffel schreiben hinein. Widersprechen sich zwei,
 * steht dauerhaft `0` (= unbekannt). Ab dem Stichtag, denn davor war die Staffel teils die Ladereihenfolge der Seite
 * (`folgentitel-anker.ts`, 18.09.2026).
 */
export const INDEX_DATEI = 'data/netflix-folgen-staffel.json'
export const STAFFEL_VERLAESSLICH_AB = '2026-09-19'

export type StaffelIndex = Record<string, number>

export interface IndexZeile {
  plattform: string
  staffel: number | null
  folge?: string | null
  gemeldet_am: string
}

/** Trägt die Meldungen mit Staffel ein; gibt zurück, wie viele Einträge sich geändert haben. */
export function merkeFolgenStaffeln(index: StaffelIndex, zeilen: readonly IndexZeile[]): number {
  let geaendert = 0
  for (const z of zeilen) {
    const gti = z.folge ?? ''
    if (z.plattform !== 'netflix' || !z.staffel || z.staffel < 1 || !/^\d+$/.test(gti) || z.gemeldet_am < STAFFEL_VERLAESSLICH_AB) continue
    const alt = index[gti]
    const neu = alt === undefined || alt === z.staffel ? z.staffel : 0
    if (neu !== alt) {
      index[gti] = neu
      geaendert++
    }
  }
  return geaendert
}

/** Eine Zeile je Eintrag, nach Kennung sortiert: der Diff zeigt nur Neues. */
export function indexText(index: StaffelIndex): string {
  const zeilen = Object.keys(index)
    .sort((a, b) => Number(a) - Number(b))
    .map((k) => `${JSON.stringify(k)}:${index[k]}`)
  return `{\n${zeilen.join(',\n')}\n}\n`
}
