import { istKeineTitelseite } from './11-7-wege-aus-terminen.ts'
import { type AdnData, type AdnShow } from '../lib/adn.ts'
import { normSchluessel } from '../lib/util.ts'
import { ADN_CALENDAR_URL, adnKatalogUrl } from '../lib/adn-quellen.ts'
import { type Release, type Title } from '../../shared/types.ts'

const SERIE_IN_ADRESSE = /\/de\/video\/(\d+)(?:[-/?#]|$)/

const SERIE_IN_QUELLE = /^https:\/\/gw\.api\.animationdigitalnetwork\.com\/(?:video\/)?show\/(\d+)$/

/** Die ADN-Serienkennung aus Adresse (`…/de/video/1423-eighty-six`) oder Quelle (`…/show/1423`) eines kuratierten Termins; nennen sie verschiedene, gilt keine. */
function serienKennung(release: Release): number | undefined {
  const treffer = [SERIE_IN_ADRESSE.exec(release.platformUrl ?? ''), ...(release.sources ?? []).map((u) => SERIE_IN_QUELLE.exec(u))]
  const kennungen = new Set(treffer.flatMap((t) => (t ? [Number(t[1])] : [])))
  return kennungen.size === 1 ? [...kennungen][0] : undefined
}

/** Nennt der Termin keine Staffel, ist die erste gemeint, wenn der Titel heißt wie die Serie (Folgestaffeln heißen anders). */
function ersteStaffelBeiGleichemNamen(titel: Title, show: AdnShow): string | undefined {
  const serie = new Set([show.title, show.originalTitle].flatMap((n) => (n ? [normSchluessel(n)] : [])))
  return [titel.titleDe, titel.titleEn, titel.titleRomaji].some((n) => n && serie.has(normSchluessel(n))) ? '1' : undefined
}

/** Die ADN-Staffel des Termins: `?s=N` in der Adresse, sonst `-sN-` im Slug (`adn-1423-s1-20261008-116589`); fehlt beides, gibt es keinen Schluss. */
function staffelDesTermins(release: Release): string | undefined {
  const ausAdresse = /[?&]s=(\d+)/.exec(release.platformUrl ?? '')
  const ausSlug = /^adn-\d+-s(\d+)-/.exec(release.slug)
  return (ausAdresse ?? ausSlug)?.[1]
}

/**
 * **Ein kuratierter ADN-Termin, den ADNs Kalender am selben Tag mit `vde` führt, belegt die Synchro seines Titels** (14.10.2026, 86 EIGHTY-SIX).
 * `ergaenzeAdnTitelAusDaten` baut zu einer Serie, deren Name einem kuratierten Termin gleicht, weder Termin noch Weg (Vorrang des Handeintrags); der Weg kam
 * dann erst als „Weg aus einem Termin“ ohne Tonurteil (`11-7-wege-aus-terminen.ts`), obwohl `vde` an allen 23 Folgen im eigenen Archiv steht.
 * Hier bekommt der Titel den ADN-Weg mit `dub: true`: nur wenn eine Folge **derselben ADN-Staffel** (die Kennung ist ein Franchise) mit `vde` auf den Starttag des Termins fällt und dieser Tag nicht in der
 * Zukunft liegt (ein angekündigter Termin ist keine verfügbare Fassung) — so wie bei den ADN-eigenen Terminen. Ein vorhandener ADN-Weg bleibt unberührt.
 *
 * **Ohne Staffel am Termin entsteht hier kein Weg** (23.12.2026): Händler- und Kanal-Links gehen nur an Titel ohne Weg (Angel Beats! verlor Videobuster).
 * Der Termin bekommt ADNs Folgenliste als Quelle; den Weg legt `11-7-wege-aus-terminen.ts` wie bisher zuletzt an, dann mit `dub: true`.
 * Gibt zurück, wie viele Termine belegt sind.
 */
export function belegeTonKuratierterAdnTermine(releases: Release[], titles: Map<number, Title>, shows: AdnShow[], heute: string): number {
  let belegt = 0
  for (const release of releases) {
    const titel = titles.get(release.titleId)
    const kennung = serienKennung(release)
    const tag = release.schedule.firstEpisodeDate
    if (release.platform !== 'adn' || !titel || kennung === undefined || tag > heute) continue
    const show = shows.find((s) => s.showId === kennung)
    const genannt = staffelDesTermins(release)
    const staffel = genannt ?? (show && ersteStaffelBeiGleichemNamen(titel, show))
    if (!staffel || !show?.episodes.some((e) => e.date === tag && e.season === staffel)) continue
    if (!genannt) {
      release.sources = [...(release.sources ?? []), show.fromCatalog ? adnKatalogUrl(kennung) : ADN_CALENDAR_URL]
      belegt++
      continue
    }
    if (titel.streams.some((s) => s.platform === 'adn')) continue
    const url = release.platformUrl && !istKeineTitelseite(release.platformUrl) ? release.platformUrl : show.url
    titel.streams.push({ platform: 'adn', url, dub: true })
    belegt++
  }
  return belegt
}

/** Die Serien aus Kalender und Katalog, der Kalender gewinnt (wie in `ergaenzeAdnTitelAusDaten`). */
export function adnShowsAusKalenderUndKatalog(kalender: AdnData, katalog: AdnData): AdnShow[] {
  const imKalender = new Set(kalender.shows.map((s) => s.showId))
  return [...kalender.shows, ...katalog.shows.filter((s) => !imKalender.has(s.showId))]
}
