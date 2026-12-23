// Status je Ziel im Ziele-Kasten (Daniel, 13.12.2026): Zeile „zuletzt“, Zeile „aktiv“ (nur wenn etwas läuft) und die Farbe der Kugel.
// Quellen: Aufgaben = stand.md-Zeilen mit Kennzeichen (Ziel Daten/Autonomie/Code/Live5, Pflicht seit 08.11.2026, Hook stand-prs.js),
// PRs = Label ziel-<name> (gesetzt von tools/pr-einreichen.sh und tools/cloud-abgabe.mjs), gelesen aus ziele-prs.json (Hook ziele-prs.js).
// Farbe (Daniel, 15.12.2026): grün = Code bewegt sich (offener PR mit Ziel-Label in 24 h aktualisiert oder PR mit Label in 24 h gemergt),
// gelb = keine Code-Bewegung, aber frische Zeile (In Arbeit oder Als Nächstes, Eingang < 2 Tage, nicht wartend): geplant oder angefangen, ohne PR,
// rot = keine Code-Bewegung und keine frische Zeile (auch wenn nie ein PR mit Label existierte), grau = nur PR-Daten fehlen oder sind älter als 1 h.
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

// Zielordner-Präfix → Ziel im stand.md-Kennzeichen und PR-Label (Rangfolge F145).
export const ZIEL_JE_ORDNER: Record<string, { kennzeichen: string; label: string }> = {
  '0': { kennzeichen: 'Token', label: 'ziel-token' },
  '1': { kennzeichen: 'Daten', label: 'ziel-daten' },
  '2': { kennzeichen: 'Autonomie', label: 'ziel-autonomie' },
  '3': { kennzeichen: 'Code', label: 'ziel-fehlerfrei' },
  '4': { kennzeichen: 'Live5', label: 'ziel-schnell-live' },
}

// Mehrfache Leerzeichen zusammen; keine Kürzung, der Kasten bricht um (Daniel 14.12.2026: „keine ...“).
const glatt = (text: string): string => text.trim().split(/\s+/).filter(Boolean).join(' ')

// Konventions-Präfix weg („fix(bau): “, „Wächter: “), Rest ungekürzt.
export const aenderung = (titel: string): string => glatt(titel.replace(/^[\p{L}-]+(\([^)]*\))?!?:\s+/u, ''))

