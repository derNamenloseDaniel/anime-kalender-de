/**
 * **Staffelabschnitte der Folgenliste** (Daniel, 20.11.2026: „user erwarten aufteilung nach staffel“): Führt die Detaildatei deutsche
 * Staffelgrenzen (`s`, `pipeline/lib/pokemon-staffeln.ts`), zeigt der Kasten je Staffel ihre Folgen und ihren eigenen Deutsch-Stand statt
 * Paketen zu 50. Folgen ohne Titel in der Liste (Horizonte: aniSearch führt 122, die Staffeln reichen bis 137) stehen mit Nummer da.
 */
import type { StaffelZeile } from '@shared/staffel-folge.ts'
import { coursBegruendung, coursTeile, type CoursFakt } from '@shared/cours.ts'

type Folge = [nr: number, titel: string, minuten?: number]

export type { StaffelZeile }

/** `label`/`geplant`/`hinweis`: nur bei den Cours-Teilen 1.1/1.2 (`coursAbschnitte`); `geplant` = noch nicht gesendet, Zahl geschätzt (≈). */
export type StaffelAbschnitt = { nr: number; von: number; bis: number; offen: boolean; deutsch: number; folgen: Folge[]; label?: string; geplant?: boolean; hinweis?: string }

/** Die Cours-Teile eines Titels als Abschnitte (Reiter 1.1, 1.2); ohne Cours-Tatsache oder bei nur einem Teil leer. */
export function coursAbschnitte(c: CoursFakt | undefined, f: Folge[], de: [number, number][], istDeutsch: (nr: number) => boolean): StaffelAbschnitt[] {
  if (!c) return []
  const teile = coursTeile(c)
  const hinweis = coursBegruendung(c)
  const abschnitte = staffelAbschnitte(teile.map((t): StaffelZeile => [t.nr, t.von, t.bis]), f, de, istDeutsch)
  return abschnitte.map((a, i) => ({ ...a, label: teile[i]!.label, geplant: teile[i]!.geplant, ...(teile[i]!.geplant ? { hinweis } : {}) }))
}

/** Die offene Staffel reicht bis zur höchsten bekannten Folge (Liste oder deutscher Bereich), mindestens bis zu ihrer ersten. */
export function staffelAbschnitte(s: StaffelZeile[] | undefined, f: Folge[], de: [number, number][], istDeutsch: (nr: number) => boolean): StaffelAbschnitt[] {
  if (!s?.length) return []
  const jeNummer = new Map(f.map((x) => [x[0], x]))
  const hoechste = Math.max(0, ...f.map(([nr]) => nr), ...de.map(([, bis]) => bis))
  return s.map(([nr, von, bisBelegt]) => {
    const bis = bisBelegt ?? Math.max(von, hoechste)
    const folgen = Array.from({ length: bis - von + 1 }, (_, i): Folge => jeNummer.get(von + i) ?? [von + i, ''])
    return { nr, von, bis, offen: bisBelegt === undefined, deutsch: folgen.filter(([n]) => istDeutsch(n)).length, folgen }
  })
}

/** Staffelgrenzen der Detaildatei (`s`) gehen vor; ohne sie teilt die Cours-Tatsache (`c`) in 1.1 und 1.2. */
export function staffelnVon(liste: { s?: StaffelZeile[]; de: [number, number][]; c?: CoursFakt } | undefined, f: Folge[], istDeutsch: (nr: number) => boolean): StaffelAbschnitt[] {
  const ausS = staffelAbschnitte(liste?.s, f, liste?.de ?? [], istDeutsch)
  return ausS.length ? ausS : coursAbschnitte(liste?.c, f, liste?.de ?? [], istDeutsch)
}

/** „Folge 1–45 · 45 von 45 auf Deutsch“; die offene Staffel ohne „von N“, weil ihr Ende nicht belegt ist. */
export function staffelZeile(a: StaffelAbschnitt): string {
  if (a.offen) return `ab Folge ${a.von} · läuft · ${a.deutsch} auf Deutsch`
  return `Folge ${a.von}–${a.bis} · ${a.deutsch} von ${a.folgen.length} auf Deutsch`
}
