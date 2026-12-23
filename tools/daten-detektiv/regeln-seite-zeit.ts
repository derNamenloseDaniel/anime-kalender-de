/**
 * Seiten-Detektiv, zweiter Rundgang (23.12.2026): Widersprüche, die erst durch vergehende Zeit entstehen. Die Uhr ist Parameter: Die Regeln stellen
 * sie auf kommende Zeitpunkte und rechnen dort mit denselben Regeln wie heute, aber nur über die Titel, an denen sich zu diesem Zeitpunkt etwas tut.
 * Befunde: `docs/wissen/daten-detektiv/seiten-detektiv-zeit.md`.
 */
import { addDays, berlinToUtc } from '../../shared/time.ts'
import type { ReleaseEvent, Title } from '../../shared/types.ts'
import { regel, type Regel, type Treffer } from './regel.ts'
import { gruppeGegenKasten } from './regeln-seite-datenbank.ts'
import { karteVon, verpasstGegenPanel, type KartenHtml } from './regeln-seite-meldungen.ts'
import { pilleMehrAlsKasten } from './regeln-seite-panel.ts'
import { jetztVon, tagUndUhr, type SeitenBestand as Bestand } from './seite-hilfen.ts'

/** So weit voraus liegen die Zeitpunkte, an denen ein Termin erscheint (DD-48): heute und morgen. */
const TAGE_UMSCHALTEN = 1
/** So weit voraus liegt der nächste Termin eines Titels, nach dem die Seite geprüft wird (DD-49). Weiter rechnet sie mit veraltetem Datenstand. */
const TAGE_VORAUS = 14
/** Die Uhrzeiten eines Tages für DD-57: früh, mittags, abends und in der Minute, ab der ein Termin ohne Uhrzeit zählt. */
const TAGESZEITEN = ['00:01', '12:00', '18:00', '23:59']

/** Ein gestellter Zeitpunkt und die Titel, an denen sich dort etwas tut. */
export interface Zeitpunkt { jetzt: Date; titel: Set<number> }

const sammle = (punkte: Map<number, Set<number>>, zeit: Date, titelId: number): void => {
  const da = punkte.get(zeit.getTime())
  if (da) da.add(titelId)
  else punkte.set(zeit.getTime(), new Set([titelId]))
}
const sortiert = (punkte: Map<number, Set<number>>): Zeitpunkt[] => [...punkte].sort(([a], [b]) => a - b).map(([ms, titel]) => ({ jetzt: new Date(ms), titel }))

/** Kurz nach jedem Erscheinen von heute und morgen: eine Minute nach der Uhrzeit, ohne Uhrzeit kurz nach Mitternacht. Vergangenes zeigt nichts Neues. */
export function umschaltPunkte(events: ReleaseEvent[], jetzt: Date): Zeitpunkt[] {
  const { heute } = tagUndUhr(jetzt)
  const bis = addDays(heute, TAGE_UMSCHALTEN)
  const punkte = new Map<number, Set<number>>()
  for (const e of events) {
    if (e.date < heute || e.date > bis) continue
    const zeit = new Date(berlinToUtc(e.date, e.time ?? '00:00').getTime() + 60_000)
    if (zeit > jetzt) sammle(punkte, zeit, e.titleId)
  }
  return sortiert(punkte)
}

/** Der Mittag nach dem nächsten künftigen Termin eines Titels (höchstens `TAGE_VORAUS` Tage weit). */
export function nachNaechstemTermin(events: ReleaseEvent[], jetzt: Date): Zeitpunkt[] {
  const { heute } = tagUndUhr(jetzt)
  const bis = addDays(heute, TAGE_VORAUS)
  const erster = new Map<number, string>()
  for (const e of events) {
    if (e.date <= heute || e.date > bis) continue
    const alt = erster.get(e.titleId)
    if (!alt || e.date < alt) erster.set(e.titleId, e.date)
  }
  const punkte = new Map<number, Set<number>>()
  for (const [titelId, tag] of erster) sammle(punkte, berlinToUtc(addDays(tag, 1), '12:00'), titelId)
  return sortiert(punkte)
}

/** Derselbe Bestand zu einem anderen Zeitpunkt, nur mit den Titeln dieses Zeitpunkts. */
const gestellt = (b: Bestand, p: Zeitpunkt, titles: Title[]): Bestand => ({ ...b, titles, heute: tagUndUhr(p.jetzt).heute, jetzt: p.jetzt })

