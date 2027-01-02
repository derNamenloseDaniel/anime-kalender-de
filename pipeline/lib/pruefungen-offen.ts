/**
 * Warum eine Gruppe aus `fetch-pruefungen.ts` auf keinem üblichen Weg ankommt. Eine Meldung, die niemand zuordnen kann, ist trotzdem
 * Arbeit gewesen: Netflix führt „My Hero Academia“ in sieben Staffeln, an unserer Adresse hingen zwei Titel, und der Befund („Staffel 7,
 * Folge 170, kein deutscher Ton“) wäre ohne Grund still verfallen.
 */
import { SUMMEN_TOLERANZ } from './cartoon-staffeln.ts'
import type { AnbieterStaffel, ordneNachStaffelliste, Staffeleintrag } from './folgenbereiche.ts'

export interface OffenLage {
  gruppe: readonly { befund: string; folge_nr: number | null }[]
  ids: readonly number[]
  anbieterStaffeln: readonly AnbieterStaffel[] | undefined
  /** Je Titel die Folgen, die ankamen (`meldungen-verteilen.ts`). */
  jeStaffel: ReadonlyMap<number, readonly unknown[]>
  /** Titel, die der Anbieter nicht führt: Auch das ist ein Ergebnis. */
  nichtGefuehrt: ReadonlySet<number>
  zuordnung: ReturnType<typeof ordneNachStaffelliste> | undefined
  /** Die Folgensumme des Anbieters passt nicht zu unserem Titel (`summePasstNicht`). */
  summenGrund: string | null
  /** Die Staffelsumme ordnet zu, obwohl die Liste nicht bei Staffel 1 beginnt (`staffelsumme-gruppe.ts`). */
  summeTraegt: boolean
  /** Ein Titel, und jede Folge fand über ihren Folgentitel ihre Nummer: Eine fremde Folgensumme sagt dann nichts mehr. Beginnt die Liste
   * später als bei Staffel 1, braucht der Beleg trotzdem den Vermerk der Umrechnung (`handbeleg-anbieter-zaehlung.ts`), und den schreibt
   * `staffel-abschnitt.ts`. */
  titelTragen: boolean
  /** Staffeln, deren Folgentitel sich widersprechen. */
  zuPruefen: readonly string[]
}

/**
 * Ein Cartoon, von dem der Anbieter nur eine Staffel führt, und sie ist anders lang als die Serie: Die Nummern beginnen bei 1, aber welche
 * unserer Folgen es sind, sagen die Folgentitel besser (Garfield: 26 Doppelfolgen sind 1–52, Yakari: 13 sind 131–156).
 */
export function eineStaffelAndersLang(anbieter: readonly AnbieterStaffel[] | undefined, staffeln: readonly Staffeleintrag[]): boolean {
  return anbieter?.length === 1 && staffeln.length === 1 && staffeln[0]!.id < 0 && Math.abs(anbieter[0]!.folgen - staffeln[0]!.folgen) > SUMMEN_TOLERANZ
}

/** Der Grund, aus dem gleich nichts geschrieben würde; `null`: Mindestens eine Folge kommt an. */
export function warumOffen(o: OffenLage): { grund: string; zuTun: string } | null {
  const titel = o.zuPruefen.map((g) => `Folgentitel widersprechen sich — ${g}`)
  const offen = (grund: string, zuTun: string) => ({ grund: [...titel, grund].join(' — '), zuTun })
  const titelTragen = o.titelTragen && o.anbieterStaffeln?.some((s) => s.seq === 1)
  const jeFolge = o.gruppe.some((m) => m.folge_nr != null)
  if (o.summenGrund && jeFolge) return offen(o.summenGrund, 'Folgenzählung klären')
  /* Ein Problemtext neben gültigen Paaren ist nur eine Anmerkung. */
  if (!titelTragen && o.zuordnung?.problem && !o.zuordnung.paare.length && !o.summeTraegt && jeFolge) return offen(o.zuordnung.problem, 'Staffelaufteilung des Anbieters klären')
  const kommtAn = o.ids.some((id) => o.nichtGefuehrt.has(id) || o.jeStaffel.get(id)?.length)
  if (!o.anbieterStaffeln || kommtAn) return null
  return offen('keine Folge der Meldung fällt in die Zielstaffeln', 'Staffelaufteilung der Seite prüfen')
}
