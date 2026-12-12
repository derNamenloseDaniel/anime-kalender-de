/**
 * „Verpasst?“ (Daniel, 07.12.2026): goldener Rand für in den letzten 24 Stunden Verpasstes (`frischVerpasst`) und Neuzeichnen,
 * sobald ein Termin eines Favoriten erscheint (`naechsterWechsel`, Timer-Kern `zeitpunktTakt`). Feste Zeitpunkte, keine echte Uhr.
 */
import assert from 'node:assert/strict'
import type { ReleaseEvent } from '../shared/types.ts'
import type { Uhr } from '../web/src/lib/aktualisierung.ts'
import { FRISCH_MS, frischVerpasst, naechsterWechsel, ordneVerpasst, verpasstHeute, type VerpasstEintrag } from '../web/src/lib/verpasst.ts'
import { wartezeitBis, zeitpunktTakt } from '../web/src/lib/zeitpunkt-takt.ts'

const ms = (iso: string) => new Date(iso).getTime()
let n = 0
const folge = (titleId: number, date: string, time?: string): ReleaseEvent =>
  ({ id: `f${++n}`, releaseSlug: `r${titleId}`, titleId, date, time, platform: 'crunchyroll', releaseType: 'weekly', episode: n, name: `Titel ${titleId}` }) as ReleaseEvent
const eintrag = (...tage: ReleaseEvent[]) => ({ titelId: 900200, bereich: 'einmal', tage, wo: [], allesGesehen: 1 }) as VerpasstEintrag

assert.equal(FRISCH_MS, 86_400_000, '24 Stunden')

/* frischVerpasst: höchstens 24 h, Berliner Zeit, ohne Uhrzeit ab Tagesbeginn. */
{
  const e = eintrag(folge(900200, '2026-12-06', '18:00')) // 17:00 UTC
  assert.equal(frischVerpasst(e, ms('2026-12-06T17:00:00Z')), true, 'gerade erschienen')
  assert.equal(frischVerpasst(e, ms('2026-12-07T17:00:00Z')), true, 'genau 24 h')
  assert.equal(frischVerpasst(e, ms('2026-12-07T17:00:00.001Z')), false, '24 h und 1 ms')
  assert.equal(frischVerpasst(e, ms('2026-12-07T17:01:00Z')), false, '24 h und 1 min')
  assert.equal(frischVerpasst(e, ms('2026-12-07T16:59:00Z')), true, '23 h 59 min')
}
{
  const e = eintrag(folge(900201, '2026-12-06')) // Tagesbeginn Berlin = 05.12. 23:00 UTC
  assert.equal(frischVerpasst(e, ms('2026-12-06T23:00:00Z')), true, 'ohne Uhrzeit: 24 h ab 00:00 Berlin')
  assert.equal(frischVerpasst(e, ms('2026-12-06T23:00:00.001Z')), false, 'ohne Uhrzeit: knapp darüber (07.12. 00:00 Berlin)')
  assert.equal(frischVerpasst(e, ms('2026-12-06T22:30:00Z')), true, 'ohne Uhrzeit: 06.12. 23:30 Berlin, noch derselbe Tag')
}
{
  const e = eintrag(folge(900202, '2026-12-06', '23:30')) // 22:30 UTC
  assert.equal(frischVerpasst(e, ms('2026-12-06T23:30:00Z')), true, 'über Mitternacht: 07.12. 00:30 Berlin')
  assert.equal(frischVerpasst(e, ms('2026-12-07T22:30:00Z')), true, 'über Mitternacht: 07.12. 23:30 Berlin, genau 24 h')
  assert.equal(frischVerpasst(e, ms('2026-12-07T22:31:00Z')), false, 'über Mitternacht: 07.12. 23:31 Berlin')
}
{
  const sommer = eintrag(folge(900203, '2026-07-01', '18:00')) // Sommerzeit: 16:00 UTC
  assert.equal(frischVerpasst(sommer, ms('2026-07-02T16:00:00Z')), true, 'Sommerzeit: genau 24 h')
  assert.equal(frischVerpasst(sommer, ms('2026-07-02T16:00:00.001Z')), false, 'Sommerzeit: knapp darüber')
  const umstellung = eintrag(folge(900204, '2026-10-24', '12:00')) // 10:00 UTC; am 25.10. endet die Sommerzeit
  assert.equal(frischVerpasst(umstellung, ms('2026-10-25T10:00:00Z')), true, 'Zeitumstellung: 24 echte Stunden (25.10. 11:00 Berlin)')
  assert.equal(frischVerpasst(umstellung, ms('2026-10-25T10:00:00.001Z')), false, 'Zeitumstellung: knapp darüber')
}
{
  /* Maßgeblich ist der neueste verpasste Termin, nicht der älteste. */
  const e = eintrag(folge(900205, '2026-11-30', '18:00'), folge(900205, '2026-12-07', '17:30'))
  assert.equal(frischVerpasst(e, ms('2026-12-07T17:00:00Z')), true, 'mehrere Termine: der neueste zählt')
  const alt = eintrag(folge(900206, '2026-12-07', '09:00'), folge(900206, '2026-11-30', '18:00'))
  assert.equal(frischVerpasst(alt, ms('2026-12-07T17:00:00Z')), false, 'der letzte in `tage`, nicht der kleinste Zeitpunkt')
}
{
  /* Über den echten Weg `ordneVerpasst`: dessen `tage.at(-1)` ist der neueste Tag. */
  const [e] = ordneVerpasst([folge(900207, '2026-11-30'), folge(900207, '2026-12-07', '17:30')], new Set([900207]), {}, '2026-12-07', '18:00')
  assert.equal(frischVerpasst(e!, ms('2026-12-07T17:00:00Z')), true, 'ordneVerpasst + frischVerpasst')
}

