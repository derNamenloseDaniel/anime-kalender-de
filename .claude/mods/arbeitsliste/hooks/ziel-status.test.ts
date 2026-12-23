import { test, expect } from 'claude-code/testing'

import { ZIEL_JE_ORDNER, aenderung, kurzThema, lesePrs, zielZustand } from './ziel-status'
import type { ZielPr } from './ziel-status'

// Fester Zeitpunkt: 13.12.2026 16:45 Berlin.
const JETZT = Date.parse('2026-12-13T15:45:00Z')
const STUNDE = 3_600_000

// stand.md nach echtem Muster (13.12.2026): Kennzeichen {Art · Dringlichkeit · Ziel · Eingang [· wartet: …]}.
const STAND = `# Stand
## In Arbeit (Stand 13.12.2026 16:42)

- 🔴 **Pille „Fg. 1–11“ trotz Folge 12 seit 15:30** {auftrag · sofort · Code · 13.12.} (Daniel 16:17): PR 6767.
- 🔵 **Orchester-Nacht 12./13.12.** {eigen · normal · Autonomie · 12.12.}: Nachtrag.
- 🔵 **Worker-Deploy** {eigen · hoch · Live5 · 13.12. · wartet: Merge}: später.
- 🔵 **Alte Daten-Lücke** {eigen · normal · Daten · 01.12.}: steht.
- 🔵 **Offene PRs** {eigen · normal · - · 13.12.}: Liste.

## Als Nächstes (Todo)

- 🔵 **Neues Daten-Thema** {eigen · normal · Daten · 13.12.}: nicht begonnen.
`
// PR mit Anlage `angelegt` Stunden und letzter Bewegung/Merge `bewegt` Stunden vor JETZT.
const pr = (nr: number, titel: string, ziel: string, zustand: 'OPEN' | 'MERGED', bewegt: number, angelegt = bewegt): ZielPr => {
  const vor = (h: number) => new Date(JETZT - h * STUNDE).toISOString()
  return { nr, titel, zustand, gemergt: zustand === 'MERGED' ? vor(bewegt) : null, erstellt: vor(angelegt), geaendert: vor(bewegt), ziele: [ziel] }
}
const PRS = [
  pr(6770, 'fix(zug): Halt erst nach Wiederholung', 'ziel-autonomie', 'MERGED', 30),
  pr(6760, 'ci: alter Merge', 'ziel-autonomie', 'MERGED', 50),
  pr(6767, 'Wächter: Folge von heute, Zähler einig', 'ziel-fehlerfrei', 'OPEN', 1, 50),
  pr(6701, 'data: Belege Herbst', 'ziel-daten', 'MERGED', 3),
  pr(6484, 'perf: Messträger', 'ziel-schnell-live', 'OPEN', 80),
]
const k = { stand: STAND, prs: PRS, jetzt: JETZT }

test('Fehlerfrei (Code): offener PR in 24 h bewegt ist aktiv, Datum = Anlage; grün; ohne Merge kein zuletzt', () => {
  const z = zielZustand('3-fehlerfrei', k)
  expect(z.status).toBe('aktiv')
  // angelegt vor 50 h (11.12. 14:45 Berlin), zuletzt bewegt vor 1 h
  expect(z.aktiv).toEqual({ datum: '11.12. 14:45', thema: 'Folge von heute' })
  expect(z.zuletzt).toBeNull()
  // ohne den PR: die stand.md-Zeile, nur Datum (sie trägt keine Uhrzeit), Kurzthema
  expect(zielZustand('3-fehlerfrei', { ...k, prs: [] }).aktiv).toEqual({ datum: '13.12.', thema: 'Pille' })
})

