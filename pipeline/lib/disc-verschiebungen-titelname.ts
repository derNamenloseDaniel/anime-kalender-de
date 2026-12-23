/**
 * Disc-Verschiebungen über den Titelnamen: Die Tabellenzeile heißt wie der Anime („Digimon Adventure 02 (Komplettbox)“, „Kill Blue –
 * Vol. 1“), unser Eintrag anders („Digimon 02“, „Kill Blue“). Greift erst, wenn Name, Staffel und Teil nichts finden
 * (`disc-verschiebungen.ts`), und nur eindeutig: Zeile ohne Band und Klammer gleich einem Titelnamen (de/en/romaji), genau eine Disc
 * dieses Titels am alten Tag der Zeile, Band, Box, Staffel und Teil passend. Sonst keine Zuordnung; Mehrdeutiges wird gemeldet.
 */
import type { Release, Title } from '../../shared/types.ts'
import { log } from './util.ts'

type Zaehlung = Map<string, number>

/** „vol. 2“, „box 9“, „staffel 3“, „teil 2“ eines `discSchluessel()`, je Art eine Nummer. */
const ZAEHLER = /\b(vol\.?|volume|band|box|staffel|season|teil|part|cour) ?(\d+)\b/g
const ART: Record<string, string> = { vol: 'band', volume: 'band', band: 'band', box: 'box', staffel: 'staffel', season: 'staffel', teil: 'teil', part: 'teil', cour: 'teil' }
const BAND_AM_ENDE = / (?:vol\.?|volume|band) ?\d+$/

function zaehlung(schluessel: string): Zaehlung {
  return new Map([...schluessel.matchAll(ZAEHLER)].map((m) => [ART[m[1]!.replace('.', '')]!, Number(m[2])]))
}

/**
 * Trägt die Disc eine Zählung, muss die Zeile dieselbe tragen („Vol. 9“ trifft nie „Box 9“, Vol. 1 nie Vol. 2). Eine Disc ohne jede Zählung
 * steht höchstens für den ersten Band oder die erste Box, Staffel, den ersten Teil einer Zeile.
 */
export function zaehlungPasst(zeile: string, disc: string): boolean {
  const z = zaehlung(zeile)
  const d = zaehlung(disc)
  if (!d.size) return [...z.values()].every((n) => n === 1)
  return d.size === z.size && [...d].every(([art, n]) => z.get(art) === n)
}

export interface TitelnamenZuordnung<K> {
  ketten: Map<Release, K[]>
  /** Zeilennamen, die auf mehrere Discs oder mit anderen Zeilen auf dieselbe Disc passen. */
  mehrdeutig: string[]
}

/** Titelname (Vergleichsform) → Kennungen der Titel, die ihn tragen. */
function namenIndex(titel: Iterable<Title>, schluessel: (name: string) => string): Map<string, Set<number>> {
  const index = new Map<string, Set<number>>()
  for (const t of titel)
    for (const n of [t.titleDe, t.titleEn, t.titleRomaji]) {
      const k = n && schluessel(n)
      if (k) index.set(k, (index.get(k) ?? new Set()).add(t.id))
    }
  return index
}

/**
 * Ordnet Zeilen, die keine Disc beim Namen nennt, über den Titelnamen zu. `versorgt` sind die Discs, die schon eine Kette haben;
 * `nachName` die Ketten je `discSchluessel` der Zeile.
 */
export function titelnamenZuordnung<K extends { alt: string }>(
  discs: Release[],
  titel: Map<number, Title>,
  nachName: Map<string, K[]>,
  versorgt: Set<Release>,
  schluessel: (name: string) => string,
): TitelnamenZuordnung<K> {
  /* Nur Titel mit Disc: die anderen können nichts treffen, und der Index bleibt klein. */
  const namen = namenIndex(discs.flatMap((r) => titel.get(r.titleId) ?? []), schluessel)
  const eigene = new Set(discs.map((r) => schluessel(r.name)))
  const jeDisc = new Map<Release, { zeile: string; kette: K[] }[]>()
  const mehrdeutig = new Set<string>()
  for (const [zeile, kette] of nachName) {
    const ids = namen.get(zeile.replace(BAND_AM_ENDE, ''))
    if (!ids || eigene.has(zeile)) continue
    const amTag = discs.filter((r) => ids.has(r.titleId) && kette.some((g) => g.alt === r.schedule.firstEpisodeDate))
    const passend = amTag.filter((r) => !versorgt.has(r) && zaehlungPasst(zeile, schluessel(r.name)))
    if (!passend.length) continue
    if (amTag.length > 1) mehrdeutig.add(zeile)
    else jeDisc.set(passend[0]!, [...(jeDisc.get(passend[0]!) ?? []), { zeile, kette }])
  }
  const ketten = new Map<Release, K[]>()
  for (const [r, treffer] of jeDisc) {
    if (treffer.length === 1) ketten.set(r, treffer[0]!.kette)
    else for (const t of treffer) mehrdeutig.add(t.zeile)
  }
  return { ketten, mehrdeutig: [...mehrdeutig] }
}

/** Die Ketten der Zuordnung; Mehrdeutiges steht als gezählte Zeile im Protokoll des Baus. */
export function titelnamenKetten<K extends { alt: string }>(...args: Parameters<typeof titelnamenZuordnung<K>>): Map<Release, K[]> {
  const { ketten, mehrdeutig } = titelnamenZuordnung<K>(...args)
  if (mehrdeutig.length) log(`${mehrdeutig.length} Disc-Verschiebungen über den Titelnamen mehrdeutig, nicht zugeordnet: ${mehrdeutig.join(' | ')}`)
  return ketten
}