/* naechsterWechsel: nächstes Erscheinen eines Favoriten oder Ablauf eines goldenen Rands. */
{
  const HEUTE = '2026-12-07'
  const JETZT = '18:00'
  const JETZT_MS = ms('2026-12-07T17:00:00Z')
  const fav = new Set([900210, 900211])
  const wechsel = (termine: ReleaseEvent[], eintraege: VerpasstEintrag[] = [], favoriten = fav) => naechsterWechsel(termine, favoriten, eintraege, HEUTE, JETZT, JETZT_MS)

  assert.equal(wechsel([]), undefined, 'nichts steht an')
  assert.equal(wechsel([folge(900210, HEUTE, '17:00'), folge(900210, HEUTE, '18:00')]), undefined, 'schon erschienen (auch genau jetzt) zählt nicht')
  assert.equal(wechsel([folge(900210, HEUTE, '19:00')]), ms('2026-12-07T18:00:00Z'), 'heute 19:00 Berlin')
  assert.equal(wechsel([folge(900210, HEUTE, '18:01')]), ms('2026-12-07T17:01:00Z'), 'eine Minute später')
  assert.equal(wechsel([folge(900299, HEUTE, '18:30'), folge(900210, HEUTE, '19:00')]), ms('2026-12-07T18:00:00Z'), 'kein Favorit: übergangen')
  assert.equal(wechsel([folge(900210, '2026-12-09', '08:00'), folge(900211, '2026-12-08', '20:00'), folge(900210, '2026-12-08', '10:00')]), ms('2026-12-08T09:00:00Z'), 'frühester gewinnt, egal in welcher Reihenfolge')
  assert.equal(wechsel([folge(900210, '2026-12-08', '00:30'), folge(900211, '2026-12-08')]), ms('2026-12-07T23:00:00Z'), 'Tageswechsel: ohne Uhrzeit ab 00:00 Berlin, vor 00:30')
  assert.equal(wechsel([folge(900210, '2026-12-08'), folge(900211, HEUTE, '23:30')]), ms('2026-12-07T22:30:00Z'), 'heute 23:30 vor morgen ohne Uhrzeit')

  const frisch = eintrag(folge(900210, '2026-12-06', '23:30')) // 22:30 UTC, Rand bis 07.12. 22:30 UTC; gestern, also ohne Reiter „Heute“
  const ablauf = ms('2026-12-07T22:30:00Z') + 1
  assert.equal(wechsel([], [frisch]), ablauf, 'goldener Rand läuft ab: 1 ms nach 24 h')
  assert.equal(wechsel([folge(900211, '2026-12-07', '23:00')], [frisch]), ms('2026-12-07T22:00:00Z'), 'Erscheinen vor dem Ablauf')
  assert.equal(wechsel([folge(900211, '2026-12-08', '00:00')], [frisch]), ablauf, 'Ablauf vor dem Erscheinen')
  assert.equal(wechsel([], [eintrag(folge(900210, '2026-12-06', '17:00'))]), undefined, 'nicht mehr frisch: kein Ablauf mehr')
}

