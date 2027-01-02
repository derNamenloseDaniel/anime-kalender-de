/**
 * **Welche Folgen deckt jede Prime-Seite eines Titels?** (02.01.2027)
 *
 * Amazon verkauft viele Staffeln in Teilen mit je eigener Seite (Nana: 12 + 12 + 12 + 11). Gezeigt wurde meist nur eine davon, und niemand sah,
 * dass es mehr gibt. Eine Folge steht hier nur an einer Seite, wenn die Folgentitel sie belegen; die Nummer bei Amazon („Staffel 2“) zählt nie.
 *
 * 1. **Treffer:** Jede Folge der Seite, die über Titel oder Sendetag unserer Folge zugeordnet ist.
 * 2. **Dazwischen:** Liegen zwei Treffer auf der Seite so weit auseinander wie in unserer Zählung, gehören die Folgen dazwischen dazu
 *    (Folge 68 an Stelle 6, Folge 74 an Stelle 12). Fehlt Amazon eine Folge, bleibt die Lücke (Pokémon: 119, dann 121).
 * 3. **Rand:** Folgen vor dem ersten und nach dem letzten Treffer zählen nur, wenn sie genau bis zur nächsten Seite oder zum Anfang oder Ende des
 *    Titels reichen. Sonst ist es oft eine OVA (Hyouka: 13 Folgen auf der ersten Seite, die dreizehnte ist keine unserer 22).
 * 4. **Summe:** Ergeben die Seiten zusammen genau die Folgenzahl und ordnen ihre Treffer sie, füllt jede den Platz ab dem Ende der vorigen. Nötig,
 *    wo die Zählung um eine Folge verrutscht ist (Nana, letzte Seite: 36–46 nach den Titeln, 37–47 nach der Summe). Fehlt dabei genau einer Seite
 *    jeder Treffer, ist ihr Platz der, den die übrigen frei lassen (Detektei Layton, Folge 1–10).
 *
 * Nennt ein Handbeleg die Folgen einer Seite, gelten sie ohne weitere Prüfung (Captain Tsubasa).
 * Wo nichts davon gilt, bleibt die Seite draußen, mit Grund. Zeigen zwei Seiten dieselben Folgen, sind es zwei Ausgaben: Eine bleibt.
 */
import type { FolgenDerSeite, FolgenLeser, GemesseneSeite, Treffer } from './prime-teile-folgen.ts'

export interface FolgenSpanne {
  von: number
  bis: number
}

export interface Teil {
  seite: string
  /** Die belegten Folgen in unserer Zählung, aufsteigend; mehrere Spannen, wo Amazon eine Folge auslässt. */
  spannen: FolgenSpanne[]
  wie: 'hand' | 'treffer' | 'summe'
}

export const GRUENDE = ['keine Folge zugeordnet', 'zu wenige Folgen zugeordnet', 'mehr Folgen zugeordnet, als die Seite hat', 'Folgen eines anderen Titels', 'dieselben Folgen wie eine andere Seite'] as const
export type Grund = (typeof GRUENDE)[number]

export interface OhneBereich {
  seite: string
  grund: Grund
}

export interface TeileUrteil {
  teile: Teil[]
  ohne: OhneBereich[]
}

/** So viele der eigenen Folgen einer Seite müssen belegt sein; darunter stünde an der Seite ein Bruchteil dessen, was sie zeigt. */
const MINDEST_ANTEIL = 0.5
/** Mehr Spannen an einer Seite sind keine Auskunft mehr („1–3, 6–10, 13, 15“), sondern Folgentitel, die nicht passen. */
const HOECHSTENS_SPANNEN = 3
/** So viel der Treffer einer Seite muss im Platz aus der Summe liegen: eine Verschiebung um eine Folge ja, eine andere Reihenfolge nein. */
const ANTEIL_IM_PLATZ = 0.75

interface Gelesen extends GemesseneSeite {
  sagt: FolgenDerSeite | undefined
}

