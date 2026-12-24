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
 *
 * **Kanal-Titel** (Issue 8047, 152677): Bei einem Prime-Kanal-Titel ohne zweite Quelle streicht der Lader Amazons Folgenbereiche (`ohneKanalSprache`).
 * Keine Meldung füllt dann die Zahl, auch nicht unter einer anderen Kennung derselben Seite (Weg B0HL1WGVTX, Meldung unter B0HKK838BT laut
 * `prime-zugeordnet.json`): ebenfalls Handliste.
 */
import { primeKennung } from '../../tools/prime-faellig.mjs'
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

/** Kennt die Seite (auch unter anderer Kennung) nur Kanal-Meldungen ohne Bereiche, kann eine weitere die Zahl nicht liefern. */
function mitKanalGrund(l: PillenLuecke, checks: DubCheck[], andere: string[]): PillenLuecke {
  const seite = new Set([primeKennung(l.url), ...andere])
  const aufSeite = checks.filter((c) => seite.has(primeKennung(c.url ?? '')))
  const kanal = aufSeite.find((c) => c.kanalOhneBeleg)
  if (!kanal || aufSeite.some((c) => c.dubRanges?.length)) return l
  return { ...l, handGrund: `Kanal-Titel (Meldung vom ${kanal.checkedAt} unter ${kanal.url}): Amazons Folgenangabe ist kein Beleg. Die Zahl braucht eine zweite Quelle.` }
}

/** Hängt jeder Lücke, die eine Meldung nicht schließen kann, `handGrund` an; die übrigen bleiben unverändert (Wiedervorlage). */
export function mitHandGrund(luecken: PillenLuecke[], checks: DubCheck[], schwestern: (titleId: number, url: string) => string[] = () => []): PillenLuecke[] {
  return luecken.map((l) => {
    const eigene = checks.filter((c) => c.anilistId === l.titleId && c.platform === l.plattform)
    const zu = eigene.filter((c) => adressKern(c.url) === adressKern(l.url))
    const juengster = zu.reduce<DubCheck | undefined>((a, c) => (!a || String(c.checkedAt ?? '') > String(a.checkedAt ?? '') ? c : a), undefined)
    if (!juengster || !istStaffelMeldung(juengster)) return l.plattform === 'primevideo' ? mitKanalGrund(l, eigene, schwestern(l.titleId, l.url)) : l
    return {
      ...l,
      handGrund: `Der jüngste Beleg (${juengster.checkedAt}) ist eine Staffel-Meldung ohne Folgennummern; dieselbe Meldung ergibt wieder keine Folgenbereiche. Folgen einzeln melden oder die Zahl von Hand belegen.`,
    }
  })
}
