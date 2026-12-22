/**
 * **Weiche: Disc-Tabellen liest der Leser, nicht Claude** (22.12.2026, Issue 7764 Abschnitt 14). Die Aussageart `disc` ist scharf
 * (`SCHARFE_ARTEN` in `anime2you-leser.ts`); ein Artikel, der nur aus solchen Tabellen besteht, braucht keine Claude-Lesung. Der Leser schreibt
 * dieselbe Antwortdatei, die Claude schriebe, und sie geht durch dieselbe Gegenprobe (`pruefeVorschlag`): besteht eine Zeile sie nicht, liest Claude.
 *
 * „Nichts Offenes“ heißt: Jede Tabellenzeile wurde gelesen und trägt einen Tag, und der Text daneben nennt keinen anderen Titel, keinen anderen Monat und
 * kein Wort, das eine weitere Aussage ankündigt (Fassung, Folgen, Stream, Sender, Kino, Aktion, Verschiebung). Im Zweifel liest Claude; der Grund steht im Log.
 */
import { decodeEntities } from './feed.ts'
import { aktionsSignal } from './anime2you-aktion.ts'
import { artikelText } from './anime2you-artikel.ts'
import { istScharf, leserVorschlag, SCHARFE_ARTEN } from './anime2you-leser.ts'
import type { Aussage, AussageArt, Verwerfungen } from './aussagen.ts'
import { artikelZeilen } from './sammelartikel.ts'
import { aussagenAusArtikel } from './sammelartikel-lauf.ts'
import { pruefeVorschlag } from './anime2you-vorschlag.ts'

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')

/** Kopf einer Disc-Tabelle in einer Zeile oder als drei Zellen. */
const TABELLENKOPF = /^Titel\s*Termin\s*Format$/
/** Zeilen, die nie eine Aussage tragen: der Verlagskopf über der Tabelle und der Urheberhinweis. */
const RAND = /^[^»«·]{2,60}:$|^©/
/** Kündigt neben der Tabelle etwas an, das der Disc-Leser nicht liest. */
const OFFENES_WORT = /deutsch(?!land)|synchron|vertonung|untertitel|\bomu\b|\bdub\b|episode|\bfolgen?\b|stream|simulcast|netflix|prime video|disney\+|\badn\b|aniverse|joyn|rtl|\bwow\b|pluto|sat\.1|prosieben|fernseh|\btv\b|kino|verschieb|verschoben|entfällt|abgesagt/i
const MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember']
const MONAT_IM_TEXT = new RegExp(String.raw`(?<!\p{L})(${MONATE.join('|')})(?!\p{L})`, 'giu')
const TAG_IM_TEXT = /\b\d{1,2}\.\s?(\d{1,2})\./g
/** Verwerfungen des Lesers, die keine Zeile verlieren: dem Kopf fehlt nur der Verlag. */
const HARMLOS = new Set(['tabelle-ohne-verlagskopf'])
/** Dahinter stehen Newsticker und Kommentare (wie in `artikelText`). */
const TEXTENDE = 'Artikel teilen'
/** „9. Dezember 2026 um 18:05 Uhr Von Vorname Nachname“ vor dem ersten Satz: der Tag der Meldung, kein Termin. */
const AUTORZEILE = /^\d{1,2}\. \p{L}+ \d{4} um \d{1,2}:\d{2} Uhr/u
/** „Jetzt vorbestellen:“ über der Tabelle ist kein Verlag. */
const KEIN_VERLAG = /^(?:jetzt|neu|alle|ab|weitere)\b/i

/** Die Zeilen neben den Tabellen (Einleitung, Nachsatz): ohne Tabellenkopf, gelesene Reihen, Verlagsköpfe und Urheberhinweis. */
export function textNebenTabelle(zeilen: string[], aussagen: Aussage[]): string[] {
  const reihen = new Set(aussagen.flatMap((a) => a.zitat.split('\n')))
  const rest: string[] = []
  for (let i = 0; i < zeilen.length; i++) {
    const drei = zeilen.slice(i, i + 3).join(' ')
    if (reihen.has(drei) || TABELLENKOPF.test(drei)) i += 2
    else if (!reihen.has(zeilen[i]!) && !TABELLENKOPF.test(zeilen[i]!) && !RAND.test(zeilen[i]!)) rest.push(zeilen[i]!.replace(AUTORZEILE, ''))
  }
  return rest
}

