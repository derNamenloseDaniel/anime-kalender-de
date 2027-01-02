/**
 * **Welche unserer Folgen stehen auf welcher Prime-Seite?** (02.01.2027, Nana: vier Seiten mit 12, 12, 12 und 11 Folgen)
 *
 * Der Zuordner legt jede gemeldete Folge über Titel oder Sendetag auf unsere Zählung. Das Ergebnis steht an zwei Stellen:
 * - `data/folgen-zuordnung.json` je Folgen-ASIN, in der Reihenfolge der Meldung. Die Folgen einer Seite tragen denselben Zeitpunkt und stehen
 *   hintereinander, auch die ohne Treffer: So ist zu jedem Treffer bekannt, die wievielte Folge der Seite er ist.
 * - `data/prime-zugeordnet.json` je Seite, nur die Treffer, dafür auch für Cartoons.
 * `asin` in der zweiten Datei ist die erste Folge der Seite und verbindet beide.
 *
 * Hier wird nur gelesen und zusammengeführt; welchen Bereich die Treffer belegen, entscheidet `prime-teile.ts`.
 */
import { toIsoDate } from '../../shared/time.ts'
import { gruppiereJeKennung } from './je-kennung.ts'

/** Ein Eintrag aus `data/folgen-zuordnung.json`; nur `titel` und `datum` sind ein Treffer, alle anderen Gründe sind geraten. */
export interface FolgenEintrag {
  titel?: number
  folge?: number
  grund?: string
  gesehen?: string
}

/** Ein Eintrag aus `data/prime-zugeordnet.json`. */
export interface SeitenEintrag {
  titleId: number
  plattform?: string
  seite?: string | null
  asin?: string | null
  folgen?: { unsere: number | null }[]
}

/** Eine Folge der Seite, die einer unserer Folgen sicher zugeordnet ist; `stelle` zählt ab 1 auf der Seite und fehlt, wo nur die Treffer bekannt sind. */
export interface Treffer {
  folge: number
  stelle?: number
}

/** Die Folgen einer Seite aus Sicht eines Titels. */
export interface FolgenDerSeite {
  treffer: Treffer[]
  /** So viele Folgen der Seite gehören nach ihrem Titel zu einem anderen Titel. */
  fremd: number
  /** Die erste Folge des Laufs, wenn keine Meldung ihn mit der Seite verbindet; zwei Seiten mit demselben Wert streiten sich um ihn. */
  herrenlos?: string
}

/** Eine Seite, wie der Beleg sie nennt: Kennung, gemessene Folgenzahl, die Tage ihrer Messungen und die Folgen, die ein Handbeleg ihr zuschreibt. */
export interface GemesseneSeite {
  seite: string
  folgen: number
  tage: ReadonlySet<string>
  handFolgen?: readonly number[]
}

/** Die Folgen einer Seite für einen Titel; `undefined`, wenn keine Folge zugeordnet ist. */
export type FolgenLeser = (seite: GemesseneSeite, titelId: number) => FolgenDerSeite | undefined

interface Zeile extends FolgenEintrag {
  asin: string
}

const PRIME = 'primevideo:'
const istTreffer = (z: Zeile): boolean => (z.grund === 'titel' || z.grund === 'datum') && z.titel !== undefined && z.folge !== undefined

/**
 * Schneidet die Zeilen in Läufe, einen je Seite: an jedem neuen Zeitpunkt, an jeder bekannten ersten Folge und nach der gemessenen Folgenzahl
 * ihrer Seite (`laenge`, je erster Folge). Zwei Seiten derselben Sekunde stünden sonst in einem Lauf (Monster, B0BZX7NJFY).
 */
function laeufeAus(folgen: Readonly<Record<string, FolgenEintrag>>, laenge: ReadonlyMap<string, number>): Zeile[][] {
  const laeufe: Zeile[][] = []
  let offen: Zeile[] | undefined
  for (const [schluessel, eintrag] of Object.entries(folgen)) {
    if (!schluessel.startsWith(PRIME)) {
      offen = undefined
      continue
    }
    const zeile = { ...eintrag, asin: schluessel.slice(PRIME.length) }
    const weiter = offen && offen.length !== laenge.get(offen[0]!.asin) && offen[0]!.gesehen === zeile.gesehen && !laenge.has(zeile.asin)
    if (weiter) offen!.push(zeile)
    else laeufe.push((offen = [zeile]))
  }
  return laeufe
}

