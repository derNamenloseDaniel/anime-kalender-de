/**
 * **Widerspruch oder zwei Sendungen?** (N151, 27.12.2026) Zwei Uhrzeiten zum selben Titel widersprechen sich nur, wenn sie dieselbe Sendung meinen:
 * gleicher Weg (Sender, Anbieter, Kanal), gleicher Tag, gleiche Folge, gleiche Fassung. Vorher zählte jeder Fernsehsender als derselbe Weg und eine Zeile
 * ohne Tag als „gleicher Tag“; 94 Zeilen trugen die Warnung, darunter die Silvester-Filme gegen ihre eigene Erstsendung am 24.12.
 *
 * Eine Disc hat keine Uhrzeit im Kalender und eine Aktion nennt ihr Ende: beide widersprechen niemandem.
 */
import { addDays, weekdayIndex } from '../../shared/time.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import { genannteTage } from './anime2you-vorschlag.ts'

/** Zwei Folgen eines Titels beginnen auf einem Sender nie dichter als das; darunter ist es dieselbe Sendung, auch wenn die Zählung abweicht. */
export const FOLGEN_ABSTAND_MINUTEN = 15
/** Eine Wiederholung am selben Tag beginnt frühestens so lange nach der ersten Sendung; näher beieinander streiten zwei Artikel um dieselbe. */
export const WIEDERHOLUNG_ABSTAND_MINUTEN = 120
/** „Donnerstag um 18:30 Uhr“ ohne Datum (TV-Guide) meint die Woche ab dem Artikel, der gleiche Wochentag danach eingeschlossen. */
export const GUIDE_TAGE = 7

const glatt = (s: string | null | undefined): string => (s ?? '').toLowerCase().replace(/[^\p{L}\d]+/gu, '')

/** Titel und Weg; beim Fernsehen ist der Sender der Weg, nicht „tv“. */
export const sendungsSchluessel = (v: GespeicherterVorschlag): string =>
  `${glatt(v.titel)}|${v.plattform ?? ''}|${glatt(v.plattform === 'tv' ? v.sender : v.plattform ? '' : v.anbieter)}`

export const hatSendezeit = (v: GespeicherterVorschlag): boolean => Boolean(v.uhrzeit) && v.plattform !== 'disc' && v.art !== 'aktion'

/** Die Tage, die eine Zeile meint: ihr Datum, sonst der genannte Wochentag in der Woche des Artikels. Leer heißt unbekannt und widerspricht nichts. */
function tageDerZeile(v: GespeicherterVorschlag): string[] {
  if (v.datum) return [v.datum]
  const wochentage = genannteTage(v.wochentage ?? '')
  const ab = v.veroeffentlicht.slice(0, 10)
  return Array.from({ length: GUIDE_TAGE + 1 }, (_, i) => addDays(ab, i)).filter((tag) => wochentage.has(weekdayIndex(tag)))
}

const minuten = (v: GespeicherterVorschlag): number => Number(v.uhrzeit!.slice(0, 2)) * 60 + Number(v.uhrzeit!.slice(3, 5))
const abstand = (a: GespeicherterVorschlag, b: GespeicherterVorschlag): number => Math.abs(minuten(a) - minuten(b))

/** „12“, „780–877“, „6 und 7“, „1 bis 3“ als Anfang und Ende; Freitext bleibt unbekannt. */
function folgen(v: GespeicherterVorschlag): [number, number] | undefined {
  const m = /^(\d+)(?: ?(?:[–-]|bis|und) ?(\d+))?$/.exec(v.folgen ?? '')
  return m ? [Number(m[1]), Number(m[2] ?? m[1])] : undefined
}

function andereFolge(a: GespeicherterVorschlag, b: GespeicherterVorschlag): boolean {
  const x = folgen(a)
  const y = folgen(b)
  if (!x || !y || abstand(a, b) < FOLGEN_ABSTAND_MINUTEN) return false
  return x[1] < y[0] || y[1] < x[0]
}

/** Die Zeile meint die Wiederholung: „Wiederholung vom …“, oder nach dem Wort steht ihre Uhrzeit („Wiederholung: 31. Dezember um 11:15 Uhr“) oder gar keine. */
function istWiederholung(v: GespeicherterVorschlag): boolean {
  const ab = v.zitat.search(/wiederholung/i)
  if (ab < 0) return false
  if (/^wiederholung vom/i.test(v.zitat.slice(ab))) return true
  const zeiten = [...v.zitat.slice(ab).matchAll(/(\d{1,2})[:.](\d{2}) ?uhr/gi)].map((m) => `${m[1]!.padStart(2, '0')}:${m[2]}`)
  return !zeiten.length || zeiten.includes(v.uhrzeit!)
}

