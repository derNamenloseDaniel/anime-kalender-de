/**
 * Zusicherung (Daniel, 13.12.2026, Screenshot, Overgeared Staffel 1 bei Crunchyroll, wöchentlich seit 27.09.2026, Folge 12 am 13.12. um 15:30):
 * Der Kopf nannte „Folge 12 seit 15:30 Uhr“ (fällig, Behauptung), der Zähler „11 von 12“, die Pille „Fg. 1–11“.
 * Regel (13.12.2026): Eine fällige Folge (Termin vorbei, nicht gesehen, höchstens `FAELLIG_HOECHSTENS_MS`) zählt in Zähler und Pille ab ihrer
 * Uhrzeit mit, wenn der Termin verlässlich ist (`terminVerlaesslich`: Plan nicht geschätzt, Folgenzahl nicht angenommen, die letzten 3 beobachteten
 * Folgen je 7 Tage nach der Vorgängerin). Sonst zählt sie erst ab Sichtung. Eine Stelle für beide: `zaehltAlsDa` (`shared/termin-zustand.ts`);
 * der Kopf liest `terminZustand` und nennt die Folge weiter fällig (`docs/wissen/design-regeln.md` Abschnitt 14). Zähler und Pille widersprechen einander nie.
 * Datenstand: Auszug aus `public/data` vom 13.12.2026. Feste Uhr. Aufruf: `npm run check:logic`.
 */
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { erschieneneFuerFolgenliste } from '../web/src/components/detail/antwort-regeln.ts'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { titelMitTerminBereichen } from '../web/src/components/detail/stream-bereiche.ts'
import { translate } from '../web/src/lib/i18n.tsx'
import { festeUhr } from '../tools/feste-uhr.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const t = translate as never
const HEUTE = '2026-12-13'
festeUhr('2030-01-01T12:00:00Z')

