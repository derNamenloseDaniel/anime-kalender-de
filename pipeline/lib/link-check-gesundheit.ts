import { recordSource } from './health.ts'
import { todayIso } from '../../shared/time.ts'
import { istAuskunft, istTot } from './link-befund.ts'


/**
 * Zwischenstand der Quellen-Gesundheit für `check-links.ts`.
 *
 * Die Zeitgrenze des Wochenlaufs (45 min) kann den Schritt abbrechen, bevor die Schlusszeile `recordSource` läuft
 * (19.10.2026). Darum wird alle 100 Adressen geschrieben. Als Erfolg zählt nur, was heute eine echte Auskunft war
 * (nicht `unklar`).
 */
export function meldeLinkCheckZwischenstand(
  bestand: Record<string, { status: unknown; geprueftAm?: string; erstes404?: string; rausch?: true }>,
  heute: string,
  melde: typeof recordSource = recordSource,
): number {
  /* Ein heute erstmals gemessenes Netflix-404 steht als `unklar`, die Seite hat aber geantwortet (außer bei Rauschen). */
  const ersteAuskunft = (b: { status: unknown; erstes404?: string; rausch?: true }) => b.status === 'unklar' && b.erstes404 === heute && !b.rausch
  const auskuenfte = Object.values(bestand).filter((b) => b.geprueftAm === heute && (istAuskunft(b.status) || ersteAuskunft(b))).length
  melde('link-check', auskuenfte, auskuenfte ? undefined : 'bisher nur Nichtauskünfte', undefined, false)
  return auskuenfte
}

type Bestand = Parameters<typeof meldeLinkCheckZwischenstand>[0]

const heute = () => todayIso()

/** Fortschrittszeile alle 100 Adressen samt Zwischenstand und gesicherten Befunden. */
export function fortschritt(geprueft: number, von: number, tot: number, bestand: Bestand, log: (s: string) => void, sichere: () => void, melde: typeof recordSource = recordSource, tag = heute()): void {
  if (geprueft % 100 !== 0) return
  log(`  ${geprueft}/${von} — ${tot} unbrauchbar`)
  sichere()
  meldeLinkCheckZwischenstand(bestand, tag, melde)
}

/**
 * Zeitbudget des Wochenlaufs: Die Grenze des Schritts ist 45 min (`refresh-weekly.yml`); 75 % davon lassen den Lauf
 * fertig werden und die Schlusszeile `recordSource` erreichen.
 */
export const ZEITBUDGET_SEKUNDEN = 2025

/** Liegt `jetztMs` noch im Budget? Ohne Budget (<= 0) immer. */
export function passtInsBudget(startMs: number, jetztMs: number, budgetSekunden: number): boolean {
  return budgetSekunden <= 0 || jetztMs - startMs <= budgetSekunden * 1000
}

/**
 * Reihenfolge und Umfang eines Laufs: Vorrang zuerst, dann nie Geprüftes und die ältesten Befunde.
 * Was wegen des Limits nicht drankommt, bleibt fällig und rückt im nächsten Lauf nach vorn.
 */
export function waehleArbeit(offen: string[], geprueftAm: (url: string) => string | undefined, vorrang: ReadonlySet<string>, limit: number): string[] {
  const alter = (u: string) => geprueftAm(u) ?? ''
  const sortiert = [...offen].sort((a, b) => Number(vorrang.has(b)) - Number(vorrang.has(a)) || alter(a).localeCompare(alter(b)))
  return limit > 0 ? sortiert.slice(0, limit) : sortiert
}

/** Zählt einen Befund dieses Laufs: unbrauchbar (404/region) und, getrennt davon, echte Auskunft. */
export function zaehleBefund(zaehler: { tot: number; auskuenfte: number }, status: unknown): void {
  if (istTot(status)) zaehler.tot++
  if (istAuskunft(status)) zaehler.auskuenfte++
}

/**
 * Argumente der Schlusszeile (nach dem Namen) des Laufs: gezählt wird, was in diesem Lauf echte Auskunft war (`istAuskunft`), nicht jede
 * geprüfte Adresse. Nichts fällig (0 geprüft) ist Normalfall; geprüft ohne eine Auskunft ist Misserfolg.
 */
export function linkCheckEnde(geprueft: number, auskuenfte: number): [number, string | undefined, undefined, boolean, boolean] {
  /* Letzter Wert: `gesperrt` der Quellen-Gesundheit, früher die Amazon-Sperre; `false` räumt den alten Stand ab. */
  return [auskuenfte, geprueft && !auskuenfte ? 'nur Nichtauskünfte' : undefined, undefined, geprueft === 0, false]
}
