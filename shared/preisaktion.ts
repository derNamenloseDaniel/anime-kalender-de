/**
 * **Preisaktionen eines Shops** (Daniel, 09.12.2026: Akiba Pass Shop, Banana Fish, Adventskalender-Türchen 8 „nur heute“).
 *
 * Eine Aktion hängt an Titeln und an einem Anbieter (Shop). Sie gilt bis `ende` (Berliner Ortszeit); danach zeigt die Seite sie nicht
 * mehr, ohne neuen Bau (die Seite prüft das Ende gegen die Uhr), der Eintrag bleibt als Beleg in `data/aktionen.yaml`.
 * Kein Preis ohne Beleg: `preis` steht nur, wenn die Quelle ihn nennt. Shop-Adressen tragen nie einen Partner-Zusatz (`ref=` …),
 * die Seite ist nichtkommerziell.
 */
import { berlinToUtc } from './time.ts'

/** Welche Disc-Variante ein Produkt ist (Art und Nummer wie im Disc-Bereich, Limited ja/nein). */
export interface AktionDisc {
  art: 'gesamt' | 'box' | 'vol' | 'film'
  nummer?: number
  limited?: boolean
}

export interface AktionProdukt {
  /** Wie die Quelle das Produkt nennt, kurz („Blu-ray Band 1“). */
  name: string
  /** Produktseite im Shop, ohne Partner-Zusatz; fehlt, wenn die Quelle keine nennt. */
  url?: string
  /** Nur bei Disc-Produkten: die Variante, deren Pille im Aktionsbereich steht und zum Shop führt. */
  disc?: AktionDisc
  /** Nur mit Beleg in der Quelle, wörtlich („19,99 €“). */
  preis?: string
}

export interface Preisaktion {
  id: string
  /** Der Shop, wie die Quelle ihn nennt („Akiba Pass Shop“). */
  anbieter: string
  titleIds: number[]
  /** `JJJJ-MM-TT` oder `JJJJ-MM-TT HH:MM`, Berliner Ortszeit; fehlt, wenn die Quelle keinen Beginn nennt. */
  beginn?: string
  /** `JJJJ-MM-TT HH:MM`, Berliner Ortszeit. */
  ende: string
  /** Anlass in zwei, drei Wörtern („Adventskalender, Türchen 8“). */
  anlass?: string
  produkte: AktionProdukt[]
  /** Artikel, der die Aktion meldet; verlinkt nur in News und Beleg, nie an der Pille. */
  quelle: string
  /** Veröffentlichungstag des Artikels (`JJJJ-MM-TT`): der Tag der News-Meldung. */
  gemeldetAm: string
  /** Wörtlich aus der Quelle. */
  zitat: string
  /** Was an der Quelle offen oder nicht gegengelesen ist. */
  unsicher?: string
}

/** Kennzeichnung einer Aktion mit `unsicher` in News und Mail (Prüfer 09.12.2026: Unsicheres kennzeichnen, nicht als Tatsache zeigen). */
export const AKTION_UNGEPRUEFT = 'Einzelheiten (Produkte, Uhrzeit) noch nicht an der Quelle gegengelesen.'

/** Partner- und Werbe-Zusätze, die nie in eine Adresse der Seite gehören. */
const PARTNER = /^(?:ref|tag|aff|affiliate|partner|utm_[a-z]+|campaign|ascsubtag)$/i

/** Die Adresse ohne Partner-Zusatz (`?ref=ANIME2YOU`); eine kaputte Adresse bleibt, wie sie ist. */
export function ohneAffiliate(url: string): string {
  try {
    const u = new URL(url)
    for (const k of [...u.searchParams.keys()]) if (PARTNER.test(k)) u.searchParams.delete(k)
    return u.toString().replace(/\?$/, '')
  } catch {
    return url
  }
}

/** Der Zeitpunkt (ms) einer Angabe `JJJJ-MM-TT HH:MM` in Berliner Ortszeit; ohne Uhrzeit Tagesbeginn. */
export function berlinMs(wert: string): number {
  const [tag, zeit] = wert.split(' ')
  return berlinToUtc(tag!, zeit ?? '00:00').getTime()
}