/** Nur eine der beiden Zeilen meint die Wiederholung, und sie liegt weit genug weg. Zu derselben Sendung schreibt ein Artikel „Wiederholung“, der andere nicht. */
const ersteUndWiederholung = (a: GespeicherterVorschlag, b: GespeicherterVorschlag): boolean =>
  istWiederholung(a) !== istWiederholung(b) && abstand(a, b) >= WIEDERHOLUNG_ABSTAND_MINUTEN

/** Deutsche Fassung und Originalton starten beim Streaming oft zu zwei Zeiten; „deutsch+omu“ und „unklar“ können beide meinen. */
const andereFassung = (a: GespeicherterVorschlag, b: GespeicherterVorschlag): boolean => [a.sprache, b.sprache].sort().join() === 'deutsch,omu'
const andererKanal = (a: GespeicherterVorschlag, b: GespeicherterVorschlag): boolean => Boolean(a.kanal && b.kanal && a.kanal !== b.kanal)

/** Meinen beide Zeilen dieselbe Sendung? Vorausgesetzt ist der gleiche `sendungsSchluessel`. */
function gleicheSendung(a: GespeicherterVorschlag, b: GespeicherterVorschlag): boolean {
  if (andererKanal(a, b) || andereFassung(a, b) || andereFolge(a, b) || ersteUndWiederholung(a, b)) return false
  const tage = tageDerZeile(b)
  return tageDerZeile(a).some((tag) => tage.includes(tag))
}

/** Nennt ein Artikel beide Uhrzeiten, läuft der Titel an dem Tag zweimal; ein Artikel widerspricht sich darum nie selbst. */
const zweiSendungen = (v: GespeicherterVorschlag, w: GespeicherterVorschlag, gleicherWeg: GespeicherterVorschlag[]): boolean =>
  gleicherWeg.some(
    (x) =>
      x.uhrzeit === v.uhrzeit && gleicheSendung(x, v) && gleicherWeg.some((y) => y.artikelId === x.artikelId && y.uhrzeit === w.uhrzeit && gleicheSendung(y, w)),
  )

/** Die Zeilen, die derselben Sendung eine andere Uhrzeit geben. `gleicherWeg`: alle Zeilen mit Sendezeit und demselben `sendungsSchluessel`. */
export const widersprechende = (v: GespeicherterVorschlag, gleicherWeg: GespeicherterVorschlag[]): GespeicherterVorschlag[] =>
  gleicherWeg.filter((w) => w.uhrzeit !== v.uhrzeit && gleicheSendung(v, w) && !zweiSendungen(v, w, gleicherWeg))

const UHRZEIT_WARNUNG = 'Uhrzeit widerspricht '

/**
 * Geben zwei Artikel derselben Sendung verschiedene Uhrzeiten, trägt jeder der beiden Vorschläge eine Warnung und wird kein Termin (YAIBA am 05.11.2026: 18:25
 * im eigenen Artikel, 18:30 im Schwesterartikel zu One Piece). Gespeicherte Warnungen dieser Art werden neu gerechnet,
 * nicht ergänzt: Eine überholte sperrte den Termin sonst, bis der Artikel aus dem Bestand fällt.
 */
export function mitWiderspruechen(liste: GespeicherterVorschlag[]): GespeicherterVorschlag[] {
  const jeWeg = new Map<string, GespeicherterVorschlag[]>()
  for (const v of liste.filter(hatSendezeit)) {
    const k = sendungsSchluessel(v)
    jeWeg.set(k, [...(jeWeg.get(k) ?? []), v])
  }
  return liste.map((v) => {
    const uebrig = v.warnungen.filter((w) => !w.startsWith(UHRZEIT_WARNUNG))
    const andere = hatSendezeit(v) ? widersprechende(v, jeWeg.get(sendungsSchluessel(v))!) : []
    if (!andere.length) return uebrig.length === v.warnungen.length ? v : { ...v, warnungen: uebrig }
    return { ...v, warnungen: [...uebrig, `${UHRZEIT_WARNUNG}${andere.map((w) => `${w.uhrzeit} (Artikel ${w.artikelId})`).join(', ')} – gegenlesen`] }
  })
}