const nummern = (von: number, bis: number): number[] => Array.from({ length: Math.max(0, bis - von + 1) }, (_, i) => von + i)

/** Die Treffer und, was zwischen zwei gleich weit auseinanderliegenden Treffern liegt. */
function belegteFolgen(treffer: readonly Treffer[]): Set<number> {
  const belegt = new Set(treffer.map((t) => t.folge))
  treffer.forEach((t, i) => {
    const vorher = treffer[i - 1]
    if (vorher?.stelle === undefined || t.stelle === undefined || t.folge - vorher.folge !== t.stelle - vorher.stelle) return
    for (const n of nummern(vorher.folge, t.folge)) belegt.add(n)
  })
  return belegt
}

interface Kern {
  seite: string
  belegt: Set<number>
  /** Die Folgen vor dem ersten und nach dem letzten Treffer, wenn die Seite genau so weiterzählt. */
  davor: number[]
  danach: number[]
}

function kernDerSeite({ seite, folgen, handFolgen, sagt }: Gelesen, folgenzahl: number): Kern | Grund {
  if (handFolgen) return { seite, belegt: new Set(handFolgen), davor: [], danach: [] }
  if (!sagt) return 'keine Folge zugeordnet'
  const treffer = sagt.treffer.filter((t) => t.folge >= 1 && t.folge <= folgenzahl)
  if (!treffer.length) return 'Folgen eines anderen Titels'
  const belegt = belegteFolgen(treffer)
  if (belegt.size > folgen) return 'mehr Folgen zugeordnet, als die Seite hat'
  if (treffer.length < 2 || belegt.size < (folgen - sagt.fremd) * MINDEST_ANTEIL || spannenAus(belegt).length > HOECHSTENS_SPANNEN) return 'zu wenige Folgen zugeordnet'
  const [erster, letzter] = [treffer[0]!, treffer.at(-1)!]
  /* Auf einer Seite zweier Titel gehört der Rand oft dem anderen. */
  const offen = sagt.fremd || erster.stelle === undefined || letzter.stelle === undefined
  const vorn = offen ? 0 : erster.stelle! - 1
  const hinten = offen ? 0 : folgen - letzter.stelle!
  return { seite, belegt, davor: nummern(erster.folge - vorn, erster.folge - 1), danach: nummern(letzter.folge + 1, letzter.folge + hinten) }
}

/** Die Ränder gelten, wo sie genau an den Rand einer anderen Seite oder des Titels stoßen. */
function mitRaendern(kerne: readonly Kern[], folgenzahl: number): Set<number>[] {
  const anfang = (k: Kern): number => k.davor[0] ?? Math.min(...k.belegt)
  const ende = (k: Kern): number => k.danach.at(-1) ?? Math.max(...k.belegt)
  const anfaenge = new Set([...kerne.map(anfang), folgenzahl + 1])
  const enden = new Set([...kerne.map(ende), 0])
  return kerne.map((k) => new Set([...(enden.has(anfang(k) - 1) ? k.davor : []), ...k.belegt, ...(anfaenge.has(ende(k) + 1) ? k.danach : [])]))
}

function spannenAus(folgen: ReadonlySet<number>): FolgenSpanne[] {
  const spannen: FolgenSpanne[] = []
  for (const n of [...folgen].sort((a, b) => a - b)) {
    const letzte = spannen.at(-1)
    if (letzte?.bis === n - 1) letzte.bis = n
    else spannen.push({ von: n, bis: n })
  }
  return spannen
}

const mitte = (treffer: readonly Treffer[]): number => treffer.map((t) => t.folge).sort((a, b) => a - b)[treffer.length >> 1]!

/** Jede Seite ab dem Ende der vorigen, `reihenfolge` als Liste der Seiten. */
function platzDerReihe(reihenfolge: readonly Gelesen[]): { s: Gelesen; von: number; bis: number }[] {
  let bis = 0
  return reihenfolge.map((s) => ({ s, von: bis + 1, bis: (bis += s.folgen) }))
}

