/**
 * **Welche Titel deckt eine Prime-Seite ab, und was ist dort gemessen?** (02.01.2027)
 *
 * Amazon fasst geteilte Staffeln oft zusammen: „The Devil Is a Part-Timer! II“ steht dort mit 24 Folgen, bei uns sind es zwei Titel mit je
 * 12. Gemeldet wird die Seite nur an einem davon, der andere hatte keinen Weg.
 *
 * Die Folgensumme gilt nur, wo nichts zu raten ist: Hauptstaffeln der Reihe, die ohne Lücke aufeinanderfolgen und deren Starttag in Japan
 * feststeht. Passt eine zweite Erklärung (eine Staffel hat allein so viele Folgen, ein Special oder Ableger ergänzt den Träger genau so, eine
 * zweite Kette geht auf, auch mit ein oder zwei Bonusfolgen), bleibt es offen. Specials, OVAs, Filme und Ableger bekommen nie einen Weg aus der Summe.
 */
import type { FranchiseMember } from '../../shared/franchise-typ.ts'
import { hatDeutschenTon } from '../../shared/sprachen-ton.ts'
import { hauptstaffeln } from '../../shared/titles.ts'
import { istKanalTitel } from './kanal-titel.ts'
import { SPIEL, folgenJeSeite, seiteDesBelegs, type SeitenBeleg } from './prime-seite-andere-staffel.ts'

/** Der Teil der Seite, den ein Titel umfasst, in den Nummern der Seite. */
export interface Abschnitt {
  id: number
  von: number
  bis: number
}

/** Der Starttag steht genau fest („2023-07-13“); mit „2023“ oder „2023-07“ ist die Stelle in der Reihe offen. */
const mitStarttag = (t: FranchiseMember): boolean => t.jpStart?.length === 10

/** Trifft die Zahl die Seite, oder bliebe nur ein Rest, den Amazon als Bonusfolgen mit in die Staffel legt? */
const trifftEtwa = (summe: number, folgen: number): boolean => summe <= folgen && summe >= folgen - SPIEL

/** Zusammenhängende Stücke der Kette mit mindestens zwei Titeln, die `folgen` genau oder bis auf Bonusfolgen treffen und den Träger enthalten. */
function stuecke(kette: readonly FranchiseMember[], traeger: number, folgen: number): FranchiseMember[][] {
  return kette.flatMap((_, von) => {
    let summe = 0
    const gefunden: FranchiseMember[][] = []
    for (let bis = von; bis < kette.length && summe < folgen; bis++) {
      const n = kette[bis]!.episodes
      if (!n) break
      summe += n
      const stueck = kette.slice(von, bis + 1)
      if (trifftEtwa(summe, folgen) && von < bis && stueck.some((t) => t.id === traeger)) gefunden.push(stueck)
    }
    return gefunden
  })
}

/** Erklärt etwas anderes als die Kette die Folgenzahl: eine Ausgabe der Reihe allein, oder eine außerhalb der Kette zusammen mit dem Träger? */
function andersErklaert(traeger: FranchiseMember, folgen: number, reihe: readonly FranchiseMember[], kette: readonly FranchiseMember[]): boolean {
  const neben = folgen - (traeger.episodes ?? 0)
  return reihe.some((t) => (t.id !== traeger.id && trifftEtwa(t.episodes ?? 0, folgen) && !t.beiwerk) || (!kette.includes(t) && neben > SPIEL && t.episodes === neben))
}

/**
 * Belegt die Reihe diese Folge von Staffeln? Nicht mit einer Neuverfilmung dazwischen, nicht mit zwei Staffeln vom selben Tag, und nicht, wenn
 * eine Staffel ohne genauen Starttag in denselben Zeitraum fallen kann.
 */
function reihenfolgeBelegt(stueck: readonly FranchiseMember[], staffeln: readonly FranchiseMember[]): boolean {
  if (stueck.slice(1).some((t) => t.remakeVon || t.neueZaehlung)) return false
  const tage = stueck.map((t) => t.jpStart!)
  const [erstes, letztes] = [tage[0]!.slice(0, 4), tage.at(-1)!.slice(0, 4)]
  return staffeln.every((t) => {
    if (mitStarttag(t)) return tage.filter((tag) => tag === t.jpStart).length === (stueck.includes(t) ? 1 : 0)
    const jahr = t.jpStart?.slice(0, 4) ?? String(t.jpYear ?? '')
    return jahr !== '' && (jahr < erstes || jahr > letztes)
  })
}

