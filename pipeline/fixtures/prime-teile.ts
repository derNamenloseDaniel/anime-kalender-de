/**
 * Echte Prime-Seiten in Kurzform (`data/folgen-zuordnung.json`, `data/prime-zugeordnet.json`, `data/dub-confirmed.yaml`, Stand 02.01.2027).
 * `folgen` steht in der Reihenfolge der Seite: unsere Folge, `-` ohne Zuordnung, `F` Folge eines anderen Titels. `gemeldet` sind die Nummern aus
 * `prime-zugeordnet.json` (leer: „gilt dem Titel“, ohne Nummer); fehlt es, nennt dort keine Meldung die Seite.
 */
import type { FolgenEintrag, SeitenEintrag } from '../lib/prime-teile-folgen.ts'

export interface EchteSeite {
  seite: string
  tag: string
  /** Zeitpunkt der Meldung in UTC; zwei Seiten derselben Sekunde gibt es wirklich (Layton, Bakugan). */
  gesehen: string
  folgen: string
  gemeldet?: string
  /** Gemessene Folgenzahl, wo sie nicht die Länge von `folgen` ist. */
  anzahl?: number
}

export interface EchterTitel {
  id: number
  name: string
  folgenzahl: number
  seiten: EchteSeite[]
}

const reihe = (von: number, bis: number): string => Array.from({ length: bis - von + 1 }, (_, i) => von + i).join(' ')

export const NANA: EchterTitel = {
  id: 900877,
  name: 'Nana',
  folgenzahl: 47,
  seiten: [
    { seite: 'B0B6793P3C', tag: '2026-09-28', gesehen: '2026-09-28T10:29:47Z', folgen: '1 2 3 4 5 - 7 8 9 10 11 -' },
    { seite: 'B0BYSQTVKG', tag: '2026-09-28', gesehen: '2026-09-28T10:30:15Z', folgen: reihe(25, 36), gemeldet: reihe(25, 36) },
    { seite: 'B0BZZHN931', tag: '2026-09-28', gesehen: '2026-09-28T10:30:25Z', folgen: reihe(13, 24), gemeldet: reihe(13, 24) },
    { seite: 'B0CHK4DQCW', tag: '2026-09-28', gesehen: '2026-09-28T10:30:31Z', folgen: reihe(36, 46), gemeldet: reihe(36, 46) },
  ],
}

export const HYOUKA: EchterTitel = {
  id: 912189,
  name: 'Hyouka',
  folgenzahl: 22,
  seiten: [
    { seite: 'B0B5JVJKCD', tag: '2026-09-28', gesehen: '2026-09-27T23:01:55Z', folgen: '1 2 3 - 5 6 7 8 9 10 11 12 -', gemeldet: '1 2 3 5 6 7 8 9 10 11 12' },
    { seite: 'B0DC75L8BJ', tag: '2026-09-28', gesehen: '2026-09-27T23:02:02Z', folgen: '- 14 15 16 17 18 19 20 - 22', gemeldet: reihe(13, 22) },
  ],
}

export const LAYTON: EchterTitel = {
  id: 900785,
  name: 'Detektei Layton: Katrielles rätselhafte Fälle',
  folgenzahl: 50,
  seiten: [
    { seite: 'B07ZWDVZPF', tag: '2026-09-28', gesehen: '', folgen: '', anzahl: 10 },
    { seite: 'B0H2ZRY1SP', tag: '2026-09-28', gesehen: '2026-09-27T22:22:39Z', folgen: reihe(11, 20), gemeldet: reihe(11, 20) },
    { seite: 'B0GYMM17XW', tag: '2026-09-28', gesehen: '2026-09-27T22:22:39Z', folgen: reihe(31, 40), gemeldet: reihe(31, 40) },
    { seite: 'B0H4NKY6QX', tag: '2026-09-28', gesehen: '2026-09-27T22:22:41Z', folgen: reihe(21, 30), gemeldet: reihe(21, 30) },
    { seite: 'B0H3LRXK4T', tag: '2026-09-28', gesehen: '2026-09-27T22:22:48Z', folgen: reihe(41, 50), gemeldet: reihe(41, 50) },
  ],
}

export const PERRINE: EchterTitel = {
  id: 902549,
  name: 'Perrine',
  folgenzahl: 53,
  seiten: [
    { seite: 'B018MUSJGQ', tag: '2026-09-28', gesehen: '2026-09-28T10:40:18Z', folgen: `40 ${reihe(42, 53)}`, gemeldet: `40 ${reihe(42, 53)}` },
    { seite: 'B018H8LM62', tag: '2026-09-28', gesehen: '2026-09-28T10:40:54Z', folgen: '27 - 29 30 31 32 - 34 35 36 37 38 39', gemeldet: '27 29 30 31 32 34 35 36 37 38 39' },
    { seite: 'B018H8LJN8', tag: '2026-09-28', gesehen: '2026-09-28T10:40:57Z', folgen: `${reihe(14, 25)} -`, gemeldet: reihe(14, 25) },
  ],
}

