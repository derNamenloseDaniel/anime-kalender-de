/**
 * **Crunchyroll datiert deutsche Folgen nachträglich zurück** (25.12.2026, Burn the Witch).
 * `premium_available_date` des deutschen Folgenobjekts sagte bis zum 07.09.2026 den 15.03.2021, seit dem 12.10.2026 den 02.10.2020: den Tag der
 * Untertitelfassung, aus demselben deutschen Katalog. Darum merkt sich `data/cr-spaetester-termin.json` je Folgenkennung den spätesten je gelesenen Tag.
 * Zahlen und Belege: `docs/wissen/quellen/crunchyroll-datiert-deutsche-folgen-zurueck-25-12-2026.md`.
 */
import type { CrSerie, CrStaffel } from './crunchyroll-dub.ts'
import { ERSTE_WOCHEN_SYNCHRO, messeRhythmus, nachBerlin, type Ausgelassen } from './crunchyroll-termine.ts'
import { juengsterAbruf } from './cr-sammelblock.ts'
import { gruppiereJeKennung } from './je-kennung.ts'
import { readJson, writeJson } from './util.ts'

export const SPAETESTE_DATEI = 'data/cr-spaetester-termin.json'

/** Der jüngste Tag, der gemerkt wird: Bis hier hat der erste Abruf gelesen. Ein Wert dahinter ist eine Neueinstellung, kein Starttag. */
export const GEDAECHTNIS_BIS = '2026-08-22'

/** Crunchyrolls Datum für „kein Termin“ liegt davor (`2001-01-01T20:00:00Z` bis `2001-01-02T07:59:00Z`, 25.12.2026). */
const ERSTER_ECHTER_TAG = '2001-01-03'

/** Bis zu zwei Tagen Unterschied ist es derselbe Start (Uhrzeit, Zeitzone, Tag ohne Uhrzeit). */
const GLEICHER_START_MS = 2 * 86_400_000

export interface SpaetesterTag extends MitOriginal {
  seriesId: string
  verfuegbarAb: string
  /** Wo der Wert stand: Datei und Commit, bei neuen Einträgen der Tag der Lesung. */
  fund: string
}
export type SpaetesteTage = Record<string, SpaetesterTag>

export const ladeSpaetesteTage = (): SpaetesteTage => readJson<{ folgen: SpaetesteTage }>(SPAETESTE_DATEI, { folgen: {} }).folgen

/** Ohne Zeitstempel: Ein Lauf ohne neuen Fund lässt die Datei byte-gleich. */
export const sichereSpaetesteTage = (folgen: SpaetesteTage): void => writeJson(SPAETESTE_DATEI, { folgen }, true)

const deutlichSpaeter = (a: string, b: string): boolean => Date.parse(a) - Date.parse(b) > GLEICHER_START_MS

/** Folgenkennung → gelesener Tag. */
function tageJeFolge(serie: CrSerie | undefined): Map<string, string> {
  const folgen = (serie?.staffeln ?? []).flatMap((st) => st.deutscheFolgen ?? [])
  return new Map(folgen.flatMap((f) => (f.verfuegbarAb ? [[f.guid, f.verfuegbarAb] as const] : [])))
}

/**
 * Merkt je Folge den späteren Tag, wo der abgelegte Stand früher liegt: den des vorigen Stands (Crunchyroll hat zurückdatiert) oder den gerade
 * gelesenen (die Ablage hielt den alten Wert, weil der neue ein Tag ohne Uhrzeit ist, `halteBelegteTermine`). Ein gemerkter Tag wird nie früher.
 * Ergänzt `gemerkt` und gibt die Zahl der neuen Einträge zurück.
 */