/** Die Bereiche aus Reihenfolge und Summe; `undefined`, wenn die Summe nicht aufgeht oder nicht genau eine Reihenfolge zu den Treffern passt. */
function bereicheAusSumme(seiten: readonly Gelesen[], folgenzahl: number): Teil[] | undefined {
  if (seiten.reduce((n, s) => n + s.folgen, 0) !== folgenzahl || seiten.some((s) => s.handFolgen || s.sagt?.fremd)) return undefined
  const stumm = seiten.filter((s) => !s.sagt?.treffer.length)
  const mitTreffern = seiten.filter((s) => s.sagt?.treffer.length).sort((a, b) => mitte(a.sagt!.treffer) - mitte(b.sagt!.treffer))
  if (stumm.length > 1 || mitTreffern.filter((s) => s.sagt!.treffer.length >= 2).length < seiten.length - 1) return undefined
  const moeglich = stumm.length ? nummern(0, mitTreffern.length).map((i) => mitTreffern.toSpliced(i, 0, stumm[0]!)) : [mitTreffern]
  const passend = moeglich.map(platzDerReihe).filter((reihe) =>
    reihe.every(({ s, von, bis }) => {
      const treffer = s.sagt?.treffer ?? []
      return treffer.filter((t) => t.folge >= von && t.folge <= bis).length >= treffer.length * ANTEIL_IM_PLATZ
    }),
  )
  return passend.length === 1 ? passend[0]!.map(({ s, von, bis }) => ({ seite: s.seite, spannen: [{ von, bis }], wie: 'summe' as const })) : undefined
}

/** Passt ein herrenloser Lauf zu zwei Seiten, steht nicht fest, zu welcher (Monster: zwei Seiten mit zwölf Folgen, am selben Tag gelesen): Er zählt für keine. */
function ohneStreit(gelesen: readonly Gelesen[]): Gelesen[] {
  const laeufe = gelesen.flatMap((s) => s.sagt?.herrenlos ?? [])
  return gelesen.map((s) => (laeufe.filter((l) => l === s.sagt?.herrenlos).length > 1 ? { ...s, sagt: undefined } : s))
}

/**
 * Die Seiten eines Titels mit ihren Folgen. `seiten` nennt je Ausgabe (gti) eine, in der Reihenfolge, in der sie bei gleichen Folgen Vorrang
 * haben: zuerst, was die Webseite schon zeigt.
 */
export function teileDesTitels(titelId: number, folgenzahl: number, seiten: readonly GemesseneSeite[], lies: FolgenLeser): TeileUrteil {
  const gelesen = ohneStreit(seiten.map((s) => ({ ...s, sagt: lies(s, titelId) })))
  const ausSumme = bereicheAusSumme(gelesen, folgenzahl)
  if (ausSumme) return { teile: ausSumme, ohne: [] }
  const kerne: Kern[] = []
  const ohne: OhneBereich[] = []
  for (const s of gelesen) {
    const kern = kernDerSeite(s, folgenzahl)
    if (typeof kern === 'string') ohne.push({ seite: s.seite, grund: kern })
    else if (kerne.some((k) => [...kern.belegt].some((n) => k.belegt.has(n)))) ohne.push({ seite: s.seite, grund: 'dieselben Folgen wie eine andere Seite' })
    else kerne.push(kern)
  }
  const folgen = mitRaendern(kerne, folgenzahl)
  const teile = kerne.map((k, i) => ({ seite: k.seite, spannen: spannenAus(folgen[i]!), wie: seiten.find((s) => s.seite === k.seite)!.handFolgen ? ('hand' as const) : ('treffer' as const) }))
  return { teile: teile.sort((a, b) => a.spannen[0]!.von - b.spannen[0]!.von), ohne }
}