/* wartezeitBis: kurz nach dem Ziel, nie negativ, nie über der Grenze von setTimeout. */
assert.equal(wartezeitBis(10_000, 4_000), 7_000, '6 s bis zum Ziel plus 1 s Nachlauf')
assert.equal(wartezeitBis(4_000, 10_000), 1_000, 'Ziel vorbei: nur der Nachlauf')
assert.equal(wartezeitBis(5_000_000_000, 0), 2_147_483_647, 'gekappt auf 2^31 − 1')

/* zeitpunktTakt mit Attrappe von Uhr und Dokument. */
type Timer = { f: () => void; ms: number; id: number }
function welt(hidden = false) {
  let jetzt = 0
  const timer = new Map<number, Timer>()
  let id = 0
  const hoerer = new Set<() => void>()
  const uhr: Uhr = { jetzt: () => jetzt, setze: (f, ms) => (timer.set(++id, { f, ms, id }), id), loesche: (i) => void timer.delete(i) }
  const doc = {
    hidden,
    addEventListener: (_: string, f: () => void) => void hoerer.add(f),
    removeEventListener: (_: string, f: () => void) => void hoerer.delete(f),
  }
  const feuere = () => {
    const [t] = timer.values()
    assert.ok(t, 'ein Timer läuft')
    timer.delete(t.id)
    jetzt += t.ms
    t.f()
  }
  const sicht = (verborgen: boolean) => {
    doc.hidden = verborgen
    for (const f of hoerer) f()
  }
  return { uhr, doc: doc as unknown as Document, timer, hoerer, feuere, sicht, setzeJetzt: (v: number) => void (jetzt = v) }
}
{
  const w = welt()
  let ticks = 0
  const weg = zeitpunktTakt(60_000, () => ticks++, w.doc, w.uhr)
  assert.deepEqual([...w.timer.values()].map((t) => t.ms), [61_000], 'ein Timer auf das Ziel plus Nachlauf, kein Takt')
  w.feuere()
  assert.equal(ticks, 1, 'Ziel erreicht: einmal neu gezeichnet')
  assert.equal(w.timer.size, 0, 'danach plant der Aufrufer mit neuem Ziel, kein Dauer-Timer')
  weg()
  assert.equal(w.hoerer.size, 0, 'Aufräumen nimmt den Sichtbarkeits-Hörer')
}
{
  const w = welt()
  let ticks = 0
  const weg = zeitpunktTakt(60_000, () => ticks++, w.doc, w.uhr)
  assert.equal(w.timer.size, 1, 'Timer läuft')
  weg()
  assert.equal(w.timer.size, 0, 'Verlassen des Reiters: Timer weg')
  assert.equal(ticks, 0, 'kein Zeichnen nach dem Verlassen')
}
{
  const w = welt()
  let ticks = 0
  zeitpunktTakt(undefined, () => ticks++, w.doc, w.uhr)
  assert.equal(w.timer.size, 0, 'nichts steht an: kein Timer')
  assert.equal(w.hoerer.size, 1, 'aber Rückkehr in den Tab zeichnet trotzdem')
  w.sicht(false)
  assert.equal(ticks, 1, 'Rückkehr ohne Ziel: einmal neu gezeichnet (Tageswechsel im Hintergrund)')
  assert.equal(w.timer.size, 0, 'Rückkehr ohne Ziel: weiter kein Timer')
}
{
  const w = welt(true)
  let ticks = 0
  zeitpunktTakt(60_000, () => ticks++, w.doc, w.uhr)
  assert.equal(w.timer.size, 0, 'verborgener Tab: kein Timer')
  w.setzeJetzt(30_000)
  w.sicht(false)
  assert.equal(ticks, 1, 'wieder sichtbar: sofort neu gezeichnet')
  assert.deepEqual([...w.timer.values()].map((t) => t.ms), [31_000], 'wieder sichtbar: Timer auf das Ziel neu geplant')
  w.sicht(true)
  assert.equal(w.timer.size, 0, 'verborgen: Timer gelöscht')
  assert.equal(ticks, 1, 'verborgen: kein Zeichnen')
}
{
  /* Zweimal „sichtbar“ hintereinander (ohne Verbergen dazwischen): weiter genau ein Timer. */
  const w = welt()
  zeitpunktTakt(60_000, () => undefined, w.doc, w.uhr)
  w.sicht(false)
  w.sicht(false)
  assert.equal(w.timer.size, 1, 'kein zweiter Timer neben dem alten')
}
{
  /* Feuert der Timer genau am Ziel (Uhr sprang vor), gilt das Ziel als erreicht: zeichnen, nicht nachplanen. */
  const w = welt()
  let ticks = 0
  zeitpunktTakt(60_000, () => ticks++, w.doc, w.uhr)
  w.setzeJetzt(-1000) // feuere() rückt um 61 000 ms vor: danach ist jetzt == Ziel
  w.feuere()
  assert.equal(ticks, 1, 'genau am Ziel: gezeichnet')
  assert.equal(w.timer.size, 0, 'genau am Ziel: nicht nachgeplant')
}
{
  /* Gekappte Wartezeit (Ziel in über 24 Tagen): der Timer feuert vor dem Ziel und plant nach, ohne zu zeichnen. */
  const w = welt()
  let ticks = 0
  const ziel = 3_000_000_000
  zeitpunktTakt(ziel, () => ticks++, w.doc, w.uhr)
  w.feuere()
  assert.equal(ticks, 0, 'vor dem Ziel: nicht gezeichnet')
  assert.deepEqual([...w.timer.values()].map((t) => t.ms), [ziel - 2_147_483_647 + 1000], 'nachgeplant auf den Rest')
  w.feuere()
  assert.equal(ticks, 1, 'am Ziel: gezeichnet')
}

