/**
 * Seiten-Detektiv, DD-51: Eine Karte behauptet „Staffelstart“, „Staffelfinale“ oder „Erstveröffentlichung“, obwohl ein anderer Anbieter dieselbe
 * Folge vorher belegt auf Deutsch führt (Oshi no Ko: Joyn ab 26.12.2026, Crunchyroll führt 1–11 seit Jahren). Gelesen wird die Marke der echten
 * Kachel (`kartenArt`) und die am Termin (Newsletter). Befunde: `docs/wissen/daten-detektiv/seiten-detektiv-wiederholung.md`.
 */
import { addDays } from '../../shared/time.ts'
import type { Release, ReleaseEvent } from '../../shared/types.ts'
import { istFrueherBelegt } from '../../shared/wiederholung.ts'
import { kartenArt } from '../../web/src/lib/kachel-folgen.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import type { SeitenBestand as Bestand } from './seite-hilfen.ts'

/** So weit zurück liegende Karten werden mitgelesen. */
const TAGE_ZURUECK = 90

/** Die Behauptung der Karte oder der Marke am Termin, sonst `undefined`. */
function behauptung(e: ReleaseEvent, releaseBySlug: Map<string, Release>): string | undefined {
  const art = kartenArt([e], { releaseBySlug })
  if (art === 'start' || e.staffelstart) return 'Staffelstart'
  if (art === 'finale' || e.staffelfinale) return 'Staffelfinale'
  return art === 'erstausgabe' ? 'Erstveröffentlichung' : undefined
}

export function startTrotzFruehererFassung(b: Bestand): Regel {
  const releaseBySlug = new Map(b.releases.map((r) => [r.slug, r]))
  const jeTitel = new Map<number, Release[]>()
  for (const r of b.releases) (jeTitel.get(r.titleId) ?? jeTitel.set(r.titleId, []).get(r.titleId)!).push(r)
  const titel = new Map(b.titles.map((t) => [t.id, t]))
  const ab = addDays(b.heute, -TAGE_ZURUECK)
  const treffer: Treffer[] = []
  let geprueft = 0
  for (const e of b.events) {
    if (e.date < ab) continue
    const was = behauptung(e, releaseBySlug)
    const t = titel.get(e.titleId)
    if (!was || !t) continue
    geprueft++
    if (istFrueherBelegt(e, t, jeTitel.get(e.titleId) ?? [])) {
      treffer.push({ schluessel: e.id, text: `${e.name}: ${e.platform} zeigt am ${e.date} „${was}“ (Folge ${e.episode}), ein anderer Anbieter führt sie schon vorher auf Deutsch`, ort: `/r/${e.releaseSlug}/` })
    }
  }
  return regel('DD-51', '„Staffelstart“ trotz früherer deutscher Fassung bei einem anderen Anbieter', 'Besucher hält eine Wiederholung für die neue deutsche Staffel', geprueft, treffer)
}
