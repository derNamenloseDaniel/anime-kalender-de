import type { NewsEintrag, NewsMeldung } from '@shared/types.ts'
import { newsWert } from '@shared/news-aufmacher.ts'
import { formatDate, monthName, weekdayName } from '@shared/time.ts'
import { ARTEN, gruppeVon, type NewsGruppe } from './news-gruppen.ts'
import { anbieterDerMeldung } from './news-text.ts'
import { translate as t } from './i18n.tsx'

/**
 * **Die Meldungen eines Tages, gebündelt** (Daniel, 27.12.2026: „gruppier nach label“, „besondere überschriften je nach kontext“). Jeder Eintrag steht in genau
 * einem Bündel, dem seiner wichtigsten geltenden Meldung; seine übrigen Meldungen zeigt weiter die Zeile.
 */
export interface NewsBuendel {
  schluessel: string
  gruppe: NewsGruppe
  ueberschrift: string
  /** Die wichtigsten zuerst (`newsWert`). */
  liste: NewsEintrag[]
}

/** Ab so vielen Einträgen mit demselben Sender und Tag oder demselben neuen Anbieter bekommen sie eine eigene Überschrift. */
export const EIGENES_BUENDEL_AB = 3

/** Die Meldungen eines Eintrags in der Rangfolge der Arten. */
export const nachRang = (e: NewsEintrag): NewsMeldung[] => [...e.meldungen].sort((a, b) => ARTEN.indexOf(gruppeVon(a)) - ARTEN.indexOf(gruppeVon(b)))

/** Die Meldung, für die der Eintrag steht: die erste geltende, sonst die erste. `nur`: Mit Filter spricht er für die gewählte Art. */
export const erste = (e: NewsEintrag, nur?: NewsGruppe | null): NewsMeldung => {
  const alle = nachRang(e)
  const passend = nur ? alle.filter((m) => gruppeVon(m) === nur) : alle
  const sortiert = passend.length ? passend : alle
  return sortiert.find((m) => !m.zurueckgezogen) ?? sortiert[0]!
}

const FESTTAGE: Record<string, string> = { '12-24': 'Heiligabend', '12-25': 'Weihnachten', '12-26': 'Weihnachten', '12-31': 'Silvester', '01-01': 'Neujahr' }

/** „Silvester“, sonst „Freitag, 15. Januar“. */
const tagName = (iso: string): string => FESTTAGE[iso.slice(5, 10)] ?? `${weekdayName(iso)}, ${Number(iso.slice(8, 10))}. ${monthName(Number(iso.slice(5, 7)) - 1)}`

const istTv = (m: NewsMeldung): boolean => m.art === 'angekuendigt' && m.platform === 'tv'

/** Was Einträge verbindet, über die Art hinaus: Sender und Tag, oder der neue Anbieter. */
function kontext(m: NewsMeldung): string | undefined {
  if (m.zurueckgezogen) return undefined
  if (istTv(m) && m.datum && m.anbieter) return `tv|${m.datum.slice(0, 10)}|${m.anbieter}`
  if (gruppeVon(m) === 'neuBei' && anbieterDerMeldung(m)) return `neuBei|${anbieterDerMeldung(m)}`
  return undefined
}

/** Was nur noch Zurückgezogenes trägt, steht am Ende für sich, nicht unter den neuen Ankündigungen. */
const WEG = 'weg'

const buendelVon = (m: NewsMeldung): string => (m.zurueckgezogen ? WEG : istTv(m) ? 'tv' : gruppeVon(m))

/** Das Studio, das alle Einträge verbindet. */
const gemeinsamesStudio = (liste: NewsEintrag[]): string | undefined => (liste.every((e) => e.studio && e.studio === liste[0]!.studio) ? liste[0]!.studio : undefined)

/** „im Januar“, wenn alle Termine in einem Monat liegen, sonst „bis 2029“ oder „bis Juni 2027“. */
function zeitraum(liste: NewsEintrag[], gruppe: NewsGruppe): string {
  const tage = liste.flatMap((e) => e.meldungen.filter((m) => gruppeVon(m) === gruppe && m.datum && !m.zurueckgezogen).map((m) => m.datum!)).sort()
  const [von, bis] = [tage[0], tage.at(-1)]
  if (!von || !bis) return ''
  const monat = monthName(Number(bis.slice(5, 7)) - 1)
  if (von.slice(0, 7) === bis.slice(0, 7)) return ` im ${monat}`
  return Number(bis.slice(0, 4)) - Number(von.slice(0, 4)) > 1 ? ` bis ${bis.slice(0, 4)}` : ` bis ${monat} ${bis.slice(0, 4)}`
}

