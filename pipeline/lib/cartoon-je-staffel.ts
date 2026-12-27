/**
 * **Viele Disney+-Staffeln, eine Kennung: jede Staffel zählt für sich** (27.12.2026, Die Simpsons).
 *
 * Ein Cartoon ist bei uns ein Titel mit allen Staffeln (Die Simpsons: -456, 38 Staffeln, 816 Folgen). Disney+ zählt je Staffel neu. Weicht
 * seine Folgensumme von unserer ab und nennt die Meldung keine Staffelgröße, lagen alle Staffeln übereinander: Aus dem vollen
 * Durchgang blieb „Folgen 1–25“, die längste Staffel, und 36 Staffeln standen wieder auf der Prüfliste. Hier geht jede Meldung über ihre
 * Staffelnummer an die Staffel unseres Titels (`staffeln`), in durchlaufender Zählung wie `staffelBereiche`.
 *
 * **Behauptet wird nur Gemessenes:** Zwischen zwei Staffeln wird nie gefolgert, Nummern hinter dem Ende unserer Staffel fallen weg. Zählt
 * Disney+ anders (Halbfolgen: 26 gegen 52), gilt die Meldung, solange alle Folgen der Staffel dasselbe sagen; bei Ja und Nein nebeneinander
 * ist offen, welche unserer Folgen gemeint ist, und die Staffel bleibt im Briefkasten.
 */
import type { CartoonStaffel } from '../../shared/cartoon-staffeln-typ.ts'
import { SUMMEN_TOLERANZ, summe } from './cartoon-staffeln.ts'
import { staffelBereiche, type StaffelBereich } from './cartoon-wege.ts'
import { bildeBereiche, type Folgenbereich } from './folgenbereiche.ts'

/** So weit verschieben Specials und Fassungen eine Staffel: dieselbe Toleranz wie bei den Summen. */
const SPIELRAUM = SUMMEN_TOLERANZ

export interface StaffelMeldung {
  id: number
  plattform: string
  befund: string
  folge_nr: number | null
  staffel: number | null
  gemeldet_am: string
}

export interface CartoonTitel {
  id: number
  episodes?: number
  staffeln?: CartoonStaffel[]
}

/** Die Staffelliste der Meldung: `folgen` = gemeldete Folgen, `gesamt` = Folgen laut Seite (fehlt, wo die Seite sie nicht sicher nennt). */
export interface AnbieterZahl {
  seq: number
  folgen: number
  gesamt?: number | null
}

export interface JeStaffel<M> {
  /** Durchlaufende Zählung unseres Titels, wie `dubRanges`. */
  bereiche: Folgenbereich[]
  /** Unsere Staffelnummern, zu denen ein Bereich entstanden ist. */
  staffeln: number[]
  /** Folgen (durchlaufend), zu denen sich zwei Meldungen widersprechen; die jüngere gilt. */
  widersprueche: number[]
  /** Nicht zuzuordnen: bleibt im Briefkasten. Extras ohne Staffelnummer stehen nicht hier, zu ihnen gibt es bei uns nichts zu sagen. */
  offen: M[]
}

/**
 * Die Staffeln, nach denen gezählt wird: die des Titels, wenn ihre Summe zu seiner Folgenzahl passt, sonst die von TMDB (daher stammt die
 * Folgenzahl). Futurama: JustWatch 14 Staffeln mit 188 Folgen, der Titel hat 164; mit JustWatchs Schnitt lägen die letzten Staffeln hinter
 * dem Ende. Passt keine, `undefined`.
 */
export function passenderSchnitt(titel: CartoonTitel, tmdb: CartoonStaffel[] | undefined): CartoonStaffel[] | undefined {
  return [titel.staffeln, tmdb].find((s) => s?.length && titel.episodes && Math.abs(summe(s) - titel.episodes) <= SPIELRAUM)
}

type Gezaehlt = StaffelMeldung & { folge_nr: number; staffel: number }

const gezaehlt = <M extends StaffelMeldung>(m: M): m is M & Gezaehlt => m.befund !== 'weg' && m.folge_nr != null && m.folge_nr >= 1 && m.staffel != null && m.staffel >= 1

const laenge = (b: StaffelBereich): number => b.bis - b.von + 1

/** Gehen alle gemeldeten Staffeln in unsere gleicher Nummer? Sonst schneidet Disney+ anders. */
function gleichGeschnitten(jeStaffel: Map<number, Gezaehlt[]>, unsere: Map<number, StaffelBereich>): boolean {
  return [...jeStaffel].every(([nr, liste]) => {
    const b = unsere.get(nr)
    return b !== undefined && Math.max(...liste.map((m) => m.folge_nr)) <= laenge(b) + SPIELRAUM
  })
}

