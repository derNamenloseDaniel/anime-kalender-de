/**
 * **Die TV-Guides von Anime2You als Programmquelle** (N170, 27.12.2026). tv.de sperrt die Läufer seit dem 06.11.2026, und ProSieben MAXX und
 * ProSieben FUN hat keine andere Quelle: Dragon Ball und Detektiv Conan standen ohne Termine da. Der wöchentliche Guide nennt je Sender, Tag und
 * Uhrzeit Titel und Folgennummer.
 *
 * Regeln: Nur Serienfolgen („Folge 5“, „Folge 39-41“, „Folge 53, 55, 57“) der Sender ohne eigene Quelle; Filme, Wiederholungen und OmU zählen nicht.
 * Über mehrere Tage („Montag bis Mittwoch“) nur, wenn es so viele Folgen wie Tage sind. Gezählt wird durchlaufend; über die Staffelgrenze hinaus
 * zählt die spätere Staffel der Reihe. Was der Guide nicht nennt (Sport, Pause), ist keine Sichtung; nichts wird fortgeschrieben.
 */
import type { Title } from '../../shared/types.ts'
import { addDays, startOfWeek } from '../../shared/time.ts'
import { staffelReihe } from './staffel-reihe.ts'

/** Nur diese Sender: die übrigen des Guides liefern RTL+ (RTL-Gruppe) oder haben keine laufende Serie bei uns. */
export const GUIDE_SENDER = ['ProSieben MAXX', 'ProSieben FUN']

const WOCHENTAGE = ['Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag', 'Sonntag']
/** Vor dieser Uhrzeit gehört eine Sendung zur Nacht nach dem genannten Tag. */
const SENDETAG_BEGINN = '05:00'
/** Ende der letzten Sendung eines Blocks, wenn keine folgt. */
const PLATZ_MINUTEN = 25

export interface GuideEintrag {
  sender: string
  titel: string
  /** Sendetag (ISO) nach Mitternachtsregel. */
  tag: string
  zeit: string
  ende: { tag: string; zeit: string }
  nr: number
}

export interface GuideLesung {
  eintraege: GuideEintrag[]
  /** Zeilen, deren Tage und Folgen nicht zusammenpassen. */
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
      return [{ zeit, titel: klartext(titel), meta: klartext(meta), wiederholung: li.includes('badge--repeat') }]
    })
}

const nachMitternacht = (tag: string, zeit: string): string => (zeit < SENDETAG_BEGINN ? addDays(tag, 1) : tag)

function spaeter(tag: string, zeit: string, minuten: number): { tag: string; zeit: string } {
  const d = new Date(Date.parse(`${tag}T${zeit}:00Z`) + minuten * 60_000).toISOString()
  return { tag: d.slice(0, 10), zeit: d.slice(11, 16) }
}

/** Die Sendungen eines Tagesblocks; das Ende ist der Beginn der nächsten Zeile (auch „Kein Anime“). */
function ausBlock(sender: string, kopf: string, zeilen: Zeile[], montag: string, aus: GuideLesung): void {
  const tage = blockTage(kopf).map((i) => addDays(montag, i))
  zeilen.forEach((z, i) => {
    const nummern = folgenNummern(z.meta)
    if (!nummern.length || z.wiederholung || /\(OmU\)/i.test(z.titel)) return
    if (!tage.length || (tage.length > 1 && nummern.length !== tage.length)) {
      aus.unklar.push(`${sender} ${kopf} ${z.zeit} ${z.titel}: ${z.meta}`)
      return
    }
    nummern.forEach((nr, k) => {
      const basis = tage[tage.length > 1 ? k : 0]!
      const tag = nachMitternacht(basis, z.zeit)
      const naechste = zeilen[i + 1]?.zeit
      const ende = naechste ? { tag: nachMitternacht(basis, naechste), zeit: naechste } : spaeter(tag, z.zeit, PLATZ_MINUTEN)
      aus.eintraege.push({ sender, titel: z.titel, tag, zeit: z.zeit, ende, nr })
    })
  })
}

/** Liest die Programmkarten eines Guides. Reine Funktion. */
export function guideEintraege(html: string, woche: { jahr: number; kw: number }): GuideLesung {
  const aus: GuideLesung = { eintraege: [], unklar: [] }
  const montag = wochenMontag(woche.jahr, woche.kw)
  for (const karte of html.split(/(?=<h2 class="sender-card__title">)/)) {
    const sender = klartext(/^<h2[^>]*>([\s\S]*?)<\/h2>/.exec(karte)?.[1] ?? '')
    if (!GUIDE_SENDER.includes(sender)) continue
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
