/** Die YouTube-Adressen, die von Hand in den Bau kommen: `data/watch-links.yaml` (`streams`) und `data/verweise-von-hand.yaml`. */
import { loadWatchLinks } from './curated.ts'
import { leseVerweiseVonHand } from './verweise-von-hand.ts'

export function handYoutubeAdressen(): Set<string> {
  const adressen = new Set<string>()
  for (const e of loadWatchLinks())
    for (const s of e.streams ?? []) if (s.platform === 'youtube' && s.url) adressen.add(s.url)
  for (const e of leseVerweiseVonHand()) if (e.platform === 'youtube' && e.url) adressen.add(e.url)
  return adressen
}
