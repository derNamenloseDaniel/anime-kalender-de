/**
 * Der Termin der TV-Karte (Daniel, 27.12.2026, Black Fox): das Datum ist die größte Schrift, daneben steht, wie lange es noch hin ist.
 * Reine Rechnung; `heute` ist ein Datum, `jetztZeit` „HH:MM", beides Berliner Zeit.
 */
import type { ReleaseEvent } from '@shared/types.ts'
import { istAusgeblieben } from '@shared/logic.ts'
import { weekdayName } from '@shared/time.ts'
import { zeitGeschaetzt } from '@shared/zeit-text.ts'
import { sendungZuTermin, type Sendung } from '@shared/laeuft-jetzt.ts'

export interface TvTermin {
  /** „2027-01-08" */
  date: string
  /** „20:15", geschätzt „≈ 20:15", ohne Uhrzeit leer. */
  zeit: string
  /** „Fg. 16 · Wiederholung · Folgentitel", leer bei einem Film. */
  was: string
  /** „in 12 Tagen", „morgen", „in 3 Std. 10 Min."; leer, wo nichts Belegtes zu sagen ist. */
  rest: string
  /** Heute angefangen, aber keine Quelle nennt das Ende: „läuft" wäre geraten. */
  begonnen?: true
}

type Punkt = Pick<ReleaseEvent, 'date' | 'time' | 'timeEstimated'>

const minuten = (uhr: string): number => Number(uhr.slice(0, 2)) * 60 + Number(uhr.slice(3, 5))

/** Bis zum Beginn: an anderen Tagen in Tagen, heute auf die Minute; eine geschätzte Uhrzeit trägt keine Minuten. */
export function restBis(e: Punkt, heute: string, jetztZeit: string): string {
  const tage = Math.round((Date.parse(e.date) - Date.parse(heute)) / 864e5)
  if (tage > 0) return tage === 1 ? 'morgen' : `in ${tage} Tagen`
  if (tage < 0 || !e.time || zeitGeschaetzt(e) || e.time <= jetztZeit) return ''
  const n = minuten(e.time) - minuten(jetztZeit)
  const teile = [n >= 60 ? `${Math.floor(n / 60)} Std.` : '', n % 60 ? `${n % 60} Min.` : '']
  return `in ${teile.filter(Boolean).join(' ')}`
}

/**
 * Der letzte Termin, der heute schon angefangen hat und dessen Ende keine Quelle nennt. ProSieben MAXX steht seit dem 20.11.2026 in keinem
 * gelesenen Programm: Ohne diesen Zustand verschwände die Karte samt Livestream genau zum Filmbeginn.
 */
export function begonnenOhneEnde<E extends ReleaseEvent>(termine: E[], sendungen: Sendung[], heute: string, jetztZeit: string): E | undefined {
  const e = termine.filter((x) => x.date === heute && x.time && x.time <= jetztZeit && !istAusgeblieben(x)).at(-1)
  return e && !zeitGeschaetzt(e) && !sendungZuTermin(sendungen, e) ? e : undefined
}

/** „08.01." */
export const kurzerTag = (date: string): string => `${date.slice(8, 10)}.${date.slice(5, 7)}.`

/** „Heute 20:15 Uhr", „Fr 08.01. · 20:15 Uhr"; ohne Uhrzeit nur der Tag. */
export function terminGross({ date, zeit }: Pick<TvTermin, 'date' | 'zeit'>, heute: string): string {
  const uhr = zeit && `${zeit} Uhr`
  if (date === heute) return ['Heute', uhr].filter(Boolean).join(' ')
  return [`${weekdayName(date, true)} ${kurzerTag(date)}`, uhr].filter(Boolean).join(' · ')
}
