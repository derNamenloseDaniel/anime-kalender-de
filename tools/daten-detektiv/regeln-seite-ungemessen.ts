/**
 * Seiten-Detektiv DD-58 (23.12.2026): Ein Start steht seit Tagen ohne Vorbehalt als deutsch im Kalender, aber niemand hat den Ton beim Anbieter gesehen.
 * Anlass DRAMAtical Murder: Anime2You und JustWatch nannten Deutsch, die Prime-Seite führte nur Japanisch, bemerkt hat es ein Besucher.
 * Termine mit „≈“ oder „offen“ zeigen ihren Vorbehalt und gehören DD-52. Befunde: `docs/wissen/daten-detektiv/seiten-detektiv-ungemessen.md`.
 */
import { addDays } from '../../shared/time.ts'
import { anbieterName, type Release, type Title } from '../../shared/types.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'
import { angenommeneWege, ART_TEXT, jeAnbieterText, nachBekanntheit, teileNachMessung, type AngenommenerWeg } from '../ton-nie-gemessen.ts'

/** Ältere Starts führt die Prüfliste nicht mehr (`UNGEMESSEN_TAGE` in `tools/prime-faellig.mjs`). */
const TAGE_ZURUECK = 120
/** So viele Tage nach dem Start muss eine Messung da sein. */
const FRIST_TAGE = 3
const KEIN_STREAM = new Set(['disc', 'kino', 'tv'])
/** Belegarten, hinter denen eine gelesene Sprachangabe des Anbieters steht (`pipeline/bau/beleg-art.ts`); `artikel@`, `anderswo` und `netflix-eigen` gehören nicht dazu. */
const GEMESSEN = /^(hand@|katalog@|adn$|meldung$|tonspur$)/

const start = (r: Release): string => r.schedule.firstEpisodeDate ?? ''
const titelName = (t: Title): string => t.titleDe ?? t.titleEn ?? t.titleRomaji ?? String(t.id)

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

/** Starts vor dem Zeitraum von DD-58, nie gemessen; was schon als angenommener Weg zählt, nicht noch einmal. */
function alteStarts(b: Bestand, wege: readonly AngenommenerWeg[]): Treffer[] {
  const alsWeg = new Set(wege.map((w) => `${w.t.id}|${w.platform}`))
  return starts(b, addDays(b.heute, -TAGE_ZURUECK - 1))
    .nie.filter((r) => !alsWeg.has(`${r.titleId}|${r.platform}`))
    .sort((a, c) => start(c).localeCompare(start(a)))
    .map((r) => ({ schluessel: r.slug, text: `${r.name}, ${anbieterName(r.platform)}: Start ${start(r)} als deutsch geführt, Ton nie gemessen` }))
}

/**
 * DD-63 (26.12.2026), der ganze Bestand ohne Altersgrenze: angenommenes Deutsch an einer nie gelesenen Seite (`ton-nie-gemessen.ts`), dazu die
 * Starts, die DD-58 nicht mehr prüft. Nur Messung (`MESSUNG`): Der Altbestand steht täglich mit Zahl im Sammel-Issue und meldet nichts neu.
 */
export function tonNurAngenommen(b: Bestand): Regel {
  const wege = angenommeneWege([...b.titles, ...b.cartoons])
  const { nie, nein } = teileNachMessung(wege, b.handbelege ?? [], b.primeMeldungen)
  const offen = [...nie].sort(nachBekanntheit)
  const alt = alteStarts(b, wege)
  const treffer: Treffer[] = [
    ...offen.map((w) => ({ schluessel: `${w.t.id}|${w.anbieter}|${w.url}`, text: `${titelName(w.t)}, ${w.anbieter}: Deutsch ${ART_TEXT[w.art] ?? w.art}, Seite nie gemessen`, ort: w.url })),
    ...alt,
  ]
  const je = jeAnbieterText(offen.map((w) => w.anbieter)) || '–'
  const art = jeAnbieterText(offen.map((w) => w.art)) || '–'
  const namen = nein.length ? ` (${nein.map((w) => `${titelName(w.t)} ${w.t.id}`).join(', ')})` : ''
  const hinweis = `je Anbieter: ${je}; je Art: ${art}; alte Starts ${alt.length}; Seite gelesen ohne Deutsch, Weg behauptet es: ${nein.length}${namen}`
  return { ...regel('DD-63', 'Deutsch nur angenommen, Seite nie gemessen (ganzer Bestand)', 'Besucher schaltet ein und hört kein Deutsch', wege.length, treffer), hinweis }
}
