import { readJson, log } from '../lib/util.ts'
import { type Title } from '../../shared/types.ts'
import { blockJeFolge, fremdeFolge, namensverzeichnis, type SerieMitFolgen } from '../lib/cr-fremde-serie.ts'
import { type JwEintrag } from './11-2-2-wege-ohne-weg.ts'
import { ohneSerienDisc } from './11-2-11-serien-disc.ts'

/**
 * **JustWatch-Angebote, deren Crunchyroll-Adresse eine Folge eines anderen Titels öffnet, fallen weg** (23.12.2026): JustWatch führt an „Steins;Gate“
 * die erste Folge von „Steins;Gate 0“ (`watch/GK9U35DG2`). In welchem Block eine Folge steht, sagt der gespeicherte Crunchyroll-Abruf.
 */
export function ohneFremdeFolgen(jw: Record<string, JwEintrag>, titles: ReadonlyMap<number, Title>, serien: readonly SerieMitFolgen[]): Record<string, JwEintrag> {
  const block = blockJeFolge(serien)
  const namen = namensverzeichnis(titles.values())
  const funde: string[] = []
  const aus: Record<string, JwEintrag> = { ...jw }
  for (const title of titles.values()) {
    const e = jw[String(title.id)]
    if (!e?.angebote) continue
    const angebote = e.angebote.filter((a) => {
      const fremd = fremdeFolge(a.url, title, block, namen)
      if (fremd) funde.push(`${title.id} ${a.url} (Titel ${fremd.id})`)
      return !fremd
    })
    if (angebote.length < e.angebote.length) aus[String(title.id)] = { ...e, angebote }
  }
  if (funde.length) log(`${funde.length} JustWatch-Angebot(e) verworfen, die Folge gehört einem anderen Titel: ${funde.join('; ')}`)
  return aus
}

/** Der gespeicherte JustWatch-Befund ohne diese Angebote und ohne die Disc der Serie an Folgestaffeln (`ohneSerienDisc`); alle Runden, die daraus Wege anlegen, lesen ihn hierüber. */
export function jwBefund(titles: ReadonlyMap<number, Title>): Record<string, JwEintrag> {
  const befund = ohneFremdeFolgen(
    readJson<Record<string, JwEintrag>>('data/justwatch-audio.json', {}),
    titles,
    readJson<{ serien?: SerieMitFolgen[] }>('data/crunchyroll-dub.json', {}).serien ?? [],
  )
  return ohneSerienDisc(befund, titles)
}
