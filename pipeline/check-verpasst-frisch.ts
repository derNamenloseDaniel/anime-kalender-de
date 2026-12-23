/**
 * „Verpasst?“ (Daniel, 07.12.2026; 14.12.2026 nach Kalendertag statt 24-h-Fenster): Reiter „Heute“ und „Gestern“ nach Berliner Tag
 * (`verpasstTag`) und Neuzeichnen, sobald ein Termin eines Favoriten erscheint oder der Berliner Tag wechselt (`naechsterWechsel`, Timer-Kern
 * `zeitpunktTakt`). Feste Zeitpunkte, keine echte Uhr.
 */
import assert from 'node:assert/strict'
import type { ReleaseEvent } from '../shared/types.ts'
import type { Uhr } from '../web/src/lib/aktualisierung.ts'
import { toIsoDate } from '../shared/time.ts'
import { naechsterWechsel, ordneVerpasst, verpasstTag, type VerpasstEintrag } from '../web/src/lib/verpasst.ts'
import { wartezeitBis, zeitpunktTakt } from '../web/src/lib/zeitpunkt-takt.ts'

const ms = (iso: string) => new Date(iso).getTime()
let n = 0
const folge = (titleId: number, date: string, time?: string): ReleaseEvent =>
  ({ id: `f${++n}`, releaseSlug: `r${titleId}`, titleId, date, time, platform: 'crunchyroll', releaseType: 'weekly', episode: n, name: `Titel ${titleId}` }) as ReleaseEvent
const eintrag = (...tage: ReleaseEvent[]) => ({ titelId: 900200, bereich: 'einmal', film: false, tage, wo: [], allesGesehen: 1, angefangen: false }) as VerpasstEintrag

/* verpasstTag: nach Berliner Kalendertag des jüngsten Termins, keine 24-h-Grenze. */
{
  const tag = (e: VerpasstEintrag, heute: string) => verpasstTag(e, heute)
  assert.equal(tag(eintrag(folge(900200, '2026-12-11', '17:00')), '2026-12-11'), 'heute', 'heute')
  assert.equal(tag(eintrag(folge(900201, '2026-12-11')), '2026-12-11'), 'heute', 'heute ohne Uhrzeit')
  assert.equal(tag(eintrag(), '2026-12-11'), undefined, 'ohne Termin (Katalog) kein Reiter')
  assert.equal(tag(eintrag(folge(900202, '2026-12-10', '23:30')), '2026-12-11'), 'gestern', 'gestern, auch knapp vor Mitternacht')
  assert.equal(tag(eintrag(folge(900203, '2026-12-10', '00:10')), '2026-12-11'), 'gestern', 'gestern, auch über 24 h her')
  assert.equal(tag(eintrag(folge(900204, '2026-12-09', '23:59')), '2026-12-11'), undefined, 'vorgestern: kein Rand')
  assert.equal(tag(eintrag(folge(900205, '2025-12-10')), '2026-12-11'), undefined, 'ein Jahr her')
  assert.equal(tag(eintrag(folge(900206, '2026-12-09'), folge(900206, '2026-12-11')), '2026-12-11'), 'heute', 'mehrere Termine: der jüngste zählt')
  assert.equal(tag(eintrag(folge(900207, '2026-12-11'), folge(900207, '2026-12-12')), '2026-12-11'), undefined, 'der jüngste liegt in der Zukunft: kein Tag')
  assert.equal(tag(eintrag(folge(900208, '2026-12-10'), folge(900208, '2026-12-08')), '2026-12-11'), undefined, 'der letzte in `tage` zählt (ältester Tag zuerst)')
  assert.equal(tag(eintrag(folge(900209, '2026-12-31')), '2027-01-01'), 'gestern', 'Jahreswechsel')
  assert.equal(tag(eintrag(folge(900209, '2026-02-28')), '2026-03-01'), 'gestern', 'Monatswechsel')
}
{
  /* Grenze 23:59 / 00:00 Berlin mit dem Berliner Tag aus `toIsoDate` (dasselbe wie `todayIso`, nur mit festem Zeitpunkt): Winter (UTC+1) und Sommer (UTC+2). */
  const e = eintrag(folge(900210, '2026-12-10', '23:30'))
  const tagUm = (iso: string) => toIsoDate(new Date(iso))
  assert.equal(verpasstTag(e, tagUm('2026-12-10T22:59:00Z')), 'heute', '23:59 Berlin: noch heute')
  assert.equal(verpasstTag(e, tagUm('2026-12-10T23:00:00Z')), 'gestern', '00:00 Berlin: gestern')
  const sommer = eintrag(folge(900211, '2026-07-01', '23:30'))
  assert.equal(verpasstTag(sommer, tagUm('2026-07-01T21:59:00Z')), 'heute', 'Sommer 23:59 Berlin: noch heute')
  assert.equal(verpasstTag(sommer, tagUm('2026-07-01T22:00:00Z')), 'gestern', 'Sommer 00:00 Berlin: gestern')
}
{
  /* Über den echten Weg `ordneVerpasst`: dessen `tage.at(-1)` ist der neueste Tag. */
  const [e] = ordneVerpasst([folge(900212, '2026-11-30'), folge(900212, '2026-12-07', '17:30')], new Set([900212]), {}, '2026-12-07', '18:00', () => undefined)
  assert.equal(verpasstTag(e!, '2026-12-07'), 'heute', 'ordneVerpasst + verpasstTag')
}

