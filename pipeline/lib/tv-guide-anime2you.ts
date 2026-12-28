/**
 * **Die TV-Guides von Anime2You als Programmquelle** (N170, 27.12.2026). tv.de sperrt die Läufer seit dem 06.11.2026, und ProSieben MAXX und
 * ProSieben FUN haben keine andere Quelle. Der wöchentliche Guide nennt je Sender, Tag und Uhrzeit Titel und Folgennummer.
 *
 * Hier wird nur gelesen, roh wie im Guide: Serienfolgen („Folge 5“, „Folge 39-41“, „Folge 53, 55, 57“) und Filme der Sender ohne eigene Quelle,
 * keine Wiederholungen und kein Originalton. Über mehrere Tage („Montag bis Mittwoch“) nur, wenn es so viele Folgen wie Tage sind. Was der Guide
 * nicht nennt (Sport, Pause), ist keine Sichtung; nichts wird fortgeschrieben. Zuordnung und Zählung: `tv-guide-sendungen.ts`.
 */
import type { Title } from '../../shared/types.ts'
import { addDays, startOfWeek } from '../../shared/time.ts'
import { staffelReihe } from './staffel-reihe.ts'

/**
 * Die gelesenen Sender, geschrieben wie im Bestand. ProSieben MAXX und FUN haben keine andere Quelle; Super RTL und TOGGO plus führt das Programm von RTL+
 * nur wenige Tage voraus und mit Lücken (Beyblade X fehlte dort am 19. und 26.12.2026), der Guide füllt sie. Der Disney Channel fehlt: Seine einzige
 * Serie zählt der Guide anders als tv.de, und ihre Staffel ist damit offen.
 */
export const GUIDE_SENDER = ['ProSieben MAXX', 'ProSieben FUN', 'Super RTL', 'TOGGO plus']
/** Erhöhen, wenn aus demselben Guide mehr oder anderes gelesen wird: Der nächste Lauf liest dann auch die unveränderten Guides neu (`guidesLesen`). */
export const LESART = 2

const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
/** „Nacht von Freitag auf Samstag“ beginnt um 20:15 Uhr; was vor dem Mittag steht, läuft schon am zweiten Tag. */
const NACHT_ENDE = '12:00'
/** Länger läuft keine Sendung: Beginnt die nächste Zeile später, fehlt dazwischen etwas, und das Ende ist unbekannt (längster Film bisher: 130 Minuten). */
const HOECHSTENS_MINUTEN = 240

export interface GuideEintrag {
  sender: string
  titel: string
  /** Kalendertag (ISO), nach Mitternacht der folgende. */
  tag: string
  zeit: string
  /** Beginn der nächsten Zeile; fehlt bei der letzten Sendung eines Blocks, dann ist das Ende unbekannt. */
  ende?: Zeitpunkt
  /** Folgennummer, wie der Guide sie zählt; fehlt bei einem Film. */
  nr?: number
}

export interface GuideLesung {
  eintraege: GuideEintrag[]
  /** Die gelesenen Sender, auch ohne Eintrag: ihr Programm der Woche ist bekannt. */
  sender: string[]
  /** Zeilen, die weder Folge noch Film nennen oder deren Tage und Folgen nicht zusammenpassen. */
  unklar: string[]
}