/** Läuft die Aktion zum Zeitpunkt `jetzt`? Das Ende zählt bis einschließlich der genannten Minute („bis 23:59 Uhr“). */
export function aktionLaeuft(a: Pick<Preisaktion, 'beginn' | 'ende'>, jetzt: number): boolean {
  if (a.beginn && jetzt < berlinMs(a.beginn)) return false
  return jetzt < berlinMs(a.ende) + 60_000
}

/** Die laufenden Aktionen eines Titels. */
export function laufendeAktionen(liste: readonly Preisaktion[], titleId: number, jetzt: number): Preisaktion[] {
  return liste.filter((a) => a.titleIds.includes(titleId) && aktionLaeuft(a, jetzt))
}

/** Millisekunden bis zum nächsten Ende einer laufenden Aktion — dann zeichnet die Seite neu; undefined ohne laufende. */
export function bisZumEnde(liste: readonly Preisaktion[], jetzt: number): number | undefined {
  const enden = liste.filter((a) => aktionLaeuft(a, jetzt)).map((a) => berlinMs(a.ende) + 60_000 - jetzt)
  return enden.length ? Math.min(...enden) : undefined
}

/** „08.12. 23:59“ */
export function endeKurz(ende: string): string {
  const [tag, zeit] = ende.split(' ')
  const [, m, t] = tag!.split('-')
  return `${t}.${m}.${zeit ? ` ${zeit}` : ''}`
}

/**
 * Passt ein Disc-Produkt der Aktion auf eine Variante des Disc-Bereichs? Eine Sammelangabe „Standard & Limited“ (Banana Fish Vol. 1 im
 * Bestand) ist keine der beiden Ausgaben und bleibt bei ihrem Händler, sobald das Produkt `limited` festlegt.
 */
export function produktPasst(d: AktionDisc, v: { art: string; nummer?: number; edition: string }): boolean {
  if (d.art !== v.art || d.nummer !== v.nummer) return false
  if (d.limited === undefined) return true
  const limited = /limited/i.test(v.edition)
  if (limited && /standard/i.test(v.edition)) return false
  return d.limited === limited
}

type Roh = Record<string, unknown>

function produktFehler(p: Roh, i: number): string[] {
  const fehler: string[] = []
  if (typeof p.name !== 'string' || !p.name.trim()) fehler.push(`produkte[${i}].name fehlt`)
  if (p.url !== undefined) {
    if (typeof p.url !== 'string' || !/^https:\/\/[^\s/]+\//.test(p.url)) fehler.push(`produkte[${i}].url ist keine https-Adresse`)
    else if (ohneAffiliate(p.url) !== p.url) fehler.push(`produkte[${i}].url trägt einen Partner-Zusatz – entfernen`)
  }
  return fehler
}

/** Alles, was an einem Eintrag von `data/aktionen.yaml` nicht stimmt; leer = in Ordnung. */
export function aktionFehler(e: Roh, ids: Set<string> = new Set()): string[] {
  const fehler: string[] = []
  const text = (f: string): boolean => typeof e[f] === 'string' && (e[f] as string).trim() !== ''
  if (!text('id') || ids.has(e.id as string)) fehler.push('id fehlt oder kommt doppelt vor')
  if (!text('anbieter')) fehler.push('anbieter fehlt')
  if (!Array.isArray(e.titleIds) || !e.titleIds.length || !e.titleIds.every(Number.isInteger)) fehler.push('titleIds fehlt')
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(String(e.ende ?? ''))) fehler.push('ende ist kein „JJJJ-MM-TT HH:MM“')
  if (e.beginn !== undefined && !/^\d{4}-\d{2}-\d{2}( \d{2}:\d{2})?$/.test(String(e.beginn))) fehler.push('beginn ist kein „JJJJ-MM-TT[ HH:MM]“')
  if (!/^https:\/\/[^\s/]+\//.test(String(e.quelle ?? ''))) fehler.push('quelle ist keine https-Adresse')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(e.gemeldetAm ?? ''))) fehler.push('gemeldetAm ist kein JJJJ-MM-TT')
  if (!text('zitat')) fehler.push('zitat fehlt')
  if (!Array.isArray(e.produkte) || !e.produkte.length) fehler.push('produkte fehlt')
  else (e.produkte as Roh[]).forEach((p, i) => fehler.push(...produktFehler(p, i)))
  return fehler
}