const release = {
  slug: 'cr-GT00384004',
  titleId: 212888,
  name: 'Overgeared Staffel 1',
  platform: 'crunchyroll',
  releaseType: 'weekly',
  schedule: {
    firstEpisodeDate: '2026-09-27',
    time: '15:30',
    episodeCount: 12,
    episodeCountAssumed: false,
    estimated: false,
    observed: { 1: '2026-09-27', 2: '2026-10-04', 3: '2026-10-11', 4: '2026-10-18', 5: '2026-10-25', 6: '2026-11-01', 7: '2026-11-08', 8: '2026-11-15', 9: '2026-11-22', 10: '2026-11-29', 11: '2026-12-06' },
  },
  year: 2026,
  sources: ['https://www.crunchyroll.com/de/simulcastcalendar'],
} as unknown as Release
const weg = { platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/GT00384004/overgeared', dub: true, zugang: 'abo', dubRanges: [{ from: 1, to: 1, dub: true }] } as StreamLink
const titel = { id: 212888, slug: 'overgeared', format: 'TV', status: 'RELEASING', episodes: 12, streams: [weg], watchLinks: [] } as unknown as Title

type Kasten = { art: string; raus?: number; gesamt?: number; faellig?: boolean }

/** Was das Panel zu dieser Uhr zeigt: Kasten (Kopf, Zähler) und Pille mit den um den Wochenplan ergänzten Bereichen. */
function panel(jetztIso: string, gesehen12 = false) {
  return panelVon(gesehen12 ? ({ ...release, schedule: { ...release.schedule, observed: { ...release.schedule!.observed, 12: HEUTE } } } as Release) : release, jetztIso)
}
function panelVon(r: Release, jetztIso: string) {
  const jetzt = new Date(jetztIso)
  const mitTermin = titelMitTerminBereichen(titel, [r], jetzt)!
  const antwort = berechneAntwort({ title: mitTermin, releases: [r], today: HEUTE, jetzt }) as Kasten
  const pille = folgenAuskunft({ releases: [r], title: mitTermin, t, releaseJePlattform: new Map([['crunchyroll', r]]), today: HEUTE, jetzt })(mitTermin.streams![0]!)
  return { antwort, pille }
}

console.log('\nOvergeared, 16:00 Berlin, Folge 12 gesehen: Zähler und Pille zählen sie')
const gesehen = panel('2026-12-13T15:00:00Z', true)
pruefe('Pille „Fg. 1–12“', gesehen.pille === 'Fg. 1–12', gesehen.pille)
pruefe('Zähler 12 von 12', gesehen.antwort.raus === 12 && gesehen.antwort.gesamt === 12, gesehen.antwort)

console.log('\n16:00 Berlin, Folge 12 fällig, verlässlicher Termin (die letzten 3 Folgen pünktlich): Kopf, Zähler und Pille zählen sie')
const faellig = panel('2026-12-13T15:00:00Z')
pruefe('Kopf nennt Folge 12 als fällig („seit 15:30 Uhr“)', faellig.antwort.art === 'laeuft' && faellig.antwort.faellig === true, faellig.antwort.art)
/* Die Folgenliste liest dieselbe Zahl (`erschieneneFuerFolgenliste`): Folge 12 steht dort wie im Zähler und im Kopf (der sie schon behauptet) als erschienen. */
pruefe('Folgenliste führt bis Folge 12', erschieneneFuerFolgenliste(faellig.antwort as never) === 12, erschieneneFuerFolgenliste(faellig.antwort as never))
/* Mit „≈“: Folge 12 ist erwartet, nicht belegt (wie nach 25 h ohne Sichtung); die Pille nennt sie, markiert aber die Annahme. */
pruefe('Zähler 12 und Pille „≈ Fg. 1–12“', faellig.antwort.raus === 12 && faellig.pille === '≈ Fg. 1–12', [faellig.antwort.raus, faellig.pille])

/* Nicht verlässlich: geschätzter Plan, angenommene Folgenzahl, zu wenig pünktliche Folgen oder eine Verspätung unter den letzten dreien. */
function unverlaesslich(name: string, plan: Partial<NonNullable<Release['schedule']>>): void {
  const r = { ...release, schedule: { ...release.schedule, ...plan } } as Release
  const p = panelVon(r, '2026-12-13T15:00:00Z')
  pruefe(`${name}: Kopf fällig, Zähler 11 und Pille „Fg. 1–11“`, p.antwort.faellig === true && p.antwort.raus === 11 && p.pille === 'Fg. 1–11', [p.antwort.faellig, p.antwort.raus, p.pille])
}
console.log('\n16:00 Berlin, Folge 12 fällig, Termin nicht verlässlich: zählt erst ab Sichtung')
const beob = release.schedule!.observed!
unverlaesslich('geschätzter Plan', { estimated: true })
unverlaesslich('angenommene Folgenzahl', { episodeCountAssumed: true })
unverlaesslich('nur 2 Folgen beobachtet', { observed: { 10: beob[10]!, 11: beob[11]! } })
unverlaesslich('Folge 10 einen Tag zu spät', { observed: { ...beob, 10: '2026-11-30' } })

console.log('\nGegenprobe — 15:00 Berlin (14:00Z), Folge 12 steht noch aus')
const vor = panel('2026-12-13T14:00:00Z')
pruefe('Pille „Fg. 1–11“', vor.pille === 'Fg. 1–11', vor.pille)
pruefe('Zähler 11 von 12', vor.antwort.raus === 11 && vor.antwort.gesamt === 12, vor.antwort)
pruefe('Kopf: Folge 12 noch nicht fällig', !vor.antwort.faellig, vor.antwort.faellig)

/* Nach 24 h ohne Sichtung zählt die Folge wieder als erschienen (geschätzt): Zähler und Pille ziehen gemeinsam nach. */
console.log('\n+25 h ohne Sichtung: beide zählen Folge 12')
const spaet = panel('2026-12-14T16:00:00Z')
pruefe('Zähler 12 und Pille „Fg. 1–12“', spaet.antwort.raus === 12 && spaet.pille.includes('Fg. 1–12'), [spaet.antwort.raus, spaet.pille])

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen gelten.')