export function merkeSpaetereTage(
  gemerkt: SpaetesteTage,
  seriesId: string,
  { vorher, gelesen, abgelegt }: { vorher: CrSerie | undefined; gelesen: CrSerie; abgelegt: CrSerie },
): number {
  const staende = [vorher, gelesen].map((s) => ({ tage: tageJeFolge(s), am: s?.geprueftAm }))
  let neu = 0
  for (const [guid, heute] of tageJeFolge(abgelegt)) {
    for (const { tage, am } of staende) {
      const tag = tage.get(guid)
      if (!tag || tag.slice(0, 10) > GEDAECHTNIS_BIS) continue
      const bisher = gemerkt[guid]
      if (!deutlichSpaeter(tag, heute) || (bisher && !deutlichSpaeter(tag, bisher.verfuegbarAb))) continue
      gemerkt[guid] = { seriesId, verfuegbarAb: tag, fund: `gelesen ${am}` }
      neu++
    }
  }
  return neu
}

/**
 * Gilt für diesen Block der gemerkte Tag? Gemessen an allen 108 Blöcken mit einem mehr als zwei Tage späteren Wert (25.12.2026):
 * - Beginn vor `ERSTE_WOCHEN_SYNCHRO`: ja. Eine deutsche Fassung im Wochentakt gab es davor nicht, der frühere Tag ist der der Untertitel.
 * - Danach nur im Wochentakt: Dort war der frühere Tag in keinem geprüften Fall der deutsche Start. Bei einem Abwurf an einem Tag kann er stimmen
 *   (Peace Maker Kurogane, 21.10.2021), solche Fälle stehen einzeln in `data/curated/`.
 * - Nur, wenn mindestens die Hälfte der Folgen zurückdatiert ist. Einzelne Folgen stellt Crunchyroll neu ein oder berichtigt sie (Witch Watch 21).
 */
function giltGemerkt(gelesen: string[], spaetere: number): boolean {
  if (spaetere * 2 < gelesen.length) return false
  const tag = (iso: string): string => nachBerlin(iso)?.datum ?? ''
  const erster = tag([...gelesen].sort()[0]!)
  /* Ein Block mit dem Datum für „kein Termin“ kommt nicht bis hier (`berichtigterBlock`). */
  /* Den Takt nur messen, wo er entscheidet: `nachBerlin` kostet je Aufruf rund 0,1 ms. */
  return erster < ERSTE_WOCHEN_SYNCHRO || messeRhythmus(gelesen.map(tag)) === 'weekly'
}

/** Wie oft eine Folge an einem früheren Tag kam als die vor ihr; die Uhrzeit zählt nicht. */
const rueckspruenge = (folgen: Folge[]): number => folgen.slice(1).filter((f, i) => f.verfuegbarAb! < folgen[i]!.verfuegbarAb!.slice(0, 10)).length

/**
 * Der Block mit den gemerkten Tagen, sonst derselbe. Käme dadurch eine spätere Folge vor eine frühere, fehlt für diese der gemerkte Tag (Lycoris Recoil,
 * Folge 6): Dann bleibt der Block, denn ein Termin mit rückwärts laufenden Folgen bricht den Bau ab.
 */
function berichtigterBlock(block: CrStaffel, gemerkt: SpaetesteTage): CrStaffel {
  const ersatz = ersetzePlatzhalter(block, gemerkt)
  if (ersatz) return 'block' in ersatz ? ersatz.block : block
  const folgen = datierte(block)
  const spaetere = folgen.filter((f) => spaetererTag(f, gemerkt)).length
  if (!spaetere || !giltGemerkt(folgen.map((f) => f.verfuegbarAb!), spaetere)) return block
  const neu = mitGemerkten(block, gemerkt)
  return rueckspruenge(datierte(neu)) > rueckspruenge(folgen) ? block : neu
}

/** Die Serien mit dem spätesten gelesenen Tag je Folge, wo er gilt; alles andere bleibt dasselbe Objekt. */
export function mitSpaetestenTagen(serien: CrSerie[], gemerkt: SpaetesteTage): CrSerie[] {
  return serien.map((s) => {
    const staffeln = s.staffeln?.map((st) => berichtigterBlock(st, gemerkt))
    return staffeln?.some((st, i) => st !== s.staffeln![i]) ? { ...s, staffeln } : s
  })
}

type Folge = NonNullable<CrStaffel['deutscheFolgen']>[number]

interface MitOriginal {
  /** Der Tag der japanischen Originalfolge in derselben Antwort. Ohne ihn ersetzt der Eintrag kein Datum für „kein Termin“ (`ersetzePlatzhalter`). */
  original?: string
}

