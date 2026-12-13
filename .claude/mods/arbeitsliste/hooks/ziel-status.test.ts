import { test, expect } from 'claude-code/testing'

import { aenderung, lesePrs, zielZustand } from './ziel-status'
import type { ZielPr } from './ziel-status'
import { leseZielPlan } from './ziele-ordner'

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
const pr = (nr: number, titel: string, ziel: string, zustand: 'OPEN' | 'MERGED', stundenHer: number): ZielPr => {
  const zeit = new Date(JETZT - stundenHer * STUNDE).toISOString()
  return { nr, titel, zustand, gemergt: zustand === 'MERGED' ? zeit : null, geaendert: zeit, ziele: [ziel] }
}
const PRS = [
  pr(6770, 'fix(zug): Halt erst nach Wiederholung', 'ziel-autonomie', 'MERGED', 30),
  pr(6760, 'ci: alter Merge', 'ziel-autonomie', 'MERGED', 50),
  pr(6767, 'Wächter: Folge von heute, Zähler einig', 'ziel-fehlerfrei', 'OPEN', 1),
  pr(6701, 'data: Belege Herbst', 'ziel-daten', 'MERGED', 3),
  pr(6484, 'perf: Messträger', 'ziel-schnell-live', 'OPEN', 80),
]
const plan = (aufgaben = '') => leseZielPlan(`# X — Gesamtplan\n\n## Aufgaben\n${aufgaben}\n`, 'W/x')
const k = { stand: STAND, prs: PRS, jetzt: JETZT }

test('Fehlerfrei (Code): In-Arbeit-Zeile von heute ist aktiv, grün; offener PR jünger, zeigt sich als aktiv; ohne Merge kein zuletzt', () => {
  const z = zielZustand('3-fehlerfrei', plan(), k)
  expect(z.status).toBe('aktiv')
  expect(z.aktiv).toEqual({ datum: '13.12.', thema: '#6767 Folge von …' })
  expect(z.zuletzt).toBeNull()
  // ohne den offenen PR: die stand.md-Zeile, höchstens fünf Wörter
  expect(zielZustand('3-fehlerfrei', plan(), { ...k, prs: [] }).aktiv).toEqual({ datum: '13.12.', thema: 'Pille „Fg. 1–11“ trotz Folge …' })
})

test('Autonomie: Zeile von gestern zählt noch als aktiv; zuletzt = jüngster Merge mit zwei Wörtern', () => {
  const z = zielZustand('2-autonomie', plan(), k)
  expect([z.status, z.aktiv?.datum, z.zuletzt]).toEqual(['aktiv', '12.12.', '12.12. #6770 Halt erst …'])
  // zwei Tage später: Zeile veraltet, kein Plan → rot (letzter Merge über 24 h)
  const spaeter = zielZustand('2-autonomie', plan(), { ...k, jetzt: JETZT + 48 * STUNDE })
  expect([spaeter.status, spaeter.aktiv]).toEqual(['rot', null])
})

test('Volle Daten: alte Zeile nicht aktiv; Als-Nächstes von heute = geplant (gelb); ohne sie und Merge < 24 h grau', () => {
  const z = zielZustand('1-volle-daten', plan(), k)
  expect([z.status, z.aktiv, z.zuletzt]).toEqual(['geplant', null, '13.12. #6701 Belege Herbst'])
  const ohne = zielZustand('1-volle-daten', plan(), { ...k, stand: STAND.replace(/^- .*Neues Daten-Thema.*$/m, '') })
  expect(ohne.status).toBe('grau')
})

test('Schnell live (Live5): wartende Zeile zählt nicht, alter offener PR nicht; plan.md [bald] macht gelb, sonst grau ohne Merge', () => {
  expect(zielZustand('4-schnell-live', plan(), k)).toEqual({ zuletzt: null, aktiv: null, status: 'grau' })
  expect(zielZustand('4-schnell-live', plan('- [bald] Messung — [Aufgabe](a.md)'), k).status).toBe('geplant')
})

test('ohne PR-Daten (Hook lief nie): nie rot; unbekannter Ordner grau; Ziel „-“ zählt nirgends', () => {
  expect(zielZustand('2-autonomie', plan(), { ...k, prs: null, jetzt: JETZT + 48 * STUNDE }).status).toBe('grau')
  expect(zielZustand('9-sonstiges', plan(), k)).toEqual({ zuletzt: null, aktiv: null, status: 'grau' })
})

test('aenderung: Präfix weg, höchstens zwei Wörter; lesePrs: kaputt oder ohne Liste null', () => {
  expect(aenderung('fix(bau): Datum in Berlin')).toBe('Datum in …')
  expect(aenderung('Wächter: Folge')).toBe('Folge')
  expect(aenderung('Kurz')).toBe('Kurz')
  expect(lesePrs('{"t":1,"prs":[]}')).toEqual([])
  expect(lesePrs('kaputt')).toBeNull()
  expect(lesePrs('{"t":1}')).toBeNull()
})
