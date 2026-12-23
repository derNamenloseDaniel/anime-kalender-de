/**
 * Seiten-Detektiv DD-52 (23.12.2026): Ein Termin, der seit mehr als 24 Stunden fällig ist und noch „≈“ (`estimated`) oder „offen“ (`sprache`) trägt, muss
 * bestätigt oder widerlegt werden, ohne dass ein Besucher ihn meldet. Ohne TV, ohne ausgebliebene Termine. Je Fund: Titel, Anbieter, Tage überfällig und was fehlt.
 * Befunde: `docs/wissen/daten-detektiv/seiten-detektiv-faellig.md`.
 */
import { addDays, berlinToUtc } from '../../shared/time.ts'
import { istAusgeblieben } from '../../shared/termin-zustand.ts'
import { anbieterName, type Release, type ReleaseEvent } from '../../shared/types.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import { jetztVon, tagUndUhr, type SeitenBestand as Bestand } from './seite-hilfen.ts'

/** Ein Termin ist überfällig, wenn er so lange (in Millisekunden) zurückliegt. */
const FRIST_MS = 24 * 3600 * 1000

const fehlt = (e: ReleaseEvent): string => {
  if (e.sprache) return 'ein Beleg zur deutschen Tonspur beim Anbieter'
  if (e.platform === 'disc') return 'ein Händlerbeleg zum Erscheinungstag'
  const sperre = e.platform === 'primevideo' ? ' (Prime sperrt Abrufe: Prüfliste der Erweiterung)' : ''
  if (e.releaseType === 'weekly') return `eine Sichtung der Folge mit deutschem Ton beim Anbieter${sperre}`
  return `ein Beleg, dass der Titel am Starttag beim Anbieter war${sperre}`
}

/** Tage zwischen dem Termintag und heute (Berlin). */
function tageSeit(tag: string, heute: string): number {
  let n = 0
  while (addDays(tag, n) < heute) n++
  return n
}

export function faelligUnbestaetigt(b: Bestand): Regel {
  const jetzt = jetztVon(b)
  const { heute } = tagUndUhr(jetzt)
  const releases = new Map<string, Release>(b.releases.map((r) => [r.slug, r]))
  const geprueft = b.events.filter((e) => e.platform !== 'tv' && !istAusgeblieben(e) && jetzt.getTime() - berlinToUtc(e.date, e.time ?? '00:00').getTime() > FRIST_MS)
  const treffer: Treffer[] = geprueft
    .filter((e) => e.estimated || e.sprache)
    .sort((a, b) => b.date.localeCompare(a.date))
    .map((e) => {
      const kanal = releases.get(e.releaseSlug)?.kanal
      const anbieter = `${anbieterName(e.platform)}${kanal ? ` (${kanal})` : ''}`
      const folge = e.episode === undefined ? '' : ` Folge ${e.episode}`
      return {
        schluessel: `${e.releaseSlug}|${e.date}|${e.episode ?? ''}`,
        text: `${e.name}${folge}, ${anbieter}, ${e.date}: ${tageSeit(e.date, heute)} Tage überfällig, ${e.sprache ? '„offen“' : '„≈“'}; fehlt ${fehlt(e)}`,
      }
    })
  return regel('DD-52', 'Fällige Termine noch „≈“ oder „offen“', 'Besucher sieht „≈“ oder „offen“ an einem Termin, der längst vorbei ist', geprueft.length, treffer)
}