test('Autonomie: frische In-Arbeit-Zeile, letzter Merge 30 h her = gelb (keine Code-Bewegung); zuletzt = jüngster Merge mit Uhrzeit und Kurzthema', () => {
  const z = zielZustand('2-autonomie', k)
  expect([z.status, z.aktiv?.datum, z.zuletzt]).toEqual(['geplant', '12.12.', '12.12. 10:45 Halt erst'])
  // Merge 26 h her, frische Zeile → gelb; Merge 23 h her → grün
  const merge = (h: number) => zielZustand('2-autonomie', { ...k, prs: [pr(1, 'x', 'ziel-autonomie', 'MERGED', h)] }).status
  expect([merge(26), merge(23)]).toEqual(['geplant', 'aktiv'])
  // zwei Tage später: Zeile veraltet, keine Bewegung → rot
  const spaeter = zielZustand('2-autonomie', { ...k, jetzt: JETZT + 48 * STUNDE })
  expect([spaeter.status, spaeter.aktiv]).toEqual(['rot', null])
})

test('Token-Effizienz: Ordner 0 kennt Kennzeichen Token und Label ziel-token', () => {
  expect(ZIEL_JE_ORDNER['0']).toEqual({ kennzeichen: 'Token', label: 'ziel-token' })
  expect(zielZustand('0-token-effizienz', { ...k, prs: [] }).status).not.toBe('grau')
  const z = zielZustand('0-token-effizienz', { ...k, prs: [pr(7, 'config: Lesestapel', 'ziel-token', 'MERGED', 2)] })
  expect(z.status).toBe('aktiv')
})

test('Volle Daten: Merge < 24 h = grün; ohne PR: Als-Nächstes von heute = gelb; ohne frische Zeile = rot', () => {
  const z = zielZustand('1-volle-daten', k)
  expect([z.status, z.aktiv, z.zuletzt]).toEqual(['aktiv', null, '13.12. 13:45 Belege Herbst'])
  expect(zielZustand('1-volle-daten', { ...k, prs: [] }).status).toBe('geplant')
  const ohne = zielZustand('1-volle-daten', { ...k, prs: [], stand: STAND.replace(/^- .*Neues Daten-Thema.*$/m, '') })
  expect(ohne.status).toBe('rot')
})

test('Schnell live (Live5): wartende Zeile zählt nicht, alter offener PR nicht; keine Bewegung, nie gemergt = rot', () => {
  expect(zielZustand('4-schnell-live', k)).toEqual({ zuletzt: null, aktiv: null, status: 'rot' })
})

// Grenzfälle der Code-Bewegung (Auflage aus der Prüfung von PR 6934). Ziel 4 hat nur eine wartende Zeile: ohne PR-Bewegung rot.
const live5 = (...prs: ZielPr[]) => zielZustand('4-schnell-live', { ...k, prs })

test('Grenze: PR-Bewegung genau 24 h her zählt nicht mehr (strikt jünger als 24 h), 24 h minus 1 min noch', () => {
  const offen = (minuten: number): ZielPr => ({ ...pr(1, 'x', 'ziel-schnell-live', 'OPEN', 0), geaendert: new Date(JETZT - minuten * 60_000).toISOString() })
  expect(live5(offen(24 * 60)).status).toBe('rot')
  expect(live5(offen(24 * 60)).aktiv).toBeNull()
  expect(live5(offen(24 * 60 - 1)).status).toBe('aktiv')
  // dieselbe Grenze beim Merge
  expect(live5(pr(2, 'x', 'ziel-schnell-live', 'MERGED', 24)).status).toBe('rot')
  expect(live5(pr(2, 'x', 'ziel-schnell-live', 'MERGED', 23.98)).status).toBe('aktiv')
})

test('PR ohne Änderungsdatum (geaendert: null): keine Bewegung, kein aktiv, kein Absturz', () => {
  const z = live5({ ...pr(1, 'x', 'ziel-schnell-live', 'OPEN', 1), geaendert: null })
  expect(z).toEqual({ zuletzt: null, aktiv: null, status: 'rot' })
})

