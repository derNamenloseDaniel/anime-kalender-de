// Status je Ziel im Ziele-Kasten (Daniel, 13.12.2026): Zeile „zuletzt“, Zeile „aktiv“ (nur wenn etwas läuft) und die Farbe der Kugel.
// Quellen: Aufgaben = stand.md-Zeilen mit Kennzeichen (Ziel Daten/Autonomie/Code/Live5, Pflicht seit 08.11.2026, Hook stand-prs.js),
// PRs = Label ziel-<name> (gesetzt von tools/pr-einreichen.sh und tools/cloud-abgabe.mjs), gelesen aus ziele-prs.json (Hook ziele-prs.js).
// Farbe: grün = aktiv (In-Arbeit-Zeile seit gestern oder offener PR, in 24 h bewegt), gelb = geplant (Als-Nächstes-Zeile seit gestern),
// rot = letzter gemergter PR über 24 h her, grau = unbekannt (PR-Daten fehlen oder älter als 1 h, noch kein PR mit Tag, oder zuletzt < 24 h).
// plan.md `[aktiv]`/`[bald]` zählen nicht: sie tragen kein Datum und stünden sonst wochenlang grün/gelb über einem roten Ziel.
import { auswerten } from './stand-kennzeichen.mjs'
import type { ZielAktiv, ZielStatus } from '../types'

export type ZielPr = { nr: number; titel: string; zustand: string; gemergt: string | null; erstellt: string | null; geaendert: string | null; ziele: string[] }

const STUNDE = 3_600_000
const TAG = 24 * STUNDE
// Der Hook läuft nur bei Werkzeugaufruf oder Eingabe: nach längerer Ruhe sind seine Daten alt, dann lieber grau als falsch rot/grün.
const PR_DATEN_FRISCH = STUNDE
// Eingang einer stand.md-Zeile ist nur ein Datum (UTC-Mitternacht): „seit gestern“ = jünger als zwei Tage.
const ZEILE_FRISCH = 2 * TAG
const THEMA_WOERTER = 5
const AENDERUNG_WOERTER = 2

// Zielordner-Präfix → Ziel im stand.md-Kennzeichen und PR-Label (Rangfolge F145).
export const ZIEL_JE_ORDNER: Record<string, { kennzeichen: string; label: string }> = {
  '1': { kennzeichen: 'Daten', label: 'ziel-daten' },
  '2': { kennzeichen: 'Autonomie', label: 'ziel-autonomie' },
  '3': { kennzeichen: 'Code', label: 'ziel-fehlerfrei' },
  '4': { kennzeichen: 'Live5', label: 'ziel-schnell-live' },
}

const woerter = (text: string, n: number): string => {
  const w = text.trim().split(/\s+/).filter(Boolean)
  return w.length > n ? `${w.slice(0, n).join(' ')} …` : w.join(' ')
}

// Konventions-Präfix weg („fix(bau): “, „Wächter: “), dann höchstens zwei Wörter (Daniel: „change in 1-2 worten“).
export const aenderung = (titel: string): string => woerter(titel.replace(/^[\p{L}-]+(\([^)]*\))?!?:\s+/u, ''), AENDERUNG_WOERTER)

const tagMonat = (tag: number, monat: number): string => `${String(tag).padStart(2, '0')}.${String(monat).padStart(2, '0')}.`
const berlinDatum = (ms: number): string => {
  const t = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit' }).formatToParts(new Date(ms))
  return `${t.find(p => p.type === 'day')!.value}.${t.find(p => p.type === 'month')!.value}.`
}

type Kontext = { stand: string; prs: ZielPr[] | null; jetzt: number }
type Ergebnis = { zuletzt: string | null; aktiv: ZielAktiv | null; status: ZielStatus }

/** zuletzt, aktiv und Status eines Ziels aus seinem Ordnernamen (`<n>-<slug>`) und dem Kontext. */
export function zielZustand(ordner: string, { stand, prs, jetzt }: Kontext): Ergebnis {
  const ziel = ZIEL_JE_ORDNER[ordner.split('-')[0]!]
  if (!ziel) return { zuletzt: null, aktiv: null, status: 'grau' }
  const zeilen = auswerten(stand, jetzt).rangliste.filter(e => e.k.ziel === ziel.kennzeichen && e.k.wartet === null && jetzt - e.eingang < ZEILE_FRISCH)
  const eigene = (prs ?? []).filter(p => p.ziele.includes(ziel.label))

  const kandidaten: (ZielAktiv & { zeit: number })[] = [
    ...zeilen.filter(e => e.abschnitt === 'In Arbeit').map(e => ({ datum: tagMonat(e.k.tag, e.k.monat), thema: woerter(e.titel, THEMA_WOERTER), zeit: e.eingang })),
    ...eigene
      .filter(p => p.zustand === 'OPEN' && p.geaendert && jetzt - Date.parse(p.geaendert) < TAG)
      // Datum = Anlage des PRs (Daniel: „date task started“), Reihenfolge nach letzter Bewegung
      .map(p => ({ datum: berlinDatum(Date.parse(p.erstellt ?? p.geaendert!)), thema: woerter(`#${p.nr} ${aenderung(p.titel)}`, THEMA_WOERTER), zeit: Date.parse(p.geaendert!) })),
  ]
  const neuester = kandidaten.sort((a, b) => b.zeit - a.zeit)[0]
  const aktiv = neuester ? { datum: neuester.datum, thema: neuester.thema } : null

  const gemergt = eigene.filter(p => p.gemergt).sort((a, b) => Date.parse(b.gemergt!) - Date.parse(a.gemergt!))[0]
  const zuletzt = gemergt ? `${berlinDatum(Date.parse(gemergt.gemergt!))} #${gemergt.nr} ${aenderung(gemergt.titel)}` : null
  const geplant = zeilen.some(e => e.abschnitt === 'Als Nächstes')

  const status: ZielStatus = aktiv ? 'aktiv' : geplant ? 'geplant' : gemergt && jetzt - Date.parse(gemergt.gemergt!) > TAG ? 'rot' : 'grau'
  return { zuletzt, aktiv, status }
}

/** ziele-prs.json des Hooks → PR-Liste; fehlt, kaputt oder letzter Erfolg (`stand`) älter als 1 h: null (dann nie rot, nur grau). */
export function lesePrs(text: string, jetzt: number): ZielPr[] | null {
  try {
    const j = JSON.parse(text) as { prs?: unknown; stand?: unknown }
    if (typeof j.stand !== 'number' || jetzt - j.stand > PR_DATEN_FRISCH) return null
    return Array.isArray(j.prs) ? (j.prs as ZielPr[]) : null
  } catch {
    return null
  }
}