// Kurzthema für den Kasten (Daniel 20.12.2026: „nur datum+uhrzeit und 1-3 wörter“, keine PR-Nummer): bis zum ersten
// Satzzeichen oder zum ersten Bindewort nach dem ersten Wort („Bauer-Worktrees ohne eigenen …“ → „Bauer-Worktrees“),
// höchstens drei Wörter, ohne Nummern. Den vollen Titel behält ziele-prs.json.
const BINDEWORT = /^(und|oder|statt|trotz|für|mit|ohne|nach|bis|nur|nicht|als|wenn|weil|damit)$/i
// am Ende weggelassen („Liste von“ → „Liste“), mitten im Kurzthema erlaubt („Folge von heute“)
const FUELLWORT = /^(von|vom|zum|zur|im|in|an|am|auf|aus|bei|der|die|das|den|dem|des|ein|eine)$/i
export function kurzThema(titel: string): string {
  const ganz = aenderung(titel)
  // Der erste nicht leere Teil: Beginnt der Titel mit einem Zitat („Auf Deutsch seit“ …), ist es das Zitat (Daniel 23.12.2026: Zeile ohne Thema).
  const teil = ganz.split(/\s[—–-]\s|[:(),;„“"]/).find(t => /[\p{L}]/u.test(t)) ?? ganz
  const woerter = teil.split(/\s+/).filter(w => w && !/^#?\d+$/.test(w))
  const schnitt = woerter.findIndex((w, i) => i > 0 && BINDEWORT.test(w))
  const kurz = woerter.slice(0, Math.min(3, schnitt < 0 ? 3 : schnitt))
  while (kurz.length > 1 && FUELLWORT.test(kurz[kurz.length - 1]!)) kurz.pop()
  return kurz.join(' ') || ganz
}

const tagMonat = (tag: number, monat: number): string => `${String(tag).padStart(2, '0')}.${String(monat).padStart(2, '0')}.`
// „TT.MM. HH:MM“ in Berliner Zeit (Daniel 20.12.2026: Datum und Uhrzeit statt „zuletzt“).
const berlinDatumZeit = (ms: number): string => {
  const t = new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms))
  const teil = (typ: string) => t.find(p => p.type === typ)!.value
  return `${teil('day')}.${teil('month')}. ${teil('hour')}:${teil('minute')}`
}

type Kontext = { stand: string; prs: ZielPr[] | null; jetzt: number }
type Ergebnis = { zuletzt: string | null; aktiv: ZielAktiv | null; status: ZielStatus }

/** zuletzt, aktiv und Status eines Ziels aus seinem Ordnernamen (`<n>-<slug>`) und dem Kontext. */
export function zielZustand(ordner: string, { stand, prs, jetzt }: Kontext): Ergebnis {
  const ziel = ZIEL_JE_ORDNER[ordner.split('-')[0]!]
  if (!ziel) return { zuletzt: null, aktiv: null, status: 'grau' }
  const zeilen = auswerten(stand, jetzt).rangliste.filter(e => e.k.ziel === ziel.kennzeichen && (e.abschnitt === 'In Arbeit' || e.abschnitt === 'Als Nächstes') && e.k.wartet === null && jetzt - e.eingang < ZEILE_FRISCH)
  const eigene = (prs ?? []).filter(p => p.ziele.includes(ziel.label))

  const kandidaten: (ZielAktiv & { zeit: number })[] = [
    // stand.md-Zeilen tragen nur ein Datum, keine Uhrzeit
    ...zeilen.filter(e => e.abschnitt === 'In Arbeit').map(e => ({ datum: tagMonat(e.k.tag, e.k.monat), thema: kurzThema(e.titel), zeit: e.eingang })),
    ...eigene
      .filter(p => p.zustand === 'OPEN' && p.geaendert && jetzt - Date.parse(p.geaendert) < TAG)
      // Datum = Anlage des PRs (Daniel: „date task started“), Reihenfolge nach letzter Bewegung
      .map(p => ({ datum: berlinDatumZeit(Date.parse(p.erstellt ?? p.geaendert!)), thema: kurzThema(p.titel), zeit: Date.parse(p.geaendert!) })),
  ]
  const neuester = kandidaten.sort((a, b) => b.zeit - a.zeit)[0]
  const aktiv = neuester ? { datum: neuester.datum, thema: neuester.thema } : null

  const gemergt = eigene.filter(p => p.gemergt).sort((a, b) => Date.parse(b.gemergt!) - Date.parse(a.gemergt!))[0]
  const zuletzt = gemergt ? `${berlinDatumZeit(Date.parse(gemergt.gemergt!))} ${kurzThema(gemergt.titel)}` : null
  const jung = (z: string | null) => !!z && jetzt - Date.parse(z) < TAG
  const codeBewegt = eigene.some(p => (p.zustand === 'OPEN' && jung(p.geaendert)) || jung(p.gemergt))
  // Ohne frische PR-Daten ist „keine Bewegung“ nicht belegt: grau statt rot/gelb.
  const status: ZielStatus = prs === null ? 'grau' : codeBewegt ? 'aktiv' : zeilen.length > 0 ? 'geplant' : 'rot'
  return { zuletzt, aktiv, status }
}

/** ziele-prs.json des Hooks → PR-Liste; fehlt, kaputt oder letzter Erfolg (`stand`) älter als 1 h: null (dann nur grau). */
export function lesePrs(text: string, jetzt: number): ZielPr[] | null {
  try {
    const j = JSON.parse(text) as { prs?: unknown; stand?: unknown }
    if (typeof j.stand !== 'number' || jetzt - j.stand > PR_DATEN_FRISCH) return null
    return Array.isArray(j.prs) ? (j.prs as ZielPr[]) : null
  } catch {
    return null
  }
}
