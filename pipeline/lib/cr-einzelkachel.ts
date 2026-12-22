import type { Release, Title } from '../../shared/types.ts'
import { nachBerlin } from './crunchyroll-termine.ts'
import type { CrSerie } from './crunchyroll-dub.ts'

/** Der Folgenbereich, der an einem Tag deutsch erschien: `von`–`bis` in Staffelzählung. */
export interface TagesStapel {
  von: number
  bis: number
}

/** Hat die Phase 06 aus einer einzelnen Kachel „1 Folge“ gemacht, obwohl der Titel mehrere hat? */
export function istEinzelkachelMitMehrFolgen(r: Release, title: Pick<Title, 'episodes'> | undefined): boolean {
  return r.slug.startsWith('cr-') && r.releaseType === 'batch' && !r.dateMeaning && r.schedule.episodeCount === 1 && !r.schedule.firstEpisodeNumber && (title?.episodes ?? 0) > 1
}

/**
 * Die Folgen, die laut Crunchyrolls deutschem Katalog am Tag der Kachel erschienen: nur aus dem **einen** Block, dessen Länge die Folgenzahl des
 * Titels ist (Fruits Basket: Staffel 2 mit 25 und die finale mit 13 Folgen kamen am selben Tag), nur lückenlos und bis zur letzten Folge
 * (die Kachel eines Abwurfs nennt die letzte). Sonst nichts: dann bleibt es bei der einen Folge.
 */
export function tagesStapel(serie: Pick<CrSerie, 'staffeln'>, tag: string, folgen: number): TagesStapel | undefined {
  const bloecke = (serie.staffeln ?? []).filter((s) => s.folgen === folgen && s.deutscheFolgen?.length === folgen)
  if (bloecke.length !== 1) return undefined
  const nummern = bloecke[0]!.deutscheFolgen!
    .filter((f) => f.verfuegbarAb && nachBerlin(f.verfuegbarAb)?.datum === tag)
    .map((f) => f.nummer ?? 0)
    .sort((a, b) => a - b)
  const von = nummern[0] ?? 0
  if (von < 1 || nummern.length < 2 || nummern.some((n, i) => n !== von + i) || nummern.at(-1) !== folgen) return undefined
  return { von, bis: folgen }
}

/**
 * **Eine Kachel ist nicht eine Folge** (Issue 7759, DD-27): Der Kalender zeigt bei einem Abwurf nur die letzte Folge (Elainas Reise, 10.06.2026,
 * Folge 12), `06-cr-simuldubs.ts` schrieb dafür fest „1 Folge“, und „gesehen bis“ zählte nichts. Der Katalog nennt die Folgen des Tages.
 * Liefert die Kennungen der berichtigten Releases.
 */
export function berichtigeEinzelkacheln(releases: Release[], titles: ReadonlyMap<number, Title>, serien: ReadonlyMap<string, CrSerie>): string[] {
  const berichtigt: string[] = []
  for (const r of releases) {
    const title = titles.get(r.titleId)
    if (!istEinzelkachelMitMehrFolgen(r, title)) continue
    const serie = serien.get(r.slug.slice('cr-'.length))
    const stapel = serie && tagesStapel(serie, r.schedule.firstEpisodeDate, title!.episodes!)
    if (!stapel) continue
    const zweiterTeil = stapel.von > 1
    r.schedule = { ...r.schedule, episodeCount: stapel.bis - stapel.von + 1, ...(zweiterTeil ? { firstEpisodeNumber: stapel.von } : {}) }
    r.herkunft = `Crunchyroll zeigt im Kalender nur die letzte Folge; laut deutschem Katalog kamen an diesem Tag die Folgen ${stapel.von}–${stapel.bis}${zweiterTeil ? ' (zweiter Teil der Staffel)' : ''}.`
    berichtigt.push(r.slug)
  }
  return berichtigt
}
