/**
 * **Ein Start je Titel, Anbieter und Kanal** (Issue 8049 E: „Gunslinger Girl: Il Teatrino“ stand am 17.12. und am 21.12. neu bei Aniverse).
 * Ein „ab sofort“-Artikel trägt nur seinen Veröffentlichungstag als geschätztes Datum. Nennt ein anderer Termin für denselben Start
 * einen belegten Tag davor, entfällt der geschätzte; sein Artikel bleibt als Quelle.
 */
import { PLATFORMS, type Release } from '../../shared/types.ts'
import { hatKeineEigeneSeite } from '../../shared/kanal-anbieter.ts'
import { zusammengelegteTermine } from '../lib/news-verlauf.ts'
import { log } from '../lib/util.ts'

/** Älter ist der belegte Tag höchstens so weit, sonst kann es ein zweiter Zugang sein. */
export const DOPPELSTART_TAGE = 14

/* Aniverse ohne Adresse heißt hier noch `platform: aniverse`, erst der Abschluss macht daraus den Prime-Kanal (`aniverse-wird-kanal.ts`, gleiche Bedingung). */
const zugang = (r: Release): string => (hatKeineEigeneSeite(r.platform) && !r.platformUrl ? `primevideo|${PLATFORMS[r.platform].name}` : `${r.platform}|${r.kanal ?? ''}`)

const schluessel = (r: Release): string => `${r.titleId}|${zugang(r)}|${r.schedule.firstEpisodeNumber ?? 1}`

const einmaligImStream = (r: Release): boolean => r.releaseType === 'batch' && r.platform !== 'disc' && r.platform !== 'tv'

/** Der belegte Termin, der den geschätzten `r` ersetzt. */
function belegterZwilling(r: Release, releases: Release[]): Release | undefined {
  const tag = Date.parse(r.schedule.firstEpisodeDate)
  return releases.find((o) => {
    if (o === r || o.schedule.estimated || !einmaligImStream(o) || schluessel(o) !== schluessel(r)) return false
    const abstand = (tag - Date.parse(o.schedule.firstEpisodeDate)) / 864e5
    return abstand >= 0 && abstand <= DOPPELSTART_TAGE
  })
}

/** Nimmt die geschätzten Doppelstarts aus `releases` (in place) und gibt sie zurück. */
export function stelleGeschaetzteDoppelstartsEin(releases: Release[]): Release[] {
  const entfernt: Release[] = []
  for (let i = releases.length - 1; i >= 0; i--) {
    const r = releases[i]!
    if (!r.automatisch || !r.schedule.estimated || !einmaligImStream(r)) continue
    const bleibt = belegterZwilling(r, releases)
    if (!bleibt) continue
    bleibt.sources = [...new Set([...bleibt.sources, ...r.sources])]
    zusammengelegteTermine.add(r.slug)
    entfernt.push(...releases.splice(i, 1))
  }
  if (entfernt.length) log(`${entfernt.length} geschätzte Doppelstarts entfallen, ein Termin nennt den Tag: ${entfernt.map((r) => r.slug).join(', ')}`)
  return entfernt
}