/** Jahr und Kalenderwoche aus der Überschrift „TV-Guide: … in KW 52/2026“. */
export function guideWoche(titel: string): { jahr: number; kw: number } | undefined {
  const m = /^TV-Guide:.*\bKW (\d{1,2})\/(\d{4})/.exec(titel.replace(/\\\//g, '/'))
  return m ? { jahr: Number(m[2]), kw: Number(m[1]) } : undefined
}

/** Montag der ISO-Kalenderwoche: der 4. Januar liegt immer in Woche 1. */
export function wochenMontag(jahr: number, kw: number): string {
  return addDays(startOfWeek(`${jahr}-01-04`), (kw - 1) * 7)
}

/** „Montag“, „Montag bis Mittwoch“, „Donnerstag und Freitag“, „Nacht von Freitag auf Samstag“ als Tagesabstände zum Montag. */
export function blockTage(kopf: string): number[] {
  const nacht = /^Nacht von (\S+) auf /.exec(kopf)
  const text = nacht ? nacht[1]! : kopf
  const [a, verbinder, b] = text.split(' ')
  const von = WOCHENTAGE.indexOf(a ?? '')
  if (von < 0) return []
  if (!verbinder) return [von]
  const bis = WOCHENTAGE.indexOf(b ?? '')
  if (bis <= von) return []
  if (verbinder === 'und') return [von, bis]
  return verbinder === 'bis' ? Array.from({ length: bis - von + 1 }, (_, i) => von + i) : []
}

/** Die Folgennummern aus „Folge 5“, „Folge 39-41“, „Folge 53, 55, 57“; alles andere ist leer. */
export function folgenNummern(meta: string): number[] {
  const m = /^Folge (\d+(?: ?[–-] ?\d+|(?:, ?\d+)*))$/.exec(meta)
  if (!m) return []
  const bereich = /^(\d+) ?[–-] ?(\d+)$/.exec(m[1]!)
  if (!bereich) return m[1]!.split(',').map(Number)
  const [von, bis] = [Number(bereich[1]), Number(bereich[2])]
  return bis > von ? Array.from({ length: bis - von + 1 }, (_, i) => von + i) : []
}

const klartext = (html: string): string =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&amp;/g, '&')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

interface Zeile {
  zeit: string
  titel: string
  meta: string
  film: boolean
  wiederholung: boolean
}

function blockZeilen(block: string): Zeile[] {
  return block
    .split(/(?=<li class="schedule-item)/)
    .slice(1)
    .flatMap((li) => {
      const zeit = /schedule-time">\s*(\d{2}:\d{2})\s*</.exec(li)?.[1]
      const titel = /schedule-title">([\s\S]*?)<\/div>/.exec(li)?.[1]
      if (!zeit || !titel) return []
      const meta = /schedule-meta">([\s\S]*?)(?:<div class="schedule-badges"|<\/div>)/.exec(li)?.[1] ?? ''
      return [{ zeit, titel: klartext(titel), meta: klartext(meta), film: li.includes('badge--film'), wiederholung: li.includes('badge--repeat') }]
    })
}

/** Tagesversatz jeder Zeile: In der Nacht zählt die Uhrzeit, sonst beginnt der nächste Tag, sobald die Uhrzeit zurückspringt (ein Tagesblock kann um 04:15 Uhr anfangen). */
function tagesVersatz(kopf: string, zeilen: Zeile[]): number[] {
  if (kopf.startsWith('Nacht ')) return zeilen.map((z) => (z.zeit < NACHT_ENDE ? 1 : 0))
  let versatz = 0
  return zeilen.map((z, i) => (versatz = i && z.zeit < zeilen[i - 1]!.zeit ? 1 : versatz))
}

type Zeitpunkt = { tag: string; zeit: string }
const minuten = (von: Zeitpunkt, bis: Zeitpunkt): number => (Date.parse(`${bis.tag}T${bis.zeit}Z`) - Date.parse(`${von.tag}T${von.zeit}Z`)) / 60_000

/** Die Sendungen eines Tagesblocks; das Ende ist der Beginn der nächsten Zeile (auch „Kein Anime“). */
function ausBlock(sender: string, kopf: string, zeilen: Zeile[], montag: string, aus: GuideLesung): void {
  const tage = blockTage(kopf).map((i) => addDays(montag, i))
  const versatz = tagesVersatz(kopf, zeilen)
  zeilen.forEach((z, i) => {
    if (z.wiederholung || z.titel === 'Kein Anime' || /\(OmU\)/i.test(z.titel)) return
    const nummern = z.film ? [undefined] : folgenNummern(z.meta)
    if (!nummern.length || !tage.length || (tage.length > 1 && nummern.length !== tage.length)) {
      aus.unklar.push(`${sender} ${kopf} ${z.zeit} ${z.titel}: ${z.meta || 'ohne Angabe'}`)
      return
    }
    nummern.forEach((nr, k) => {
      const basis = tage[tage.length > 1 ? k : 0]!
      const beginn = { tag: addDays(basis, versatz[i]!), zeit: z.zeit }
      const naechste = zeilen[i + 1]
      const ende = naechste && { tag: addDays(basis, versatz[i + 1]!), zeit: naechste.zeit }
      aus.eintraege.push({ sender, titel: z.titel, ...beginn, ...(ende && minuten(beginn, ende) <= HOECHSTENS_MINUTEN ? { ende } : {}), ...(nr === undefined ? {} : { nr }) })
    })
  })
}

/** Liest die Programmkarten eines Guides. Reine Funktion. */
export function guideEintraege(html: string, woche: { jahr: number; kw: number }): GuideLesung {
  const aus: GuideLesung = { eintraege: [], sender: [], unklar: [] }
  const montag = wochenMontag(woche.jahr, woche.kw)
  for (const karte of html.split(/(?=<h2 class="sender-card__title">)/)) {
    const kopf = klartext(/^<h2[^>]*>([\s\S]*?)<\/h2>/.exec(karte)?.[1] ?? '').toLowerCase()
    const sender = GUIDE_SENDER.find((s) => s.toLowerCase() === kopf) // der Guide schreibt „SUPER RTL“
    if (!sender) continue
    aus.sender.push(sender)
    for (const block of karte.split(/(?=<h3 class="day-title">)/).slice(1)) {
      ausBlock(sender, klartext(/^<h3[^>]*>([\s\S]*?)<\/h3>/.exec(block)?.[1] ?? ''), blockZeilen(block), montag, aus)
    }
  }
  return aus
}

/** Durchlaufende Zählung in Titel und Folge der Staffel („My Hero Academia“ 136 = Staffel 6, Folge 23); `undefined`, wenn die Reihe so weit nicht reicht. */
export function staffelDerNummer(titleId: number, nr: number, titles: Map<number, Title>): { titleId: number; nr: number } | undefined {
  const titel = titles.get(titleId)
  if (!titel?.episodes || nr <= titel.episodes) return { titleId, nr }
  const reihe = staffelReihe(titel, titles)
  const ab = reihe.findIndex((t) => t.id === titleId)
  if (ab < 0) return undefined
  let rest = nr
  for (const t of reihe.slice(ab)) {
    if (rest <= t.episodes!) return { titleId: t.id, nr: rest }
    rest -= t.episodes!
  }
  return undefined
}
