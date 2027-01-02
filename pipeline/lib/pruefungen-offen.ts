/**
 * Warum eine Gruppe aus `fetch-pruefungen.ts` auf keinem üblichen Weg ankommt. Eine Meldung, die niemand zuordnen kann, ist trotzdem
 * Arbeit gewesen: Netflix führt „My Hero Academia“ in sieben Staffeln, an unserer Adresse hingen zwei Titel, und der Befund („Staffel 7,
 * Folge 170, kein deutscher Ton“) wäre ohne Grund still verfallen.
 */
import type { AnbieterStaffel, ordneNachStaffelliste } from './folgenbereiche.ts'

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
  /** Staffeln, deren Folgentitel sich widersprechen. */
  zuPruefen: readonly string[]
}

/** Der Grund, aus dem gleich nichts geschrieben würde; `null`: Mindestens eine Folge kommt an. */
export function warumOffen(o: OffenLage): { grund: string; zuTun: string } | null {
  const titel = o.zuPruefen.map((g) => `Folgentitel widersprechen sich — ${g}`)
  const offen = (grund: string, zuTun: string) => ({ grund: [...titel, grund].join(' — '), zuTun })
  const jeFolge = o.gruppe.some((m) => m.folge_nr != null)
  if (o.summenGrund && jeFolge) return offen(o.summenGrund, 'Folgenzählung klären')
  /* Ein Problemtext neben gültigen Paaren ist nur eine Anmerkung. */
  if (o.zuordnung?.problem && !o.zuordnung.paare.length && !o.summeTraegt && jeFolge) return offen(o.zuordnung.problem, 'Staffelaufteilung des Anbieters klären')
  const kommtAn = o.ids.some((id) => o.nichtGefuehrt.has(id) || o.jeStaffel.get(id)?.length)
  if (!o.anbieterStaffeln || kommtAn) return null
  return offen('keine Folge der Meldung fällt in die Zielstaffeln', 'Staffelaufteilung der Seite prüfen')
}