/* naechsterWechsel: nächstes Erscheinen eines Favoriten oder der nächste Berliner Tagesbeginn, solange eine Karte heute oder gestern trägt. */
{
  const HEUTE = '2026-12-07'
  const JETZT = '18:00'
  const fav = new Set([900220, 900221])
  const wechsel = (termine: ReleaseEvent[], eintraege: VerpasstEintrag[] = [], favoriten = fav) => naechsterWechsel(termine, favoriten, eintraege, HEUTE, JETZT)
  const MITTERNACHT = ms('2026-12-07T23:00:00Z') // 08.12. 00:00 Berlin

  assert.equal(wechsel([]), undefined, 'nichts steht an')
  assert.equal(wechsel([folge(900220, HEUTE, '17:00'), folge(900220, HEUTE, '18:00')]), undefined, 'schon erschienen (auch genau jetzt) zählt nicht')
  assert.equal(wechsel([folge(900220, HEUTE, '19:00')]), ms('2026-12-07T18:00:00Z'), 'heute 19:00 Berlin')
  assert.equal(wechsel([folge(900220, HEUTE, '18:01')]), ms('2026-12-07T17:01:00Z'), 'eine Minute später')
  assert.equal(wechsel([folge(900299, HEUTE, '18:30'), folge(900220, HEUTE, '19:00')]), ms('2026-12-07T18:00:00Z'), 'kein Favorit: übergangen')
  assert.equal(wechsel([folge(900220, '2026-12-09', '08:00'), folge(900221, '2026-12-08', '20:00'), folge(900220, '2026-12-08', '10:00')]), ms('2026-12-08T09:00:00Z'), 'frühester gewinnt, egal in welcher Reihenfolge')
  assert.equal(wechsel([folge(900220, '2026-12-08', '00:30'), folge(900221, '2026-12-08')]), ms('2026-12-07T23:30:00Z'), 'ohne Uhrzeit erst 23:59: 00:30 ist früher')
  assert.equal(wechsel([folge(900221, HEUTE)]), ms('2026-12-07T22:59:00Z'), 'heute ohne Uhrzeit: um 23:59 Berlin')
  assert.equal(wechsel([folge(900221, HEUTE), folge(900220, HEUTE, '23:00')]), ms('2026-12-07T22:00:00Z'), 'ein früherer Termin mit Uhrzeit gewinnt')
  assert.equal(wechsel([folge(900220, '2026-12-08'), folge(900221, HEUTE, '23:30')]), ms('2026-12-07T22:30:00Z'), 'heute 23:30 vor morgen ohne Uhrzeit')

  /* Ohne Sichtung zählt der Termin erst 24 h später (plus eine Minute): dann wird neu gezeichnet, ein verlässlicher zur Uhrzeit. */
  const faellig = { ...folge(900220, HEUTE, '17:00'), ohneSichtung: true }
  assert.equal(wechsel([faellig]), ms('2026-12-08T16:01:00Z'), 'fällig: 24 h und eine Minute nach dem Termin')
  assert.equal(wechsel([{ ...faellig, verlaesslich: true, time: '19:00' }]), ms('2026-12-07T18:00:00Z'), 'verlässlich: zur Uhrzeit')
  assert.equal(wechsel([faellig, folge(900221, HEUTE, '19:00')]), ms('2026-12-07T18:00:00Z'), 'der frühere von beiden gewinnt')
  assert.equal(wechsel([{ ...faellig, time: undefined }]), ms('2026-12-08T23:00:00Z'), 'fällig ohne Uhrzeit: ab 23:59 gerechnet, 24 h und eine Minute danach')

  /* Ein Katalogstart ohne Uhrzeit zählt ab 00:00 seines Tages, nicht erst ab 23:59. Zwei einzeln gerechnete: der frühere gewinnt, in jeder Reihenfolge. */
  const katalog = { ...folge(900221, '2026-12-08'), releaseType: 'batch', platform: 'netflix', episodeCount: 12, katalog: 'belegt' } as ReleaseEvent
  assert.equal(wechsel([katalog]), MITTERNACHT, 'Katalogstart morgen ohne Uhrzeit: zum Berliner Tagesbeginn')
  assert.equal(wechsel([katalog, faellig]), MITTERNACHT, 'einzeln gerechnet: der frühere zuerst')
  assert.equal(wechsel([faellig, katalog]), MITTERNACHT, 'einzeln gerechnet: der frühere zuletzt')

  const heuteKarte = eintrag(folge(900220, HEUTE, '17:30'))
  const gesternKarte = eintrag(folge(900220, '2026-12-06', '23:30'))
  const alteKarte = eintrag(folge(900220, '2026-12-05', '12:00'))
  assert.equal(wechsel([], [heuteKarte]), MITTERNACHT, 'Karte „Heute“: Neuzeichnen zum Berliner Tagesbeginn')
  assert.equal(wechsel([], [gesternKarte]), MITTERNACHT, 'Karte „Gestern“: ebenso (sie fällt dann heraus)')
  assert.equal(wechsel([], [alteKarte]), undefined, 'vorgestern: nichts steht an, kein Ablauf nach 24 h mehr')
  assert.equal(wechsel([], [alteKarte, heuteKarte]), MITTERNACHT, 'eine Karte mit Tag genügt')
  assert.equal(wechsel([folge(900221, HEUTE, '23:00')], [heuteKarte]), ms('2026-12-07T22:00:00Z'), 'Erscheinen vor dem Tageswechsel')
  assert.equal(wechsel([folge(900221, '2026-12-08', '00:30')], [heuteKarte]), MITTERNACHT, 'Tageswechsel vor dem Erscheinen')
  assert.equal(naechsterWechsel([], new Set<number>(), [heuteKarte], '2026-12-07', '18:00'), MITTERNACHT, 'ohne Favoriten-Termine: Tageswechsel')
  /* Sommerzeit: Tagesbeginn Berlin = 22:00 UTC. */
  assert.equal(naechsterWechsel([], new Set<number>(), [eintrag(folge(900222, '2026-07-01', '18:00'))], '2026-07-01', '19:00'), ms('2026-07-01T22:00:00Z'), 'Sommerzeit: Mitternacht Berlin = 22:00 UTC')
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

console.log('check-verpasst-frisch: ok')
