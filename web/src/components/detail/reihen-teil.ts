import type { FranchiseMember } from '@shared/types.ts'
import { erscheintErst } from '@shared/logic.ts'
import { eindeutschenStaffel } from '@shared/titles.ts'
import { TITELART_WORT, titelartVon } from '@shared/titelart.ts'
import type { Translate } from '../../lib/i18n.tsx'
import { kurzName } from './reihen-regeln.ts'

/**
 * Künftig ist, was noch nicht erschienen ist: AniList sagt es selbst (`NOT_YET_RELEASED`, 2027 bei „Lord of the Mysteries 2“).
 * Der Jahresvergleich ist nur der Rückfall für Einträge ohne Status und irrt am Jahreswechsel; ein Teil ohne Synchro, der dieses Jahr anfängt,
 * zählt ebenfalls dazu („Staffel 3 — Teil 1“ beginnt am 02.10.2026 und stand mit `jpYear > jahr` bei den erschienenen).
 */
export function kuenftig(m: Pick<FranchiseMember, 'ohneSynchro' | 'jpStatus' | 'jpYear'>, jahr: number): boolean {
  return (
    m.jpStatus === 'NOT_YET_RELEASED' ||
    (m.jpStatus !== 'FINISHED' && ((m.jpYear ?? 0) > jahr || (Boolean(m.ohneSynchro) && (m.jpYear ?? 0) >= jahr)))
  )
}

/** Ein Teil, der gemessen an `today` (ISO-Tag, nie die Uhr) noch nicht erschienen ist: künftig oder mit Starttermin nach `today`. */
export function nochNichtErschienen(m: Pick<FranchiseMember, 'ohneSynchro' | 'jpStart' | 'jpStatus' | 'jpYear'>, today: string): boolean {
  return kuenftig(m, Number(today.slice(0, 4))) || erscheintErst(m, today)
}

/**
 * Ein Teil ohne belegte deutsche Synchro, der schon erschienen sein sollte: die Karte trägt „🇩🇪 ✕“, der Reiter einen gestrichelten Rand.
 * Ein künftiger oder geplanter Teil ist kein Befund, er trägt „Geplant“ (`SynchroMarke`; Daniel, 10.10.2026); sein Reiter ist aus
 * einem anderen Grund gestrichelt (`nochNichtErschienen`). Jahr und Starttermin messen sich an `today` (ISO-Tag), nie an der Uhr.
 */
export function ohneDeutscheSynchro(m: Pick<FranchiseMember, 'ohneSynchro' | 'jpStart' | 'jpStatus' | 'jpYear'>, today: string): boolean {
  return Boolean(m.ohneSynchro) && !nochNichtErschienen(m, today)
}

/**
 * Der unterscheidende Teil des Namens, nicht der ganze: Der Reihenname steht im Kopf des Panels und wird hier abgezogen.
 * Bleibt nichts übrig, steht der volle Name da (bei der ersten Staffel der Normalfall).
 * Trägt der Name einen fremden Reihennamen („Kusuriya no Hitorigoto Staffel 3 Teil 2" ohne deutschen Titel), zählt bei einer Hauptstaffel nur die Staffelangabe;
 * beim Beiwerk gehört der fremde Reihenname dazu, er unterscheidet den Eintrag von der Hauptserie.
 */
export function teilNamen(
  m: FranchiseMember,
  reihenName: string,
  hauptstaffel: boolean,
  staffelLabel: string | undefined,
): { voll: string; rest: string; kurz: string } {
  const voll = eindeutschenStaffel(m.name)
  let rest = voll.toLowerCase().startsWith(reihenName.toLowerCase())
    ? voll.slice(reihenName.length).replace(/^[\s:–—-]+/, '').trim()
    : voll
  const staffelTeil = /(?:^|\s)(Staffel\s+\d+(?:\s*[-–—]?\s*Teil\s+\d+)?)\s*$/i.exec(rest)
  if (hauptstaffel && staffelTeil && rest === voll && rest !== staffelTeil[1]) rest = staffelTeil[1]!
  /* Die erste Staffel heißt „Staffel 1", ein Teil „Staffel 1 - Teil 2". */
  const kurz = (hauptstaffel && staffelLabel) || kurzName(rest, voll)
  return { voll, rest, kurz }
}

/** Die deutsche Datumsangabe eines kommenden Teils: „ab 19.06.2026", „ab 06.2026" oder „ab 2026". */
function abDatum(deStart: string): string {
  const [jahr, monat, tag] = deStart.split('-')
  if (tag) return `ab ${tag}.${monat}.${jahr}`
  if (monat) return `ab ${monat}.${jahr}`
  return `ab ${jahr}`
}

/**
 * „Format · Jahr · n Fg." hinter dem Namen. In der Liste steht das japanische Erscheinungsjahr, denn die Liste ordnet die Teile zeitlich ein
 * (der deutsche Disc-Termin 20.11.2026 stand bei Dragon Ball Z zwischen „1986" und „1996"); ein kommender Teil behält sein „ab" mit dem deutschen Termin,
 * denn auf den wartet jemand.
 */
export function angabenZeile(m: FranchiseMember, offen: boolean, t: Translate, laufzeitMin?: number): string {
  const termin = offen && m.deStart ? abDatum(m.deStart) : m.jpYear ? String(m.jpYear) : m.deStart ? m.deStart.slice(0, 4) : ''
  const art = titelartVon({ format: m.format, episodes: m.episodes, runtimeMin: laufzeitMin })
  return [
    /* TV ohne Wort: die Staffeln der Serie sind der Normalfall der Liste. */
    m.format && m.format !== 'TV' ? (art ? TITELART_WORT[art] : m.format) : '',
    termin,
    m.episodes && m.episodes > 1 ? t('detail.folgenKurz', { n: m.episodes }) : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