/**
 * Die Titel einer Seite mit ihrem Abschnitt, in der Reihenfolge der Ausstrahlung; `null`, wenn die Folgensumme nicht eindeutig aufgeht.
 * `gemessenAm`: Eine Staffel, die danach anlief, stand nicht auf der Seite. `reihe`: die ganze Reihe, auch Teile ohne deutsche Fassung.
 */
export function titelDerSammelseite(traegerId: number, folgen: number, gemessenAm: string, reihe: readonly FranchiseMember[]): Abschnitt[] | null {
  const staffeln = hauptstaffeln([...reihe])
  const kette = staffeln.filter(mitStarttag).sort((a, b) => a.jpStart!.localeCompare(b.jpStart!))
  const treffer = stuecke(kette, traegerId, folgen)
  const traeger = kette.find((t) => t.id === traegerId)
  if (!traeger || treffer.length !== 1 || andersErklaert(traeger, folgen, reihe, kette)) return null
  const stueck = treffer[0]!
  if (stueck.reduce((n, t) => n + t.episodes!, 0) !== folgen) return null
  /* Ein Titel mit ein oder zwei Folgen geht mit jeder Bonusfolge der Seite auf: Die Summe belegt ihn nicht. */
  if (stueck.some((t) => t.episodes! <= SPIEL || t.jpStart! > gemessenAm) || !reihenfolgeBelegt(stueck, staffeln)) return null
  let bis = 0
  return stueck.map((t) => ({ id: t.id, von: bis + 1, bis: (bis += t.episodes!) }))
}

/** Ein Block aus `data/dub-confirmed.yaml` mit seinen Folgenbereichen. */
export type SammelBeleg = SeitenBeleg & { dubRanges?: readonly { dub: boolean }[] }

/**
 * Was die Seite über den Ton **jeder** ihrer Folgen sagt. `offen`: Deutsch steht dort, belegt aber keine einzelne Folge (Kanal-Titel: Amazon nennt
 * die Sprachen des Kanals). `gemischt`: nur ein Teil ist deutsch; dann trägt auch die Folgensumme nicht (Re: Hamatora: 24 Folgen sind dieselben
 * zwölf, einmal mit und einmal ohne deutschen Ton).
 */
export type SeitenTon = 'deutsch' | 'offen' | 'gemischt' | 'ohne'

export interface SeitenMessung {
  folgen: number
  am: string
  ton: SeitenTon
}

const istGemischt = (b: SammelBeleg): boolean => Boolean(b.dubRanges?.some((r) => !r.dub)) || /ohne deutschen Ton/.test(b.note ?? '')

function tonDesBelegs(b: SammelBeleg): SeitenTon {
  const note = b.note ?? ''
  const sprachen = (/Tonspuren: ([^—]*)/.exec(note)?.[1] ?? '').split(',').map((s) => s.trim())
  if (b.dub !== true || b.available === false || !hatDeutschenTon(sprachen)) return 'ohne'
  const jedeFolge = /: alle \d+ Folgen geprüft/.test(note) && !b.dubRanges?.length && !/mit deutschem Ton/.test(note)
  return jedeFolge && !istKanalTitel(b) ? 'deutsch' : 'offen'
}

const SCHWAECHE: readonly SeitenTon[] = ['deutsch', 'offen', 'gemischt', 'ohne']

/** Die Messung je Seite (Kennung). Es zählen die Belege des jüngsten Tages, der schwächste entscheidet; einmal gemischt bleibt gemischt. */
export function messungJeSeite(belege: readonly SammelBeleg[]): Map<string, SeitenMessung> {
  const folgen = folgenJeSeite(belege)
  const je = new Map<string, SeitenMessung>()
  const gemischt = new Set<string>()
  for (const b of belege) {
    const seite = seiteDesBelegs(b)
    if (!seite || !folgen.has(seite)) continue
    if (istGemischt(b)) gemischt.add(seite)
    const am = String(b.checkedAt ?? '')
    const da = je.get(seite)
    if (da && da.am > am) continue
    const ton = tonDesBelegs(b)
    const schwaecher = da?.am === am && SCHWAECHE.indexOf(da.ton) > SCHWAECHE.indexOf(ton) ? da.ton : ton
    je.set(seite, { folgen: folgen.get(seite)!, am, ton: schwaecher })
  }
  for (const seite of gemischt) je.get(seite)!.ton = 'gemischt'
  return je
}