/* verpasstHeute (11.12.2026): zählt nur der jüngste Termin, verglichen mit dem Berliner Tag. */
{
  assert.equal(verpasstHeute(eintrag(folge(900300, '2026-12-11', '17:00')), '2026-12-11'), true, 'heute: Reiter')
  assert.equal(verpasstHeute(eintrag(folge(900301, '2026-12-10', '23:30')), '2026-12-11'), false, 'gestern: kein Reiter')
  assert.equal(verpasstHeute(eintrag(folge(900302, '2026-12-09'), folge(900302, '2026-12-11')), '2026-12-11'), true, 'mehrere Termine, jüngster heute: Reiter')
  assert.equal(verpasstHeute(eintrag(folge(900303, '2026-12-11'), folge(900303, '2026-12-12')), '2026-12-11'), false, 'nur der jüngste zählt')
  /* Der Reiter endet um Mitternacht Berlin (Prüfer 11.12.2026): Termin 17:00, Frisch-Ende erst 12.12. 17:00, der Wechsel kommt vorher. */
  const spaet = eintrag(folge(900304, '2026-12-11', '17:00'))
  const mitternacht = ms('2026-12-11T23:00:00Z') // 12.12. 00:00 Berlin
  assert.equal(naechsterWechsel([], new Set<number>(), [spaet], '2026-12-11', '20:00', ms('2026-12-11T19:00:00Z')), mitternacht, 'Reiter heute: Wechsel zum Tagesbeginn')
  assert.equal(naechsterWechsel([], new Set<number>(), [spaet], '2026-12-12', '00:00', mitternacht + 1), ms('2026-12-12T16:00:00Z') + 1, 'nach Mitternacht: kein Reiter mehr, nur noch das Frisch-Ende')
}

console.log('check-verpasst-frisch: ok')
