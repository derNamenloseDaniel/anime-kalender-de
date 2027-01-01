/**
 * Die Wege der Cartoons auf die Staffeln verteilen (11.10.2026, Teil 2 von 3). Regel und Begründung in `lib/cartoon-wege.ts`.
 * Nur Titel mit mindestens zwei belegten Staffeln: was auf der Prüfliste steht (`bau/cartoon-staffeln.ts`), behält den Weg ganz.
 */
import { log } from '../lib/util.ts'
import { istAmazonKanal } from '../lib/amazon-kanal-name.ts'
import { jwTonAnbieter, plattformVon } from '../lib/cartoons.ts'
import { nurGefuehrteStaffeln, staffelBereiche, verteileWeg } from '../lib/cartoon-wege.ts'
import type { Staffel } from '../lib/jw-staffeln.ts'
import type { StreamLink, Title } from '../../shared/types.ts'

type Befund = { geprueftAm?: string; staffeln?: Staffel[] }

/** Meint JustWatchs Anbietername diesen Weg? Ein Kanal-Weg hört nur auf seinen Kanal; dem Anbieter selbst zählt auch sein Kanal (JustWatch nennt den Ton bei RTL+ nur dort). */
const nennt = (name: string, weg: StreamLink): boolean => (weg.kanal ? istAmazonKanal(name, weg.kanal) : plattformVon(name) === weg.platform)

/**
 * Das Datum des Befunds, wenn JustWatch für diese Staffel deutschen Ton bei diesem Anbieter nennt. JustWatchs Staffelnummern
 * gelten nur, wo auch die Staffeln von JustWatch stammen (`staffelnQuelle`): bei TMDB-Staffeln wäre es dieselbe Verwechslung
 * wie bei den Mehrteilern (95,5 %, `lib/jw-vertrauen.ts`).
 */
function jwStandJeStaffel(t: Title, befund: Befund | undefined, weg: StreamLink): (nr: number) => string | undefined {
  if (t.staffelnQuelle !== 'justwatch' || !befund?.geprueftAm) return () => undefined
  return (nr) => {
    return jwTonAnbieter(befund.staffeln?.find((s) => s.nr === nr)?.angebote).some((name) => nennt(name, weg)) ? befund.geprueftAm : undefined
  }
}

export function verteileWege(titel: Title[], jw: Record<string, Befund>, ungeprueft: Set<number>): void {
  let titelAnzahl = 0
  let wege = 0
  for (const t of titel) {
    if (!t.staffeln || t.staffeln.length < 2 || ungeprueft.has(t.id)) continue
    const bereiche = staffelBereiche(t.staffeln)
    const vorher = t.streams.length
    t.streams = t.streams.flatMap((s) => {
      const teile = verteileWeg(s, bereiche, jwStandJeStaffel(t, jw[String(t.id)], s))
      if (teile.length > 1) wege++
      return nurGefuehrteStaffeln(teile, bereiche, fehltBeimAnbieter(t, jw, s))
    })
    if (t.streams.length !== vorher) titelAnzahl++
  }
  log(`Cartoon-Wege: ${wege} Wege von ${titelAnzahl} Titeln auf Staffeln verteilt`)
}

/**
 * Führt der Anbieter diese Staffel nach JustWatch nicht? Nur ein Ja, wenn JustWatch ihn bei einer anderen Staffel nennt: Kennt JustWatch ihn für
 * den Titel gar nicht, sagt das Schweigen nichts. Gegen 48 gemeldete Seiten geprüft (01.01.2027): Von 65 Staffeln, die JustWatch beim Anbieter
 * auslässt, fehlten 64 auch in der Meldung; die eine (Danger Mouse 1981, Staffel 5) behält ihren Weg, sobald ihre Meldung zugeordnet ist.
 */
function fehltBeimAnbieter(t: Title, jw: Record<string, Befund>, weg: StreamLink): (nr: number) => boolean {
  if (t.staffelnQuelle !== 'justwatch') return () => false
  /* Die Amazon-Seite führt auch Staffeln, die es dort nur über einen Kanal gibt (Sylvanian Families: Staffel 1 und 3 bei RTL+ Max). */
  const amazon = weg.platform === 'primevideo' && !weg.kanal
  const fuehrt = new Map((jw[t.id]?.staffeln ?? []).map((s) => [s.nr, (s.angebote ?? []).some((a) => nennt(a.anbieter, weg) || (amazon && /amazon/i.test(a.anbieter)))]))
  return (nr) => fuehrt.get(nr) === false && [...fuehrt.values()].some(Boolean)
}