const stempel = (z: Date): string => {
  const { heute, uhr } = tagUndUhr(z)
  return `${heute.slice(8)}.${heute.slice(5, 7)}. ${uhr}`
}

/** Rechnet `regeln` an jedem Zeitpunkt; je Schlüssel zählt der erste Fund, und was heute schon widerspricht, meldet die tägliche Regel selbst. */
function anPunkten(b: Bestand, punkte: Zeitpunkt[], regeln: ((b: Bestand) => Regel)[]): { treffer: Treffer[]; geprueft: number } {
  const jeId = new Map(b.titles.map((t) => [t.id, t]))
  const heute = { jetzt: jetztVon(b), titel: new Set(punkte.flatMap((p) => [...p.titel])) }
  const schonHeute = new Set<string>()
  const titelVon = (ids: Set<number>): Title[] => [...ids].flatMap((id) => jeId.get(id) ?? [])
  for (const r of regeln) {
    const x = r(gestellt(b, heute, titelVon(heute.titel)))
    for (const t of x.treffer) schonHeute.add(`${x.id}|${t.schluessel}`)
  }
  const funde = new Map<string, Treffer>()
  let geprueft = 0
  for (const p of punkte) {
    const stand = gestellt(b, p, titelVon(p.titel))
    for (const r of regeln) {
      const x = r(stand)
      geprueft += x.geprueft
      for (const t of x.treffer) {
        const schluessel = `${x.id}|${t.schluessel}`
        if (!schonHeute.has(schluessel) && !funde.has(schluessel)) funde.set(schluessel, { ...t, schluessel, text: `${t.text} (Stand ${stempel(p.jetzt)})` })
      }
    }
  }
  return { treffer: [...funde.values()], geprueft }
}

/** DD-48: Sobald eine Folge erscheint, zählt „Verpasst?“ eine andere Zahl als das Panel (fällige Folge, Termin ohne Uhrzeit). */
export function verpasstBeimErscheinen(b: Bestand, karte: KartenHtml = karteVon(b)): Regel {
  const { treffer, geprueft } = anPunkten(b, umschaltPunkte(b.events, jetztVon(b)), [(x) => verpasstGegenPanel(x, karte)])
  return regel('DD-48', 'Nach dem nächsten Erscheinen zählt „Verpasst?“ anders als das Panel', 'Favorit liest „9 von 9 verpasst“, das Panel „8 Folgen erschienen“', geprueft, treffer)
}

/** DD-49: Nach dem nächsten Termin widersprechen sich Kasten, Pille und Datenbank (eine Wiederholung macht eine fertige Serie wieder „laufend“). */
export function widerspruchNachDemTermin(b: Bestand): Regel {
  const { treffer, geprueft } = anPunkten(b, nachNaechstemTermin(b.events, jetztVon(b)), [gruppeGegenKasten, pilleMehrAlsKasten])
  return regel('DD-49', 'Nach dem nächsten Termin widersprechen sich Kasten, Pille und Datenbank', 'Besucher sieht eine fertige Serie plötzlich als „1 von 11 Folgen“', geprueft, treffer)
}

/** Heute zu jeder der `TAGESZEITEN`, jedes Mal mit dem ganzen Bestand. */
export function tageszeiten(b: Bestand): Zeitpunkt[] {
  const { heute } = tagUndUhr(jetztVon(b))
  const titel = new Set(b.titles.map((t) => t.id))
  return TAGESZEITEN.map((uhr) => ({ jetzt: berlinToUtc(heute, uhr), titel }))
}

/** DD-57: „Verpasst?“ gegen das Panel im Lauf des Tages (ein Termin ohne Uhrzeit zählte hier ab 00:00, dort erst ab 23:59). */
export function verpasstImTageslauf(b: Bestand, karte: KartenHtml = karteVon(b)): Regel {
  const { treffer, geprueft } = anPunkten(b, tageszeiten(b), [(x) => verpasstGegenPanel(x, karte)])
  return regel('DD-57', 'Im Lauf des Tages zählt „Verpasst?“ anders als das Panel', 'Favorit liest „13 von 13 verpasst“, das Panel „12 von 13 erschienen“', geprueft, treffer)
}
