/**
 * **Was eine Meldung nicht schließen kann, gehört nicht auf die Meldeliste** (06.12.2026).
 *
 * `pipeline/pillen-luecken.ts` führt Wege mit Haken und ohne Folgenzahl als Wiedervorlage (`tools/verdacht.mjs`, Quelle
 * `folgenzahlFehlt`). Die Zahl entsteht aus `dubRanges`, und die kommen aus Meldungen mit Folgennummer (`folge_nr`):
 * `fetch-pruefungen.ts` bildet `bereiche` nur aus Meldungen mit `folge_nr != null`. Detektiv Conan (Prime, `B09JLN6S1R`):
 * die Meldung galt der Staffel („alle 24 Folgen geprüft“, `folge_nr` null) und ergibt immer denselben Beleg ohne Bereiche.
 * Daniel meldete ihn seit dem 04.12. jedes Mal wieder, und die Lücke blieb.
 *
 * Eine Lücke, deren jüngster Beleg schon so eine Staffel-Meldung ist, kann dieselbe Meldung nicht mehr schließen:
 * Sie bleibt mit `handGrund` in `data/pillen-luecken.json` (die Handliste, keine neue Erzeugnis-Datei); `tools/verdacht.mjs`
 * führt nur Einträge ohne `handGrund` als Wiedervorlage.
 */
import { adressKern, type DubCheck } from './dub-confirmed.ts'

/** Ein Weg mit Haken, aber ohne Folgenzahl auf der Pille. */
export interface PillenLuecke {
  titleId: number
  plattform: string
  url: string
  /** Gesetzt: Eine Meldung kann diese Lücke nicht schließen; sie steht auf der Handliste, nicht in der Prüfliste. */
  handGrund?: string
}

/** Meldet der Beleg nur die Staffel („alle N Folgen geprüft“), ohne Folgenbereiche? */
export function istStaffelMeldung(c: Pick<DubCheck, 'dub' | 'dubRanges' | 'note'>): boolean {
  return c.dub === true && !c.dubRanges?.length && /alle \d+ Folgen geprüft/.test(c.note ?? '')
}

/** Hängt jeder Lücke, die eine Meldung nicht schließen kann, `handGrund` an; die übrigen bleiben unverändert (Wiedervorlage). */
export function mitHandGrund(luecken: PillenLuecke[], checks: DubCheck[]): PillenLuecke[] {
  return luecken.map((l) => {
    const zu = checks.filter((c) => c.anilistId === l.titleId && c.platform === l.plattform && adressKern(c.url) === adressKern(l.url))
    const juengster = zu.reduce<DubCheck | undefined>((a, c) => (!a || String(c.checkedAt ?? '') > String(a.checkedAt ?? '') ? c : a), undefined)
    if (!juengster || !istStaffelMeldung(juengster)) return l
    return {
      ...l,
      handGrund: `Der jüngste Beleg (${juengster.checkedAt}) ist eine Staffel-Meldung ohne Folgennummern; dieselbe Meldung ergibt wieder keine Folgenbereiche. Folgen einzeln melden oder die Zahl von Hand belegen.`,
    }
  })
}
