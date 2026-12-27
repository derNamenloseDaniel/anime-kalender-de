/**
 * **Der Tag einer Programmzeile steht über der Liste, nicht in der Zeile** (N135, Silvester 2026: sechs Filme fehlten). Anime2You schreibt
 * „Anime-Filme am 31. Dezember 2026:“ und darunter „07:30 Uhr: »Titel«“. Das Modell zitiert die Zeile, der Tag steht nicht darin. Hier wird er aus dem
 * Artikel gelesen: Datumszeile über der Liste, sonst der einzige Tag aus Überschrift oder Einleitung. Ist er nicht eindeutig, gibt es keinen.
 */
import { findDates } from './feed.ts'

/** „07:30 Uhr: »Titel«“; die Uhrzeit zweistellig oder einstellig. */
const PROGRAMMZEILE = /^(\d{1,2}):(\d{2}) Uhr:?\s*»([^«]+)«/
/** Jede Uhrzeitangabe mit Titel im Zitat: zwei davon heißen zwei Sendungen. */
const IM_ZITAT = /\d{1,2}:\d{2} Uhr:?\s*»/g
/** Zeilen unter dem Titelkopf eines ausführlichen Blocks: die Zeile darüber gehört dann nicht zur kompakten Liste. */
const EIGENSCHAFT = /^(?:Laufzeit|Sprache|Hinweis|Stream|Episoden?|Sendezeit|Wiederholung):/
/** „9. Dezember 2026 um 18:05 Uhr“ ist der Tag der Meldung, kein Sendetag. */
const AUTORZEILE = /^\d{1,2}\. \p{L}+ \d{4} um \d{1,2}:\d{2} Uhr$/u
/** Eine Zeile, die nur aus dem Datum besteht („Donnerstag, 31. Dezember“). */
const NUR_DATUM = /^(?:\p{L}+, )?(?:den |dem )?\d{1,2}\. \p{L}+(?: \d{4})?$/u
/** Mehr als ein Tag, den `findDates` nur halb läse („24. bis 26. Dezember“), oder ein Takt. */
const SPANNE_ODER_TAKT = /\d{1,2}\.\s*(?:bis|und|&|–|-|\/|,)\s*(?:zum\s+)?\d{1,2}\.|\bbis\b|\bvom\b|täglich|jeweils|werktags|(?:montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag)s\b/i
/** Bezugstage, die erst mit dem Lesedatum ein Tag wären: nichts raten. */
const RELATIV = /\bheut(?:e|ige[rsn]?)\b|\bmorg(?:en|ige[rsn]?)\b|\bgestern\b/i
/** Eine Zeile über der Liste, die selbst einen Sendeplan nennt (dann gilt keine Angabe von anderswo). */
const PLANKOPF = /\bUhr\b|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag/i

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')
const schluessel = (std: string, min: string, titel: string): string => `${Number(std)}:${min}|${glatt(titel)}`
const minuten = (zeile: string): number => {
  const m = PROGRAMMZEILE.exec(zeile)!
  return Number(m[1]) * 60 + Number(m[2])
}

/** Die verschiedenen Tage einer Zeile; „Silvester“ und „Heiligabend“ sind Tage. */
function tage(zeile: string, veroeffentlicht: string): string[] {
  const mitFest = zeile.replace(/\bSilvester(?:abend)?\b/gi, '31. Dezember').replace(/\bHeiligabend\b/gi, '24. Dezember')
  return [...new Set(findDates(mitFest, veroeffentlicht, true).flatMap((d) => (d.iso ? [d.iso] : [])))]
}

const einziger = (liste: string[]): string | undefined => (new Set(liste).size === 1 ? liste[0] : undefined)

/** Der Tag einer Datumszeile (endet mit „:“ oder ist nur das Datum); sonst undefined. */
function kopfTag(zeile: string, veroeffentlicht: string): string | undefined {
  if (!(zeile.endsWith(':') || NUR_DATUM.test(zeile)) || SPANNE_ODER_TAKT.test(zeile) || RELATIV.test(zeile)) return undefined
  return einziger(tage(zeile, veroeffentlicht))
}

