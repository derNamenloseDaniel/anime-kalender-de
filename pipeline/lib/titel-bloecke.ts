/**
 * Die Anbieter-Blöcke einer Adresse über die Folgentitel unserer Liste zuordnen (Regel: `episodentitel-block.ts`).
 *
 * Gilt, wo **ein** Titel von uns hinter der Adresse steht und der Anbieter ihn in mehrere Blöcke teilt: Cartoons
 * (`data/cartoon-folgen.json`, TMDB) und Anime-Einträge mit aniSearch-Folgentiteln. Mehrere Titel von uns an einer Adresse
 * bleiben beim Anker je Folge (`folgentitel-anker.ts`) und bei den Folgenzahlen.
 */
import { teileBlock, type Teilung } from './doppelfolgen.ts'
import { readJson } from './util.ts'
import { ladeAnisearchAbruf } from './anisearch-verworfen.ts'
import { folgentitelAusNotiz } from './folgentitel-anker.ts'
import { folgenZuTitel, ordneBlockZu, unsereFolgen, type CartoonFolge, type Blockurteil, type UnsereFolge } from './episodentitel-block.ts'
import type { AnbieterStaffel } from './folgenbereiche.ts'

type AsListe = Record<string, { folgen?: Array<{ nr?: number; de?: string | null }> }>

let cartoonDatei: Record<string, { folgen: CartoonFolge[] }> | null = null
let asDatei: AsListe | null = null
let asKennung: Record<string, { anisearchId?: number }> | null = null

/** Feste Listen für `check-episodentitel.ts`: sie gehen den Dateien vor, damit die Prüfung ohne die große Datei läuft. */
export const probelisten = new Map<number, UnsereFolge[]>()

/** Unsere Folgen mit Titeln — Cartoon aus TMDB, Anime aus aniSearch; `null`, wo keine Liste vorliegt (dann gilt die Zahl). */
export function folgenlisteVon(id: number): UnsereFolge[] | null {
  const probe = probelisten.get(id)
  if (probe) return probe
  if (id < 0) {
    cartoonDatei ??= readJson('data/cartoon-folgen.json', {})
    const roh = cartoonDatei![String(id)]?.folgen
    return roh?.length ? unsereFolgen(roh) : null
  }
  asDatei ??= readJson('data/anisearch-folgen.json', {})
  asKennung ??= ladeAnisearchAbruf()
  const asId = asKennung![String(id)]?.anisearchId
  const folgen = (asId ? asDatei![String(asId)]?.folgen : undefined) ?? []
  const liste = folgen.flatMap((f) => (typeof f.nr === 'number' ? [{ nr: f.nr, de: f.de ?? null, en: null }] : []))
  return liste.length ? liste : null
}

export interface BlockEingang {
  staffel: number | null
  folge_nr: number | null
  notiz: string | null
  befund: string
}

/** Die Stelle einer Meldung im Block des Anbieters (ab 1), `null` außerhalb. */
function stelleImBlock(m: BlockEingang, st: AnbieterStaffel): number | null {
  if (m.folge_nr == null) return null
  const pos = m.folge_nr - st.erste + 1
  return pos >= 1 && pos <= st.folgen ? pos : null
}

interface Block {
  st: AnbieterStaffel
  meldungen: Array<{ pos: number; titel: string | null }>
  teilung: Teilung | null
}

function leseBlock(gruppe: BlockEingang[], st: AnbieterStaffel): Block {
  const meldungen = gruppe.flatMap((m) => {
    const pos = m.staffel === st.seq && m.befund !== 'weg' ? stelleImBlock(m, st) : null
    return pos ? [{ pos, titel: folgentitelAusNotiz(m.notiz) }] : []
  })
  const titelJeStelle = new Map(meldungen.flatMap((m) => (m.titel ? [[m.pos, m.titel] as const] : [])))
  return { st, meldungen, teilung: teileBlock(titelJeStelle, st.folgen) }
}

const MIN_IM_BLOCK = 0.8

/**
 * Derselbe Block, nur anders sortiert (Peppa Wutz Staffel 2: alle 52 Teile liegen in unseren Folgen 53–104, 11 davon an anderer Stelle): Liegen
 * mindestens 80 % der Teile dort, wo die Zählung den Block erwartet, gilt er. Ein Teil bekommt die Nummer seines Titels, ohne Treffer
 * die seiner Stelle, solange kein anderer Teil sie belegt.
 */