function istKeinTermin(iso: string): boolean {
  return iso < ERSTER_ECHTER_TAG
}

/** Der gemerkte Tag einer Folge, wenn er deutlich nach dem gelesenen liegt. */
function spaetererTag(f: Folge, gemerkt: SpaetesteTage): string | undefined {
  const tag = gemerkt[f.guid]?.verfuegbarAb
  return tag && f.verfuegbarAb && deutlichSpaeter(tag, f.verfuegbarAb) ? tag : undefined
}

const datierte = (block: CrStaffel): Folge[] => (block.deutscheFolgen ?? []).filter((f) => f.verfuegbarAb)

const mitGemerkten = (block: CrStaffel, gemerkt: SpaetesteTage): CrStaffel => ({
  ...block,
  deutscheFolgen: block.deutscheFolgen!.map((f) => ({ ...f, verfuegbarAb: spaetererTag(f, gemerkt) ?? f.verfuegbarAb })),
})

/** Die Fundstelle „Datei@Commit“ als Adresse im öffentlichen Repo. */
const fundAdresse = (fund: string): string[] => {
  const [, datei, commit] = /^(\S+)@([0-9a-f]{7,40})$/.exec(fund) ?? []
  return commit ? [`https://github.com/derNamenloseDaniel/anime-kalender-de/blob/${commit}/${datei}`] : []
}

/**
 * Ein Block mit Crunchyrolls Datum für „kein Termin“ bekommt die gemerkten Tage, wenn sie die deutsche Fassung belegen: Für jede betroffene Folge ist
 * einer gemerkt, und er liegt deutlich nach dem Tag des Originals in derselben Antwort. Fällt beides zusammen, ist es der Tag, an dem Crunchyroll die
 * Serie aufnahm oder im Simulcast zeigte (Ranking of Kings, 06.01.2022: laut Anime2You mit Untertiteln). `undefined`: Der Block trägt kein solches Datum.
 */
function ersetzePlatzhalter(block: CrStaffel, gemerkt: SpaetesteTage): { block: CrStaffel } | { grund: string } | undefined {
  const folgen = datierte(block)
  if (!folgen.some((f) => istKeinTermin(f.verfuegbarAb!))) return undefined
  const eintraege = folgen.filter((f) => istKeinTermin(f.verfuegbarAb!) || spaetererTag(f, gemerkt)).map((f) => gemerkt[f.guid])
  if (eintraege.some((e) => !e)) return { grund: 'kein früherer Tag gemerkt' }
  if (eintraege.some((e) => !e!.original)) return { grund: 'Tag des Originals nicht gemerkt' }
  if (!eintraege.every((e) => deutlichSpaeter(e!.verfuegbarAb, e!.original!))) return { grund: 'gemerkter Tag ist der des Originals' }
  const neu = mitGemerkten(block, gemerkt)
  if (rueckspruenge(datierte(neu))) return { grund: 'Folgentage laufen rückwärts' }
  return { block: { ...neu, tagQuellen: [...new Set(eintraege.flatMap((e) => fundAdresse(e!.fund)))] } }
}

/** Was aus den Blöcken mit einem Datum für „kein Termin“ wurde, je Serie nach ihrem jüngsten Abruf (sie steht oft unter mehreren Adressen). */
export function platzhalterBericht(serien: CrSerie[], gemerkt: SpaetesteTage): { ersetzt: string[]; verworfen: Ausgelassen[] } {
  const ersetzt: string[] = []
  const verworfen: Ausgelassen[] = []
  for (const eintraege of gruppiereJeKennung(serien, (s) => s.seriesId).values()) {
    const s = juengsterAbruf(eintraege)!
    for (const st of s.staffeln ?? []) {
      const ergebnis = ersetzePlatzhalter(st, gemerkt)
      if (!ergebnis) continue
      if ('block' in ergebnis) ersetzt.push(st.name)
      else verworfen.push({ grund: `Datum für „kein Termin“, ${ergebnis.grund}`, serie: s.url, zahl: st.name })
    }
  }
  return { ersetzt, verworfen }
}