test('geschlossener, nicht gemergter PR mit frischem Datum ist keine Code-Bewegung; zuletzt bleibt leer', () => {
  const zu: ZielPr = { ...pr(1, 'x', 'ziel-schnell-live', 'OPEN', 1), zustand: 'CLOSED' }
  expect(live5(zu)).toEqual({ zuletzt: null, aktiv: null, status: 'rot' })
})

test('ohne PR-Daten (Hook lief nie oder zu alt): nur grau, auch mit frischer Zeile; unbekannter Ordner grau', () => {
  expect(zielZustand('2-autonomie', { ...k, prs: null, jetzt: JETZT + 48 * STUNDE }).status).toBe('grau')
  expect(zielZustand('1-volle-daten', { ...k, prs: null }).status).toBe('grau')
  expect(zielZustand('9-sonstiges', k)).toEqual({ zuletzt: null, aktiv: null, status: 'grau' })
})

test('aenderung: Präfix weg, Rest ungekürzt', () => {
  expect(aenderung('fix(bau): Datum in Berlin')).toBe('Datum in Berlin')
  expect(aenderung('Wächter: Folge')).toBe('Folge')
  expect(aenderung('Kurz')).toBe('Kurz')
})

test('lesePrs: frisch (letzter Erfolg ≤ 1 h) gilt; zu alt, ohne stand, kaputt oder ohne Liste null', () => {
  expect(lesePrs(JSON.stringify({ t: JETZT, stand: JETZT - 59 * 60_000, prs: [] }), JETZT)).toEqual([])
  expect(lesePrs(JSON.stringify({ t: JETZT, stand: JETZT - 61 * 60_000, prs: [] }), JETZT)).toBeNull()
  expect(lesePrs(JSON.stringify({ t: JETZT, fehler: 'HTTP 502', stand: JETZT - 2 * STUNDE, prs: [] }), JETZT)).toBeNull()
  expect(lesePrs(JSON.stringify({ t: JETZT, prs: [] }), JETZT)).toBeNull()
  expect(lesePrs('kaputt', JETZT)).toBeNull()
  expect(lesePrs(JSON.stringify({ t: JETZT, stand: JETZT }), JETZT)).toBeNull()
})

test('kurzThema: höchstens drei Wörter bis zum ersten Satzzeichen, ohne PR-Nummer und ohne Füllwort am Ende', () => {
  expect(kurzThema('feat(extension): Netflix-Grenzsuche statt Volllauf (Black Clover 4 statt 170 Messungen)')).toBe('Netflix-Grenzsuche')
  expect(kurzThema('docs(orchester): Bauer-Worktrees ohne eigenen Commit sofort räumen')).toBe('Bauer-Worktrees')
  expect(kurzThema('fix(zug): Nachzug main, Manifest-Konflikt aufgelöst')).toBe('Nachzug main')
  expect(kurzThema('#7555 Umwandlung Rohbestand Lückenliste je Anbieter')).toBe('Umwandlung Rohbestand Lückenliste')
  expect(kurzThema('Wächter: Folge — von heute')).toBe('Folge')
  expect(kurzThema('Liste von 12')).toBe('Liste')
  expect(kurzThema('Kurz')).toBe('Kurz')
})

test('Kurzthema ist nie leer: Titel beginnt mit Zitat, Klammer oder besteht nur aus Nummern', () => {
  expect(kurzThema('fix(erstausgabe): „Auf Deutsch seit“ nicht aus einem späten Disc-Band')).toBe('Auf Deutsch seit')
  expect(kurzThema('"Gesehen" fehlt im Panel')).toBe('Gesehen')
  expect(kurzThema('fix: (Nachtrag) Kalender leer')).toBe('Nachtrag')
  expect(kurzThema('13 Titel „ohne Weg“')).toBe('Titel')
  expect(kurzThema('fix: Halt „zug“ bleibt')).toBe('Halt')
  expect(kurzThema('#7877')).toBe('#7877')
})