function urteileUmsortiert(teilung: Teilung, liste: UnsereFolge[], versatz: number): Blockurteil | null {
  const anzahl = teilung.titel.length
  const treffer = teilung.titel.map((titel) => {
    const nr = folgenZuTitel(titel, liste)
    return nr.length === 1 ? nr[0]! - versatz : null
  })
  const imBlock = (nr: number | null): nr is number => nr !== null && nr >= 1 && nr <= anzahl
  const belegt = new Set(treffer.filter(imBlock))
  const drin = treffer.filter(imBlock).length
  if (drin / anzahl < MIN_IM_BLOCK) return null
  const nummerVon = (stelle: number): number[] => {
    const nr = treffer[stelle - 1]!
    if (imBlock(nr)) return [nr]
    return belegt.has(stelle) ? [] : [stelle]
  }
  const abweichend = treffer.filter((nr) => nr !== null && !imBlock(nr)).length
  return { sicher: true, versatz, uebereinstimmend: drin, geprueft: anzahl, abweichend, teilung: { ...teilung, nummern: teilung.nummern.map((teile) => teile.flatMap(nummerVon)) } }
}

/**
 * Ganze Folgen zuerst: Ein „/“ im Titel macht noch keine Doppelfolge (Neon Genesis Evangelion, 26 Folgen hier wie dort). Tragen sie nicht,
 * zählen die Teile. Widersprechen die sich, bleibt der Block offen, denn die Zahl allein legte jede Doppelfolge auf eine falsche Nummer.
 */
function urteileBlock({ st, meldungen, teilung }: Block, liste: UnsereFolge[], davor: number | undefined): Blockurteil {
  const ganz = ordneBlockZu(meldungen, liste, st.folgen, davor)
  if (ganz.sicher || !teilung) return ganz
  const umsortiert = davor === undefined ? null : urteileUmsortiert(teilung, liste, davor)
  if (umsortiert) return umsortiert
  const inTeilen = ordneBlockZu(teilung.titel.map((titel, i) => ({ pos: i + 1, titel })), liste, teilung.titel.length, davor)
  return inTeilen.sicher ? { ...inTeilen, teilung } : inTeilen.widerspruch ? inTeilen : ganz
}

/**
 * Ein Urteil je Block (Schlüssel = `seq` des Anbieters); Blöcke ohne Meldung fehlen. `davor` sind die Folgen früherer Blöcke in unserer
 * Zählung, `undefined` ab der ersten Lücke in der Staffelliste.
 */
export function blockUrteile(gruppe: BlockEingang[], anbieter: AnbieterStaffel[], liste: UnsereFolge[]): Map<number, Blockurteil> {
  const urteile = new Map<number, Blockurteil>()
  let davor: number | undefined = 0
  let letzte = 0
  for (const st of anbieter.filter((x) => x.seq >= 1).sort((x, y) => x.seq - y.seq)) {
    if (st.seq !== letzte + 1) davor = undefined
    letzte = st.seq
    const block = leseBlock(gruppe, st)
    const urteil = block.meldungen.length ? urteileBlock(block, liste, davor) : undefined
    if (urteil) urteile.set(st.seq, urteil)
    const inTeilen = block.teilung && !(urteil?.sicher && !urteil.teilung)
    if (davor !== undefined) davor += inTeilen ? block.teilung!.titel.length : st.folgen
  }
  return urteile
}

/**
 * Unsere Folgennummern für eine Meldung (mehrere bei einer Doppelfolge): bei sicherem Block, `'pruefen'` bei Widerspruch (der Grund steht im Urteil),
 * `null`, wo die Titel nichts sagen und die Zahl entscheidet.
 */
export function nummernUeberBlock(m: BlockEingang, anbieter: AnbieterStaffel[], urteile: Map<number, Blockurteil>): number[] | 'pruefen' | null {
  const st = anbieter.find((x) => x.seq === m.staffel)
  const urteil = st ? urteile.get(st.seq) : undefined
  if (!st || !urteil) return null
  if (!urteil.sicher) return urteil.widerspruch ? 'pruefen' : null
  const pos = stelleImBlock(m, st)
  return pos ? (urteil.teilung?.nummern[pos - 1] ?? [pos]).map((n) => n + urteil.versatz) : null
}