/** Was der Text neben den Tabellen sonst noch sagt, oder `undefined`, wenn nichts offen ist. */
export function offenNebenTabelle(text: string, aussagen: Aussage[]): string | undefined {
  const wort = OFFENES_WORT.exec(text)?.[0] ?? aktionsSignal(text)[0]
  if (wort) return `Text nennt „${wort.trim()}“`
  const namen = aussagen.map((a) => glatt(`${a.titel} ${a.zusatz ?? ''}`))
  const fremd = [...text.matchAll(/»([^«]+)«/g)].map((m) => m[1]!).find((t) => !namen.some((n) => n.startsWith(glatt(t))))
  if (fremd) return `Titel „${fremd}“ steht in keiner Tabelle`
  const monate = new Set(aussagen.map((a) => Number(a.datum?.slice(5, 7))))
  const genannt = [...[...text.matchAll(MONAT_IM_TEXT)].map((m) => MONATE.indexOf(m[1]!.toLowerCase()) + 1), ...[...text.matchAll(TAG_IM_TEXT)].map((m) => Number(m[1]))]
  const andererMonat = genannt.find((m) => !monate.has(m))
  return andererMonat ? `Text nennt den Monat ${andererMonat}, die Tabelle nicht` : undefined
}

export interface Weichenartikel {
  url: string
  titel: string
  veroeffentlicht: string
  html: string
}

/** Die Antwort des Lesers im Format der Claude-Antwort (`ergebnis/<id>.json`), oder warum Claude den Artikel lesen muss. */
export function leserAntwort(k: Weichenartikel, arten: ReadonlySet<AussageArt> = SCHARFE_ARTEN): { vorschlaege: Record<string, unknown>[] } | { grund: string } {
  if (!arten.size) return { grund: 'Leser ausgeschaltet' }
  const verworfen: Verwerfungen = {}
  const zeilen = artikelZeilen(k.html).split(TEXTENDE)[0]!
  const aussagen = aussagenAusArtikel(zeilen, { url: k.url, veroeffentlicht: k.veroeffentlicht, ueberschrift: decodeEntities(k.titel).replace(/[»«]/g, '') }, verworfen)
  if (!aussagen.length) return { grund: 'kein Sammelartikel' }
  const schatten = aussagen.find((a) => !istScharf(a, arten))
  if (schatten) return { grund: `Aussageart ${schatten.art} ist nicht scharf` }
  const verlust = Object.keys(verworfen).find((g) => !HARMLOS.has(g))
  if (verlust) return { grund: `Leser hat etwas ausgelassen: ${verlust}` }
  const text = textNebenTabelle(zeilen.split('\n').map((z) => z.trim()).filter(Boolean), aussagen)
  const offen = offenNebenTabelle([k.titel, ...text].join('\n'), aussagen)
  if (offen) return { grund: offen }
  const bezug = { text: artikelText(k.html), titel: k.titel, veroeffentlicht: k.veroeffentlicht }
  const vorschlaege: Record<string, unknown>[] = []
  for (const a of aussagen) {
    const v = leserVorschlag(a)
    if ('grund' in v) return { grund: `${a.titel}: ${v.grund}` }
    const { titel, zitat, art, sprache, plattform, datum } = v.v
    const roh = { titel, zitat, art, sprache, plattform, datum, uhrzeit: null, anbieter: a.verlag && !KEIN_VERLAG.test(a.verlag) ? a.verlag : null, sender: null, wochentage: null, folgen: null, unsicher: null }
    const geprueft = pruefeVorschlag(roh, bezug)
    if ('grund' in geprueft) return { grund: `${a.titel}: Gegenprobe: ${geprueft.grund}` }
    vorschlaege.push(roh)
  }
  return { vorschlaege }
}
