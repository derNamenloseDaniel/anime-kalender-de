/**
 * Zusicherungen zu den Rechenregeln der Senderwache (`lib/tv-sender-wache.ts`, 04.12.2026, neu gefasst 27.12.2026): Grenze 3 Tage,
 * Erinnerung nach 28 Tagen, Fortschreibung des Lesetags. Den echten Aufrufer `main()` fährt `check-tv-sender-ausfall.ts`.
 */
import { senderGelesenNeu, senderMeldung, stilleSender, stilleSenderZeilen } from './lib/tv-sender-wache.ts'
import { tvDeHatProgramm } from './fetch-tv-programm.ts'

let fehler = 0
let faelle = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`FEHLER: ${name}\n  ist:  ${JSON.stringify(ist)}\n  soll: ${JSON.stringify(soll)}`)
}

const heute = '2026-12-27'
const namen = (stille: { sender: string }[]) => stille.map((e) => e.sender)

/* Grenze: 2 Tage ohne Programm ist frisch, 3 und 4 sind still; älteste zuerst, nie gelesene ganz vorn, Gleichstand nach Name. */
const stand = { Vier: '2026-12-23', Zwei: '2026-12-25', Drei: '2026-12-24', Heute: heute, 'Auch Vier': '2026-12-23' }
gleich('Grenze und Reihenfolge', namen(stilleSender(stand, ['Nie', 'Heute'], heute)), ['Nie', 'Auch Vier', 'Vier', 'Drei'])
gleich('Tage über den Jahreswechsel', stilleSender({ A: '2026-12-30' }, [], '2027-01-02').map((e) => e.tage), [3])
gleich('alles frisch: niemand still', stilleSender({ Heute: heute }, ['Heute'], heute), [])

gleich(
  'Zeilen nennen Sender, Tage und letzten Lesetag',
  stilleSenderZeilen(stilleSender({ 'ProSieben MAXX': '2026-11-13' }, ['KiKA'], heute)),
  [
    '⚠ WARNUNG TV-Sender KiKA: noch nie ein Programm gelesen — Quelle ausgefallen oder gesperrt?',
    '⚠ WARNUNG TV-Sender ProSieben MAXX: seit 44 Tagen kein Programm gelesen (zuletzt 2026-11-13) — Quelle ausgefallen oder gesperrt?',
  ],
)

/* Fortschreibung: jüngste Sichtung zählt, ein älterer Bestand senkt den Stand nicht, heute gelesen schlägt alles, Fehlendes bleibt. */
const e = (sender: string, gesehenAm: string) => ({ sender, gesehenAm })
gleich(
  'Lesetag je Sender',
  senderGelesenNeu(
    { Weg: '2026-08-01', Neuer: '2026-12-20' },
    { a: e('MAXX', '2026-11-10'), b: e('MAXX', '2026-11-13'), c: e('MAXX', '2026-11-11'), d: e('Neuer', '2026-12-01'), f: e('Gelesen', '2026-12-02'), g: e('Ohne', '') },
    ['Gelesen', 'Frisch'],
    heute,
  ),
  { Frisch: heute, Gelesen: heute, MAXX: '2026-11-13', Neuer: '2026-12-20', Weg: '2026-08-01' },
)

/* Meldung: neu still → sofort, dann Ruhe bis Tag 27, ab Tag 28 wieder; wer zurück ist, fällt aus dem Merkstand. */
const zwei = [
  { sender: 'KiKA', tage: Number.POSITIVE_INFINITY },
  { sender: 'MAXX', letzte: '2026-11-13', tage: 44 },
]
const text =
  'TV-Sender ohne Programm, neue Sendungen und Endzeiten fehlen: KiKA (noch nie gelesen), MAXX (zuletzt gelesen 2026-11-13). Grund je Quelle: Quellen-Gesundheit, tv-de und tv-programm.'
gleich('neu still: eine Meldung für alle', senderMeldung(zwei, {}, heute), { text, gemeldet: { KiKA: heute, MAXX: heute } })
gleich('27 Tage nach der Meldung: Ruhe, Rückkehrer entfällt', senderMeldung(zwei, { KiKA: '2026-11-30', MAXX: '2026-11-30', Zurück: '2026-11-30' }, heute), {
  gemeldet: { KiKA: '2026-11-30', MAXX: '2026-11-30' },
})
gleich('28 Tage nach der Meldung: Erinnerung', senderMeldung(zwei, { KiKA: '2026-11-29', MAXX: '2026-11-29' }, heute).text, text)
gleich('ein Sender kommt dazu: sofort', senderMeldung(zwei, { KiKA: '2026-12-26' }, heute), { text, gemeldet: { KiKA: heute, MAXX: heute } })
gleich('niemand still: nichts', senderMeldung([], { MAXX: '2026-11-29' }, heute), { gemeldet: {} })

/* tv.de: Programm ist da, sobald ein Abschnitt eine Uhrzeit trägt, auch ohne Anime; beide Schreibweisen des Markups. */
const abschnitt = (z: string, zeit: string) => `<section class="tw${z}flex tw${z}flex-row x"><span class="tw${z}uppercase y">${zeit}</span></section>`
gleich('Programm mit „tw-“', tvDeHatProgramm(`<main>${abschnitt('-', '20:15')}</main>`), true)
gleich('Programm mit „tw:“, Uhrzeit erst im zweiten Abschnitt', tvDeHatProgramm(`<main>${abschnitt(':', '')}${abschnitt(':', '20:15')}</main>`), true)
gleich('Uhrzeit nur außerhalb der Abschnitte', tvDeHatProgramm('<span class="tw:uppercase">20:15</span>'), false)
gleich('Abschnitt ohne Uhrzeit', tvDeHatProgramm(abschnitt(':', 'Programm folgt')), false)

if (fehler) {
  console.error(`${fehler} von ${faelle} Zusicherungen verletzt.`)
  process.exit(1)
}
console.log(`check-tv-sender-wache: ${faelle} Zusicherungen erfüllt`)