/** Eine Seite für zwei Titel: 50–73 von Zexal und 1–25 von Zexal II. */
export const ZEXAL: EchterTitel = {
  id: 910015,
  name: 'Yu-Gi-Oh! Zexal',
  folgenzahl: 73,
  seiten: [
    { seite: 'B0H1R11K51', tag: '2026-11-19', gesehen: '2026-11-19T11:00:25Z', folgen: `${reihe(1, 47)} - 49`, gemeldet: `${reihe(1, 47)} 49` },
    {
      seite: 'B0GWMY6WCP',
      tag: '2026-11-19',
      gesehen: '2026-11-19T11:00:25Z',
      folgen: '50 51 - 53 54 55 56 57 58 59 60 61 62 63 - - 66 67 68 69 70 71 72 73 F F F F F F F - - - F F F F F F F F F F F F F F F',
      gemeldet: '50 51 53 54 55 56 57 58 59 60 61 62 63 66 67 68 69 70 71 72 73',
    },
  ],
}

export const BAKUGAN: EchterTitel = {
  id: 910330,
  name: 'Bakugan: Mechtanium Surge',
  folgenzahl: 46,
  seiten: [
    { seite: 'B09CFKMTNS', tag: '2026-11-26', gesehen: '2026-11-26T18:57:55Z', folgen: '1 - - - - - 7 - 9 - - -', gemeldet: '1 7 9' },
    { seite: 'B09CFNWS52', tag: '2026-11-26', gesehen: '2026-11-26T18:57:59Z', folgen: '- 14 - 16 - - - - 21 - - -', gemeldet: '14 16 21' },
    { seite: 'B09CF4B3DJ', tag: '2026-11-26', gesehen: '2026-11-26T18:57:59Z', folgen: '- - - 28 - - - - - - - -', gemeldet: '28' },
    { seite: 'B09CFNWHZ7', tag: '2026-11-26', gesehen: '2026-11-26T18:58:01Z', folgen: '- 38 - 40 - - - - - -', gemeldet: '38 40 45' },
  ],
}

/** Pokémon XY, zwei der neun Seiten: Folge 24 lief später und steht auf der fünften Seite zwischen 51 und 52, auf der zweiten fehlt sie. */
export const POKEMON_XY: EchterTitel = {
  id: 919291,
  name: 'Pokémon: Die TV-Serie - XY',
  folgenzahl: 93,
  seiten: [
    { seite: 'B01K0PL9AE', tag: '2026-09-28', gesehen: '2026-09-28T11:10:46Z', folgen: `${reihe(13, 23)} 25`, gemeldet: `${reihe(14, 23)} 25` },
    { seite: 'B073GDTGDK', tag: '2026-09-28', gesehen: '2026-09-28T11:11:36Z', folgen: `50 51 24 ${reihe(52, 59)}`, gemeldet: `50 51 24 ${reihe(52, 59)}` },
    { seite: 'B073GDKLVM', tag: '2026-09-28', gesehen: '2026-09-28T11:12:34Z', folgen: '83 84 85 86 87 88 89 - 90 91 92 93', gemeldet: reihe(83, 93) },
  ],
}

/** Ein Cartoon: Seine Folgen kennt nur `prime-zugeordnet.json`, in `folgen-zuordnung.json` steht der Lauf ohne Treffer. */
export const TUMBLE_LEAF: EchterTitel = {
  id: -965047,
  name: 'Tumble Leaf',
  folgenzahl: 52,
  seiten: [
    { seite: 'B0HGXRNZFF', tag: '2026-10-16', gesehen: '2026-10-16T20:00:18Z', folgen: '- '.repeat(13).trim(), gemeldet: reihe(27, 39) },
    { seite: 'B0HF32H4BV', tag: '2026-10-16', gesehen: '2026-10-16T20:00:19Z', folgen: '- '.repeat(13).trim(), gemeldet: reihe(14, 26) },
    { seite: 'B0HCJS9PZM', tag: '2026-10-16', gesehen: '2026-10-16T20:00:21Z', folgen: '- '.repeat(13).trim(), gemeldet: reihe(1, 13) },
    { seite: 'B0HHK1NNK6', tag: '2026-10-16', gesehen: '2026-10-16T20:00:24Z', folgen: '- '.repeat(13).trim(), gemeldet: reihe(40, 52) },
  ],
}

/** Die Seiten als Inhalt der beiden Dateien. Die Folgen-ASIN heißt „<Seite>-<Stelle>“; die erste nennt die Meldung, wie im echten Bestand. */
export function alsDateien(titel: readonly EchterTitel[]): { folgen: Record<string, FolgenEintrag>; zugeordnet: Record<string, SeitenEintrag> } {
  const folgen: Record<string, FolgenEintrag> = {}
  const zugeordnet: Record<string, SeitenEintrag> = {}
  for (const t of titel) {
    for (const s of t.seiten) {
      s.folgen.split(' ').filter(Boolean).forEach((f, i) => {
        const wer = f === '-' ? { grund: 'einziger-kandidat', titel: t.id } : f === 'F' ? { grund: 'titel', titel: 999999, folge: i + 1 } : { grund: 'titel', titel: t.id, folge: Number(f) }
        folgen[`primevideo:${s.seite}-${i + 1}`] = { ...wer, gesehen: s.gesehen }
      })
      if (s.gemeldet === undefined) continue
      const nummern = s.gemeldet.split(' ').map((n) => ({ unsere: n ? Number(n) : null }))
      zugeordnet[`https://www.amazon.de/dp/${s.seite}`] = { titleId: t.id, plattform: 'primevideo', seite: s.seite, asin: `${s.seite}-1`, folgen: nummern }
    }
  }
  return { folgen, zugeordnet }
}