/** Ohne Datumszeile: der einzige Tag des ganzen Artikels, genannt in Überschrift oder Einleitung. */
function tagDesArtikels(zeilen: string[], ueberschrift: string, veroeffentlicht: string): string | undefined {
  const alle = [ueberschrift, ...zeilen]
  if (alle.some((z) => SPANNE_ODER_TAKT.test(z) || RELATIV.test(z))) return undefined
  const ersteListe = zeilen.findIndex((z) => PROGRAMMZEILE.test(z))
  const oben = [ueberschrift, ...zeilen.slice(0, ersteListe)].flatMap((z) => tage(z, veroeffentlicht))
  const tag = einziger(alle.flatMap((z) => tage(z, veroeffentlicht)))
  return tag && oben.includes(tag) ? tag : undefined
}

interface Artikel {
  zeilen: string[]
  ueberschrift: string
  veroeffentlicht: string
}

/** Der Tag der Zeile `i` einer kompakten Liste: aufwärts bis zur ersten Zeile, die keine Programmzeile ist. */
function tagDerListe(a: Artikel, i: number): string | undefined {
  let kopf = i - 1
  while (kopf >= 0 && PROGRAMMZEILE.test(a.zeilen[kopf]!)) kopf--
  const bisHier = a.zeilen.slice(kopf + 1, i + 1).map(minuten)
  /* Läuft die Uhr rückwärts, liegt die Zeile nach Mitternacht: Ob der Artikel sie zum Tag davor zählt, sagt die Liste nicht. */
  if (bisHier.some((m, n) => n > 0 && m < bisHier[n - 1]!)) return undefined
  const zeile = a.zeilen[kopf] ?? ''
  const tag = kopfTag(zeile, a.veroeffentlicht)
  if (tag) return tag
  return tage(zeile, a.veroeffentlicht).length || PLANKOPF.test(zeile) ? undefined : tagDesArtikels(a.zeilen, a.ueberschrift, a.veroeffentlicht)
}

/**
 * Der Tag zur zitierten Programmzeile, `JJJJ-MM-TT`; undefined, wo das Zitat nicht mit genau einer Zeile „HH:MM Uhr: »Titel«“ mit der Uhrzeit des
 * Vorschlags beginnt (ein Datum davor trägt das Zitat selbst) oder der Artikel dafür nicht genau einen Tag nennt.
 */
export function tagDerProgrammzeile(v: { zitat: string; uhrzeit: string | null }, bezug: { text: string; titel?: string; veroeffentlicht: string }): string | undefined {
  const erste = PROGRAMMZEILE.exec(v.zitat)
  if (!erste || v.zitat.match(IM_ZITAT)!.length !== 1 || `${erste[1]!.padStart(2, '0')}:${erste[2]}` !== v.uhrzeit) return undefined
  const gesucht = schluessel(erste[1]!, erste[2]!, erste[3]!)
  const zeilen = bezug.text.split('\n').map((z) => z.trim()).filter((z) => z && !AUTORZEILE.test(z))
  const a: Artikel = { zeilen, ueberschrift: bezug.titel ?? '', veroeffentlicht: bezug.veroeffentlicht }
  const treffer = zeilen.flatMap((z, i) => {
    const m = PROGRAMMZEILE.exec(z)
    return m && schluessel(m[1]!, m[2]!, m[3]!) === gesucht ? [i] : []
  })
  /* Die kompakte Liste entscheidet; ohne sie nur eine Datumszeile unmittelbar über dem Block. */
  const liste = treffer.filter((i) => !EIGENSCHAFT.test(zeilen[i + 1] ?? ''))
  const gefunden = liste.length ? liste.map((i) => tagDerListe(a, i)) : treffer.map((i) => kopfTag(zeilen[i - 1] ?? '', a.veroeffentlicht))
  return gefunden.every((t): t is string => Boolean(t)) ? einziger(gefunden) : undefined
}
