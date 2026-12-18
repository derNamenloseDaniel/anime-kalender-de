/** Die YouTube-Adressen, die von Hand in den Bau kommen: `data/watch-links.yaml` (`streams`) und `data/verweise-von-hand.yaml`. */
import { loadWatchLinks } from './curated.ts'
import { leseVerweiseVonHand } from './verweise-von-hand.ts'

/** Dieselben Wege mit der Titelkennung; der Sammler (`pipeline/check-youtube.mjs`) schreibt sie in den Befund. */
export function handYoutubeWege(): { id: number; url: string }[] {
  const wege: { id: number; url: string }[] = []
  for (const e of loadWatchLinks())
    for (const s of e.streams ?? []) if (s.platform === 'youtube' && s.url) wege.push({ id: e.anilistId, url: s.url })
  for (const e of leseVerweiseVonHand()) if (e.platform === 'youtube' && e.url) wege.push({ id: e.anilistId ?? 0, url: e.url })
  return wege
}

export function handYoutubeAdressen(): Set<string> {
  return new Set(handYoutubeWege().map((w) => w.url))
}