/** Der Tag der Meldung, wie ihn der Beleg nennt (`checkedAt`): Berliner Datum, der Zeitpunkt selbst steht in UTC. */
const berlinerTag = (z: Zeile): string => (z.gesehen ? toIsoDate(new Date(z.gesehen)) : '')

/** Die Treffer eines Laufs für den Titel, mit ihrer Stelle auf der Seite. */
function ausLauf(lauf: readonly Zeile[], titelId: number): FolgenDerSeite {
  const sicher = lauf.flatMap((z, i) => (istTreffer(z) ? [{ titel: z.titel!, folge: z.folge!, stelle: i + 1 }] : []))
  const eigene = sicher.filter((t) => t.titel === titelId)
  return { treffer: eigene.map(({ folge, stelle }) => ({ folge, stelle })), fremd: sicher.length - eigene.length }
}

/** Die Treffer der längsten Meldung dieser Seite für den Titel, ohne Stelle. */
function ausMeldungen(meldungen: readonly SeitenEintrag[], titelId: number): FolgenDerSeite | undefined {
  const je = meldungen.filter((m) => m.titleId === titelId).map((m) => (m.folgen ?? []).flatMap((f) => (f.unsere === null ? [] : [{ folge: f.unsere }])))
  const treffer = je.reduce((a, b) => (b.length > a.length ? b : a), [])
  return treffer.length ? { treffer, fremd: 0 } : undefined
}

/**
 * Baut den Leser über beide Dateien. `seiten`: alle gemessenen, auch die anderer Titel, sonst gälte ihr Lauf als herrenlos. Der Lauf einer Seite kommt über ihre erste Folge; nennt keine Meldung die Seite, ist es der einzige
 * herrenlose Lauf desselben Tages mit genau so vielen Folgen und mindestens zwei Treffern für den Titel (die erste Seite von Nana). Ein Lauf mit
 * weniger Folgen als gemessen zählt nicht: Der Rest steht an einer früheren Meldung, die Stellen wären falsch. Nennt die Meldung der Seite zu
 * jeder Folge unsere Nummer, braucht es keine Stelle; sie kennt auch die Zählung von TMDB (Hyouka, Folge 13).
 */
export function folgenLeser(folgen: Readonly<Record<string, FolgenEintrag>>, zugeordnet: Readonly<Record<string, SeitenEintrag>>, seiten: Iterable<Pick<GemesseneSeite, 'seite' | 'folgen'>>): FolgenLeser {
  const meldungen = gruppiereJeKennung(Object.values(zugeordnet), (z) => (z.plattform === 'primevideo' ? (z.seite ?? undefined) : undefined))
  const ersteFolge = new Map([...meldungen].flatMap(([seite, liste]) => liste.flatMap((m) => (m.asin ? [[seite, m.asin] as const] : []))))
  const laenge = new Map([...seiten].flatMap((s) => (ersteFolge.has(s.seite) ? [[ersteFolge.get(s.seite)!, s.folgen] as const] : [])))
  const laeufe = laeufeAus(folgen, laenge)
  const laufAb = new Map(laeufe.map((l) => [l[0]!.asin, l]))
  const herrenlos = laeufe.filter((l) => !laenge.has(l[0]!.asin))
  return (seite, titelId) => {
    const gemeldet = ausMeldungen(meldungen.get(seite.seite) ?? [], titelId)
    if (gemeldet?.treffer.length === seite.folgen) return gemeldet
    const asin = ersteFolge.get(seite.seite)
    const passend = asin
      ? [laufAb.get(asin) ?? []]
      : herrenlos.filter((l) => seite.tage.has(berlinerTag(l[0]!)) && ausLauf(l, titelId).treffer.length >= 2)
    const genau = passend.filter((l) => l.length === seite.folgen)
    const sagt = genau.length === 1 ? { ...ausLauf(genau[0]!, titelId), ...(asin ? {} : { herrenlos: genau[0]![0]!.asin }) } : undefined
    /* Folgen der Cartoons kennt die erste Datei nicht: Ihr Lauf steht dort ohne einen Treffer. */
    return sagt && sagt.treffer.length + sagt.fremd > 0 ? sagt : gemeldet
  }
}
