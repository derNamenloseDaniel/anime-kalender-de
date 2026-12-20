import { type Title } from '../../shared/types.ts'
import { staffelDesTitels } from './widerlegung-staffel.ts'
import { FOLGEN_ABWEICHUNG, waehleStaffeln, type MitStaffeln, type Staffel } from '../lib/jw-staffel-des-titels.ts'
import { staffelnImFolgenbereich } from '../lib/jw-folgenlage.ts'

/** Die Titel je Reihe (`franchiseId`) und die Staffelnummer jedes Titels darin; je Reihe erst bei Bedarf und einmal gerechnet statt je Titel über den ganzen Bestand. */
export type Reihen = { nummer(t: Title): number | undefined; reihe(t: Title): Title[] }

export function reihenVon(titles: ReadonlyMap<number, Title>): Reihen {
  const je = new Map<number, Title[]>()
  for (const t of titles.values()) if (t.franchiseId !== undefined) je.set(t.franchiseId, [...(je.get(t.franchiseId) ?? []), t])
  const nummern = new Map<number, number | undefined>()
  const reihe = (t: Title) => je.get(t.franchiseId ?? -1) ?? []
  const nummer = (t: Title) => {
    if (t.franchiseId === undefined) return undefined
    if (!nummern.has(t.id)) nummern.set(t.id, staffelDesTitels(t, reihe(t)))
    return nummern.get(t.id)
  }
  return { nummer, reihe }
}

/**
 * Die Staffelwahl eines Titels im Bau: erst Nummer und Folgenzahl (`waehleStaffeln`), wo die nichts bestimmt, der Folgenbereich (`staffelnImFolgenbereich`).
 * Der Folgenbereich bestimmt nur, wenn mindestens eine seiner Staffeln Angebote führt: eine leere Staffel widerlegt nichts (Lücken der Staffelliste, Prüfer 3463).
 * `folgestaffel` heißt, dass der Folgenbereich den Titel hinter die ersten Folgen der Serie stellt: Kauf und Leihe, bei JustWatch nie unter einer Staffel,
 * gelten für die ganze Serie und sagen über diese Staffel nichts (Black Clover Staffel 2 bekam so den Amazon-Kauf der Serie).
 */
export function waehleStaffelnImBau(e: MitStaffeln, titel: Title | undefined, reihen: Reihen): { alle: Staffel[]; moegliche: Staffel[]; bestimmt: boolean; folgestaffel: boolean; lage: boolean } {
  const w = waehleStaffeln(e, titel?.episodes, titel && reihen.nummer(titel))
  if (w.bestimmt || w.alle.length === 1 || !titel) return { ...w, folgestaffel: false, lage: false }
  const vor = folgenVorDemTitel(titel, reihen)
  const lage = vor === undefined ? undefined : staffelnImFolgenbereich(e, vor, titel.episodes)
  if (!lage?.some((s) => s.angebote?.length)) return { ...w, folgestaffel: false, lage: false }
  return { alle: w.alle, moegliche: lage, bestimmt: true, folgestaffel: (vor ?? 0) > FOLGEN_ABWEICHUNG, lage: true }
}

/**
 * **Die Folgen aller Hauptstaffeln vor diesem Titel in seiner Reihe** (Black Clover Staffel 2: 170 aus Staffel 1), als Anfang seines Folgenbereichs
 * bei JustWatch (`staffelnImFolgenbereich`). `undefined`, wenn der Titel keine Nummer hat, eine Staffel davor fehlt, doppelt vorkommt oder ohne Folgenzahl
 * ist: Dann ist der Anfang nicht gewusst, und es wird nichts geschätzt. Nur Serien zählen (Filme und Beiwerk tragen keine Staffelnummer).
 */
export function folgenVorDemTitel(t: Title, reihen: Reihen): number | undefined {
  const nummer = reihen.nummer(t)
  if (!nummer) return undefined
  const reihe = reihen.reihe(t)
  let summe = 0
  for (let k = 1; k < nummer; k++) {
    const davor = reihe.filter((x) => reihen.nummer(x) === k)
    if (davor.length !== 1 || !davor[0].episodes) return undefined
    summe += davor[0].episodes
  }
  return summe
}