/** Geht die Summe der Seite im Titel auf, ist die Verteilung Arithmetik (`paareEinesTitels`, `gesamtnummerDisney`). */
function summeGehtAuf(anbieter: readonly AnbieterZahl[], episodes: number | undefined): boolean {
  return Boolean(episodes) && Math.abs(anbieter.reduce((n, a) => n + (a.gesamt ?? a.folgen), 0) - episodes!) <= SPIELRAUM
}

/** Die Bereiche einer Staffel in ihrer eigenen Zählung; `null`, wo Ja und Nein nebeneinander stehen und die Folgenzahlen nicht passen. */
function bereicheDerStaffel(liste: Gezaehlt[], b: StaffelBereich, gesamt: number | null | undefined) {
  const alle = bildeBereiche(liste.map((m) => ({ folge: m.folge_nr, dub: m.befund === 'dub' })))
  const folgen = gesamt ?? Math.max(...liste.map((m) => m.folge_nr))
  if (alle.bereiche.length > 1 && Math.abs(folgen - laenge(b)) > SPIELRAUM) return null
  const passend = liste.filter((m) => m.folge_nr <= laenge(b))
  return { ...bildeBereiche(passend.map((m) => ({ folge: m.folge_nr, dub: m.befund === 'dub' }))), widersprueche: alle.widersprueche }
}

/** Schließt ein Bereich lückenlos an den vorigen an und sagt dasselbe, ist es einer. */
function haengeAn(bereiche: Folgenbereich[], neu: Folgenbereich): void {
  const davor = bereiche[bereiche.length - 1]
  if (davor && davor.dub === neu.dub && davor.bis + 1 === neu.von) {
    davor.bis = neu.bis
    davor.belegt.push(...neu.belegt)
  } else bereiche.push(neu)
}

function nachStaffel<M extends StaffelMeldung>(gruppe: readonly M[]): Map<number, (M & Gezaehlt)[]> {
  const jeStaffel = new Map<number, (M & Gezaehlt)[]>()
  /* Die jüngere Meldung gewinnt (`bildeBereiche` nimmt die letzte). */
  for (const m of [...gruppe].filter(gezaehlt).sort((a, b) => a.gemeldet_am.localeCompare(b.gemeldet_am))) {
    jeStaffel.set(m.staffel, [...(jeStaffel.get(m.staffel) ?? []), m])
  }
  return new Map([...jeStaffel].sort((a, b) => a[0] - b[0]))
}

/**
 * Die Meldungen einer Disney+-Adresse je Staffel unseres Cartoons. `null`: Fall nicht betroffen (anderer Anbieter, kein Cartoon mit mehreren
 * Staffeln, keine Staffelnummern) oder die Summe geht auf und Disney+ schneidet anders; dann gilt der übliche Weg.
 */
export function cartoonJeStaffel<M extends StaffelMeldung>(gruppe: readonly M[], titel: CartoonTitel | undefined, anbieter: readonly AnbieterZahl[] = []): JeStaffel<M> | null {
  if (!titel || titel.id >= 0 || (titel.staffeln?.length ?? 0) < 2 || gruppe[0]?.plattform !== 'disneyplus') return null
  const jeStaffel = nachStaffel(gruppe)
  const unsere = new Map(staffelBereiche(titel.staffeln!).map((b) => [b.nr, b]))
  if (!jeStaffel.size || (!gleichGeschnitten(jeStaffel, unsere) && summeGehtAuf(anbieter, titel.episodes))) return null
  const aus: JeStaffel<M> = { bereiche: [], staffeln: [], widersprueche: [], offen: [] }
  for (const [nr, liste] of jeStaffel) {
    const b = unsere.get(nr)
    const teil = b ? bereicheDerStaffel(liste, b, anbieter.find((a) => a.seq === nr)?.gesamt) : null
    if (!b || !teil?.bereiche.length) {
      aus.offen.push(...liste)
      continue
    }
    const davor = b.von - 1
    for (const r of teil.bereiche) haengeAn(aus.bereiche, { von: r.von + davor, bis: r.bis + davor, dub: r.dub, belegt: r.belegt.map((n) => n + davor) })
    aus.staffeln.push(nr)
    aus.widersprueche.push(...teil.widersprueche.map((n) => n + davor))
  }
  return aus
}
