/**
 * **Eine Quelle, deren `sagt` vom Termin abweicht, ist nicht mehr „aktuell“, wenn der Termin anders gestützt ist** (16.11.2026).
 * `quellenPflegen` hält jede Adresse aus `sources` auf `aktuell`; ihr altes `sagt` (aus der Historie, damals unser Termin oder eine
 * erste Meldung) blieb dabei stehen, auch nachdem Folge 1 oder ein Shop-Beleg einen anderen Tag festgelegt hatte.
 * Eine echte, noch gültige Abweichung bleibt `aktuell`: Der Termin hat dann weder Folge 1 noch eine zweite Stütze.
 * Plattform `tv` ist ausgenommen: dort ist `sagt` der Sichtungstag des laufenden Sendeplans, kein Gegenbeweis.
 */
import type { Quelle, Release } from '../../shared/types.ts'

const ISO_TAG = /^\d{4}-\d{2}-\d{2}$/

/** Aktuelle Quellen mit einem Tag in `sagt`, der nicht der Termin ist (ohne Sendeplan-Quellen). */
export function aktuelleMitAbweichung(r: Pick<Release, 'platform' | 'schedule'>, quellen: Quelle[]): Quelle[] {
  if (r.platform === 'tv') return []
  const termin = r.schedule.firstEpisodeDate
  return quellen.filter((q) => (q.stand ?? 'aktuell') === 'aktuell' && ISO_TAG.test(q.sagt ?? '') && q.sagt !== termin)
}

/** Wodurch der Termin gestützt ist: Folge 1 am Termin beobachtet, oder eine andere aktuelle Quelle trägt ihn (Tag gleich oder ohne eigene Aussage). */
function stuetze(r: Pick<Release, 'schedule'>, quellen: Quelle[], abweichend: Quelle): string | undefined {
  const termin = r.schedule.firstEpisodeDate
  if (r.schedule.observed?.[1] === termin) return `Folge 1 erschien am ${termin}`
  const traegt = quellen.some((q) => q !== abweichend && (q.stand ?? 'aktuell') === 'aktuell' && (q.sagt === termin || !q.sagt))
  return traegt ? `Termin: ${termin}` : undefined
}

/** Dieselben Quellen; abweichende, gestützte Termine tragen `ueberholt` mit Grund. */
export function mitUeberholtDurchTermin(r: Pick<Release, 'platform' | 'schedule'>, quellen: Quelle[]): Quelle[] {
  const abweichend = new Set(aktuelleMitAbweichung(r, quellen))
  return quellen.map((q) => {
    const grund = abweichend.has(q) ? stuetze(r, quellen, q) : undefined
    return grund ? { ...q, stand: 'ueberholt' as const, grund } : q
  })
}

/**
 * **Bei einer Disc folgt `sagt` dem heute gemessenen Erscheinungstag der Seite** (18.12.2026, acht Fälle am Live-Bestand: Sakamoto Days, Spice and Wolf, Virgin Road,
 * Takamine; Kill Blue über `quellenZusammenfuehren`). Eine aniSearch-Produktseite nennt nur einen Tag; wurde die Ausgabe verschoben, blieb ihr erstes `sagt` stehen,
 * während `ausgabeAm` (Beleg-Lesung) den neuen Tag trug. Gilt nur für aktuelle Quellen mit vorhandenem `sagt` (keine neue Aussage aus dem Nichts); ein anderer Tag als der Termin bleibt sichtbar abweichend.
 */
export function sagtFolgtAusgabe(r: Pick<Release, 'platform'>, quellen: Quelle[]): Quelle[] {
  if (r.platform !== 'disc') return quellen
  return quellen.map((q) => ((q.stand ?? 'aktuell') === 'aktuell' && ISO_TAG.test(q.ausgabeAm ?? '') && ISO_TAG.test(q.sagt ?? '') && q.sagt !== q.ausgabeAm ? { ...q, sagt: q.ausgabeAm } : q))
}

/**
 * **Die Titelseite schlägt eine ältere Lesung der Artikelseite** (02.01.2027, I Parry Everything!: Titelseite 08.02.2027, Artikel zuletzt im Oktober gelesen mit 14.12.2026).
 * Hat dieser Bau den Tag einer aniSearch-Ausgabe gesetzt (`sagt` an der frischen Quelle), zieht `ausgabeAm` mit; sonst stellte `sagtFolgtAusgabe` den alten Tag wieder her.
 * Nur eine aktuelle Quelle: Nach einer Verschiebung trägt die überholte unseren alten Tag in `sagt`, nicht ihren (Sakamoto Days Vol. 3: 29.01. gegen gelesene 12.02.2027).
 */
export function ausgabeFolgtTitelseite(frisch: readonly Quelle[], quellen: Quelle[]): Quelle[] {
  const je = new Map(frisch.flatMap((q) => (q.sagt && q.stand === 'aktuell' && /anisearch\.de\/article\//.test(q.url) ? [[q.url, q.sagt] as const] : [])))
  return quellen.map((q) => (q.ausgabeAm && je.has(q.url) ? { ...q, ausgabeAm: je.get(q.url) } : q))
}
