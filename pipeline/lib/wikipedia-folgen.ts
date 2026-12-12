/**
 * **Deutsche Folgentitel und Nummern aus den Episodenlisten der de.wikipedia** (19.09.2026).
 *
 * Das TV-Programm (RTL+, tv.de) nennt je Sendung nur den Folgentitel, keine Nummer.
 * Die Episodenlisten der deutschsprachigen Wikipedia führen je Folge Gesamtnummer
 * (`NR_GES`), Nummer in der Staffel (`NR_ST`), den deutschen Titel (`DT`) und die
 * deutschsprachige Erstausstrahlung (`EAD`) — über die Vorlagen `Episodenlisteneintrag`
 * und `Episodenlisteneintrag2`, beide mit denselben Feldern. Gemessen an Dragon Ball
 * Super: 131 von 131 Folgen mit deutschem Titel und Datum.
 *
 * Verglichen werden Titel über `folgenKern` aus `shared/folgen-zuordnung.ts`.
 * Hier steht nur das Zerlegen, ohne Netz — `fetch-wikipedia-folgen.ts` holt, und
 * `check-logic.ts` prüft es an einem Ausschnitt.
 */
import { istKalenderTag } from './kalender-tag.ts'

export type WikiFolge = { nr: number; st?: number; dt: string; ead?: string }

const MONATE: Record<string, number> = {
  jan: 1, januar: 1, jän: 1, jänner: 1,
  feb: 2, februar: 2,
  mär: 3, märz: 3, mrz: 3,
  apr: 4, april: 4,
  mai: 5,
  jun: 6, juni: 6,
  jul: 7, juli: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10,
  nov: 11, november: 11,
  dez: 12, dezember: 12,
}

/** „4. Sep. 2017", „4. September 2017" → „2017-09-04"; sonst undefined — auch für einen Tag, den es im Kalender nicht gibt („30. Februar 2016"). */
export function wikiDatum(roh: string): string | undefined {
  const m = /(\d{1,2})\.\s*([A-Za-zÄÖÜäöü]+)\.?\s+(\d{4})/.exec(bereinigen(roh))
  if (!m) return undefined
  const monat = MONATE[m[2]!.toLowerCase()]
  if (!monat) return undefined
  if (!istKalenderTag(Number(m[3]), monat, Number(m[1]))) return undefined
  return `${m[3]}-${String(monat).padStart(2, '0')}-${m[1]!.padStart(2, '0')}`
}

