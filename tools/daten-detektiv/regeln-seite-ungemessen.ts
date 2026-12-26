/**
 * Seiten-Detektiv DD-58 (23.12.2026): Ein Start steht seit Tagen ohne Vorbehalt als deutsch im Kalender, aber niemand hat den Ton beim Anbieter gesehen.
 * Anlass DRAMAtical Murder: Anime2You und JustWatch nannten Deutsch, die Prime-Seite führte nur Japanisch, bemerkt hat es ein Besucher.
 * Termine mit „≈“ oder „offen“ zeigen ihren Vorbehalt und gehören DD-52. Befunde: `docs/wissen/daten-detektiv/seiten-detektiv-ungemessen.md`.
 */
import { addDays } from '../../shared/time.ts'
import { anbieterName, type Release, type Title } from '../../shared/types.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'

/** Ältere Starts führt die Prüfliste nicht mehr (`UNGEMESSEN_TAGE` in `tools/prime-faellig.mjs`). */
const TAGE_ZURUECK = 120
/** So viele Tage nach dem Start muss eine Messung da sein. */
const FRIST_TAGE = 3
const KEIN_STREAM = new Set(['disc', 'kino', 'tv'])
/** Belegarten, hinter denen eine gelesene Sprachangabe des Anbieters steht (`pipeline/bau/beleg-art.ts`); `artikel@`, `anderswo` und `netflix-eigen` gehören nicht dazu. */
const GEMESSEN = /^(hand@|katalog@|adn$|meldung$|tonspur$)/

const start = (r: Release): string => r.schedule.firstEpisodeDate ?? ''

const wegGemessen = (t: Title | undefined, platform: string): boolean =>
  (t?.streams ?? []).some((s) => s.platform === platform && GEMESSEN.test(s.dubBeleg ?? ''))

/** Die ohne Vorbehalt als deutsch geführten Stream-Starts bis `bis` und darunter die, zu denen niemand den Ton gelesen hat. */
function starts(b: Bestand, bis: string): { gestartet: Release[]; nie: Release[] } {
  const titel = new Map(b.titles.map((t) => [t.id, t]))
  const vonHand = new Set((b.handbelege ?? []).filter((h) => (h.dub === true && !h.nurArtikel) || h.kanalMessung === 'ja').map((h) => `${h.anilistId}|${h.platform}`))
  const gestartet = b.releases.filter((r) => !KEIN_STREAM.has(r.platform) && !r.widerlegt && !r.sprache && !r.schedule.estimated && Boolean(start(r)) && start(r) <= bis)
  return { gestartet, nie: gestartet.filter((r) => !vonHand.has(`${r.titleId}|${r.platform}`) && !wegGemessen(titel.get(r.titleId), r.platform)) }
}

export function startNieGemessen(b: Bestand): Regel {
  const ab = addDays(b.heute, -TAGE_ZURUECK)
  const { gestartet, nie } = starts(b, addDays(b.heute, -FRIST_TAGE))
  const jung = (r: Release): boolean => start(r) >= ab
  const treffer: Treffer[] = nie
    .filter(jung)
    .sort((a, c) => start(c).localeCompare(start(a)))
    .map((r) => ({
      schluessel: r.slug,
      text: `${r.name}, ${anbieterName(r.platform)}${r.kanal ? ` (${r.kanal})` : ''}, seit ${start(r)} als deutsch geführt: Ton beim Anbieter nie gemessen${r.platformUrl ? '' : ', Titelseite fehlt'}`,
    }))
  return regel('DD-58', 'Start als deutsch geführt, Ton nie gemessen', 'Besucher schaltet ein und hört kein Deutsch', gestartet.filter(jung).length, treffer)
}
