/**
 * **Ein Start je Titel, Anbieter und Kanal** (Issue 8049 E: „Gunslinger Girl: Il Teatrino“ stand am 17.12. und am 21.12. neu bei Aniverse).
 * Ein „ab sofort“-Artikel trägt nur seinen Veröffentlichungstag als geschätztes Datum. Nennt ein anderer Termin für denselben Start
 * einen belegten Tag davor, entfällt der geschätzte; sein Artikel bleibt als Quelle.
 *
 * **Melden zwei Artikel denselben Start am selben Tag, bleibt der Termin mit dem genaueren Anbieter** (28.12.2026, Trinity Blood: am 31.12. einmal
 * „neu bei Prime Video“ und einmal „neu bei Aniverse“ im Kalender-Abo): der Handtermin, sonst der bei Aniverse.
 */
import { PLATFORMS, type Release } from '../../shared/types.ts'
import { hatKeineEigeneSeite } from '../../shared/kanal-anbieter.ts'
import { KEIN_STREAMING_FILM } from '../../shared/logic.ts'
import { zusammengelegteTermine } from '../lib/news-verlauf.ts'
import { log } from '../lib/util.ts'

/** Älter ist der belegte Tag höchstens so weit, sonst kann es ein zweiter Zugang sein. */
export const DOPPELSTART_TAGE = 14

/* Aniverse ohne Adresse heißt hier noch `platform: aniverse`, erst der Abschluss macht daraus den Prime-Kanal (`aniverse-wird-kanal.ts`, gleiche Bedingung). */
const zugang = (r: Release): string => (hatKeineEigeneSeite(r.platform) && !r.platformUrl ? `primevideo|${PLATFORMS[r.platform].name}` : `${r.platform}|${r.kanal ?? ''}`)

const schluessel = (r: Release): string => `${r.titleId}|${zugang(r)}|${r.schedule.firstEpisodeNumber ?? 1}`

const einmaligImStream = (r: Release): boolean => (r.releaseType === 'batch' || r.releaseType === 'movie') && !KEIN_STREAMING_FILM.has(r.platform)

/** Der belegte Termin, der den geschätzten `r` ersetzt. */
function belegterZwilling(r: Release, releases: Release[]): Release | undefined {
  const tag = Date.parse(r.schedule.firstEpisodeDate)
  return releases.find((o) => {
    if (o === r || o.schedule.estimated || !einmaligImStream(o) || schluessel(o) !== schluessel(r)) return false
    const abstand = (tag - Date.parse(o.schedule.firstEpisodeDate)) / 864e5
    return abstand >= 0 && abstand <= DOPPELSTART_TAGE
  })
}

/** Derselbe Start am selben Tag unter dem anderen Namen des Zugangs („Prime Video“ mit Kanal gegen „Aniverse“), genauer benannt als `r`. */
function genauererZwilling(r: Release, releases: Release[]): Release | undefined {
  return releases.find(
    (o) =>
      o.platform !== r.platform && !o.schedule.estimated && o.schedule.firstEpisodeDate === r.schedule.firstEpisodeDate &&
      (!o.automatisch || hatKeineEigeneSeite(o.platform)) && einmaligImStream(o) && schluessel(o) === schluessel(r),
  )
}

/** Nimmt die geschätzten und die ungenauer benannten Doppelstarts aus `releases` (in place) und gibt sie zurück. */
export function stelleGeschaetzteDoppelstartsEin(releases: Release[]): Release[] {
  const entfernt: Release[] = []
  for (let i = releases.length - 1; i >= 0; i--) {
    const r = releases[i]!
    if (!r.automatisch || !einmaligImStream(r)) continue
    const bleibt = r.schedule.estimated ? belegterZwilling(r, releases) : genauererZwilling(r, releases)
    if (!bleibt) continue
    bleibt.sources = [...new Set([...bleibt.sources, ...r.sources])]
    zusammengelegteTermine.add(r.slug)
    entfernt.push(...releases.splice(i, 1))
  }
  if (entfernt.length) log(`${entfernt.length} Doppelstarts entfallen, ein anderer Termin nennt Tag und Anbieter: ${entfernt.map((r) => r.slug).join(', ')}`)
  return entfernt
}