/** Wiki-Auszeichnung weg, lesbarer Text bleibt. */
export function bereinigen(s: string): string {
  let t = s
    .replace(/<ref[^>]*\/>/gi, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
  /* Vorlagen von innen nach außen entfernen; `{{lang|…|Text}}` behält den Text. */
  for (let i = 0; i < 5 && t.includes('{{'); i++)
    t = t.replace(/\{\{\s*lang\s*\|[^|{}]*\|([^{}]*)\}\}/gi, '$1').replace(/\{\{[^{}]*\}\}/g, '')
  return t
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/'{2,}/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Alle Folgen einer Seite, in Seitenreihenfolge; Einträge ohne Gesamtnummer oder Titel fallen weg. */
export function folgenAusWikitext(text: string): WikiFolge[] {
  const aus: WikiFolge[] = []
  const teile = text.split(/\{\{\s*Episodenlisteneintrag2?\s*(?=\n|\|)/).slice(1)
  for (const teil of teile) {
    const felder: Record<string, string> = {}
    for (const m of teil.matchAll(/^\s*\|\s*([A-Z_]+[0-9]?)\s*=(.*)$/gm)) felder[m[1]!] ??= m[2]!
    const nr = Number(bereinigen(felder.NR_GES ?? ''))
    const dt = bereinigen(felder.DT ?? '')
    if (!Number.isInteger(nr) || nr < 1 || !dt) continue
    const st = Number(bereinigen(felder.NR_ST ?? ''))
    const ead = wikiDatum(felder.EAD ?? '')
    aus.push({ nr, ...(Number.isInteger(st) && st > 0 ? { st } : {}), dt, ...(ead ? { ead } : {}) })
  }
  return aus
}

/** Eine Tabellenzelle: die Attribute vor dem `|` (`rowspan`, `style`) getrennt vom bereinigten Inhalt. */
function tabellenZelle(roh: string): { inhalt: string; attribute: string } {
  const m = /^([^|[{]*=[^|[{]*)\|(?!\|)(.*)$/s.exec(roh)
  return { inhalt: bereinigen(m ? m[2]! : roh), attribute: m?.[1] ?? '' }
}

/**
 * Die Spalte „Laufnummer“ (oder „Gesamt…“) aus der Kopfzeile, ab 0; -1 ohne sie (Conan, One Piece: „Nr.“).
 * Kopfzeile ist die erste Zeile mit Zellen (eine Überschrift `|+` ist keine): `!`-Zellen oder, wie bei Super Wings, fett gesetzte `|`-Zellen.
 * Nur sie wird gelesen: ein Titel „Gesamt…“ in einer Datenzeile macht keine Spalte zur Laufnummer.
 */
function laufnummerSpalte(koerper: string): number {
  const zellenVon = (teil: string) =>
    teil
      .split('\n')
      .filter((l) => /^[!|]/.test(l) && !/^\|[+}]/.test(l))
      .flatMap((l) => l.slice(1).split(/\|\||!!/))
      .map((z) => tabellenZelle(z).inhalt)
  const kopf = koerper.split(/^\|-.*$/m).map(zellenVon).find((z) => z.length) ?? []
  return kopf.findIndex((z) => /^(laufnummer|gesamt)/i.test(z))
}

/**
 * Nummer und Nummer in der Staffel einer Zeile. Ohne Laufnummer-Spalte: die erste Zelle ist `nr`, eine zweite Zahl davor `st`
 * (Conan: japanische und deutsche Nummer). Mit Laufnummer-Spalte (Super Wings, 10.12.2026): deren Wert ist `nr`, die erste andere
 * Zahlenzelle vor dem Titel `st`; ohne Zahl in der Laufnummer fällt die Zeile weg (`undefined`) statt eine Staffelnummer zu raten.
 */
function zeilenNummern(zellen: string[], zahlen: number, lauf: number): { nr: number; st?: number } | undefined {
  if (lauf < 0) return { nr: Number(zellen[0]), ...(zahlen > 1 ? { st: Number(zellen[1]) } : {}) }
  if (!/^\d+$/.test(zellen[lauf] ?? '')) return undefined
  const vorn = Array.from({ length: zahlen }, (_, i) => i).find((i) => i !== lauf)
  return { nr: Number(zellen[lauf]), ...(vorn !== undefined ? { st: Number(zellen[vorn]) } : {}) }
}

/**
 * Die Zeilen nach der letzten `!`-Kopfzeile im Stück vor dem ersten `|-`: steht die erste Datenzeile direkt hinter dem Kopf
 * (ohne `|-`), ist sie hier. Ohne `!`-Zeile (Kopf aus fetten `|`-Zellen, Super Wings) bleibt es leer: Kopfzellen sind keine Daten.
 */
function zeilenNachKopf(anfang: string): string {
  const zeilen = anfang.split('\n')
  const kopf = zeilen.findLastIndex((l) => l.startsWith('!'))
  return kopf < 0 ? '' : zeilen.slice(kopf + 1).join('\n')
}

/**
 * **Episodenlisten als Tabelle** (Detektiv Conan, 19.09.2026): je Zeile japanische und
 * deutsche Nummer, deutscher Titel, Originaltitel, Erstausstrahlung Japan und deutschsprachig.
 * Gelesen werden nur Tabellen mit einer Spalte „Deutscher Titel". Die Nummer ist die erste
 * Zahlenzelle (japanische Zählung, wie AniList) — hat die Tabelle eine Spalte „Laufnummer“
 * (Super Wings: je Staffel eine Tabelle, „Folge“ zählt ab 1), gilt deren Wert (`zeilenNummern`); der Titel die erste Zelle danach, die
 * deutsche Erstausstrahlung die letzte Datumszelle — nur wenn es zwei gibt, sonst ist
 * unklar, welches Land sie meint. Eine Zelle mit `rowspan` gilt für die folgenden Zeilen
 * mit (Conan teilt japanische Doppelfolgen in zwei deutsche).
 */
export function folgenAusTabellen(text: string): WikiFolge[] {
  const aus: WikiFolge[] = []
  for (const tabelle of text.split(/^\{\|/m).slice(1)) {
    const koerper = tabelle.split(/^\|\}/m)[0]!
    if (!/Deutscher Titel/i.test(koerper.split(/^\|-/m).slice(0, 3).join(''))) continue
    const lauf = laufnummerSpalte(koerper)
    const offen = new Map<number, { inhalt: string; rest: number }>()
    const teile = koerper.split(/^\|-.*$/m)
    for (const zeile of [zeilenNachKopf(teile[0]!), ...teile.slice(1)]) {
      const roh = zeile
        .split('\n')
        .filter((l) => l.startsWith('|') && !l.startsWith('|+'))
        .flatMap((l) => l.slice(1).split('||'))
      if (!roh.length) continue
      const zellen: string[] = []
      const uebernehmen = () => {
        while (offen.has(zellen.length)) {
          const o = offen.get(zellen.length)!
          if (--o.rest <= 0) offen.delete(zellen.length)
          zellen.push(o.inhalt)
        }
      }
      for (const r of roh) {
        uebernehmen()
        const { inhalt, attribute } = tabellenZelle(r)
        const spannt = Number(/rowspan\s*=\s*"?(\d+)/i.exec(attribute)?.[1] ?? 1)
        if (spannt > 1) offen.set(zellen.length, { inhalt, rest: spannt - 1 })
        zellen.push(inhalt)
      }
      uebernehmen()
      const zahlen = zellen.findIndex((z) => !/^\d+$/.test(z))
      if (zahlen < 1) continue
      const nummern = zeilenNummern(zellen, zahlen, lauf)
      const dt = zellen[zahlen]!
      const daten = zellen.slice(zahlen + 1).map(wikiDatum).filter((d): d is string => Boolean(d))
      if (!dt || !nummern) continue
      aus.push({ ...nummern, dt, ...(daten.length >= 2 ? { ead: daten.at(-1)! } : {}) })
    }
  }
  return aus
}