function kontextUeberschrift(schluessel: string, liste: NewsEintrag[]): string {
  const [art, a, sender] = schluessel.split('|') as [string, string, string]
  const n = liste.length
  if (art === 'tv') return t('news.b.tvTag', { tag: tagName(a), sender, n })
  const studio = gemeinsamesStudio(liste)
  return studio ? t('news.b.neuBeiStudio', { studio, anbieter: a, n }) : t('news.b.neuBei', { anbieter: a, n })
}

function artUeberschrift(schluessel: string, gruppe: NewsGruppe, liste: NewsEintrag[]): string {
  const n = liste.length
  if (schluessel === WEG) return t(n > 1 ? 'news.b.wegMehrere' : 'news.b.weg', { n })
  if (schluessel === 'tv') return t(n > 1 ? 'news.b.tvMehrere' : 'news.b.tv', { n })
  if (gruppe === 'kino' || gruppe === 'disc') return n > 1 ? t(`news.b.${gruppe}Mehrere`, { n, wann: zeitraum(liste, gruppe) }) : t(`news.b.${gruppe}`)
  if (gruppe === 'neu' || gruppe === 'angekuendigt' || gruppe === 'folgen') return t(n > 1 ? `news.b.${gruppe}Mehrere` : `news.b.${gruppe}`, { n })
  return t(`news.art.${gruppe}`)
}

const einsortieren = <K>(map: Map<K, NewsEintrag[]>, k: K, e: NewsEintrag): void => void map.set(k, [...(map.get(k) ?? []), e])

/** Die Bündel eines Tages in der Rangfolge der Arten; Fernsehtermine stehen hinter den übrigen Ankündigungen. `nur`: die gefilterte Art. */
export function buendleTag(eintraege: NewsEintrag[], nur?: NewsGruppe | null): NewsBuendel[] {
  const jeKontext = new Map<string, NewsEintrag[]>()
  for (const e of eintraege) {
    const k = kontext(erste(e, nur))
    if (k) einsortieren(jeKontext, k, e)
  }
  const buendel = new Map<string, NewsEintrag[]>()
  for (const e of eintraege) {
    const m = erste(e, nur)
    const k = kontext(m)
    const eigenes = k && jeKontext.get(k)!.length >= EIGENES_BUENDEL_AB ? k : undefined
    einsortieren(buendel, eigenes ?? buendelVon(m), e)
  }
  const rang = (b: NewsBuendel) => (b.schluessel === WEG ? ARTEN.length : 0) + ARTEN.indexOf(b.gruppe) + (b.schluessel.startsWith('tv') ? 0.5 : 0)
  return [...buendel]
    .map(([schluessel, liste]): NewsBuendel => {
      const gruppe = gruppeVon(erste(liste[0]!, nur))
      const ueberschrift = schluessel.includes('|') ? kontextUeberschrift(schluessel, liste) : artUeberschrift(schluessel, gruppe, liste)
      return { schluessel, gruppe, ueberschrift, liste: [...liste].sort((a, b) => newsWert(b) - newsWert(a)) }
    })
    .sort((a, b) => rang(a) - rang(b) || b.liste.length - a.liste.length)
}

/** Der Rest eines Bündels hinter dem Einklapper: nach Termin, sonst nach Name. */
export const nachTermin = (liste: NewsEintrag[]): NewsEintrag[] =>
  [...liste].sort((a, b) => (erste(a).datum ?? '').localeCompare(erste(b).datum ?? '') || a.titel.localeCompare(b.titel, 'de'))

/** „Sonntag, 27. Dezember“ für die Kopfzeile einer Ausgabe; mit Jahr, wenn es nicht das laufende ist. */
export const ausgabeDatum = (iso: string, heute: string): string =>
  `${weekdayName(iso)}, ${iso.slice(0, 4) === heute.slice(0, 4) ? `${Number(iso.slice(8, 10))}. ${monthName(Number(iso.slice(5, 7)) - 1)}` : formatDate(iso)}`
