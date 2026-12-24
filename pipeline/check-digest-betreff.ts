/**
 * Wächter zum Betreff der Digest-Mail (N-37/N-59, 10.12.2026): `digestBetreff()` entscheidet, was Nutzer im Postfach
 * als Erstes lesen. Vorher waren nur „jetzt auch bei“ (ein Anbieter), Finale und die Tagesfassung getestet; hier ist
 * jeder Zweig und die Reihenfolge der Vorrangregel festgenagelt: Neuzugang vor weiterem Anbieter vor Finale vor
 * TV-Premiere vor Favoriten-Folgen vor Sammelzeile. Unbelegtes (`sprache`) zählt nicht als Synchro und ist in der Textfassung gekennzeichnet. Feste Fixtures, kein echter Titel, kein Datum. Läuft in `check:logic`.
 */
import type { ReleaseEvent } from '../shared/types.ts'
import { digestBetreff } from '../worker/src/digest-kopf.ts'
import { digestMail, type NeuMitSynchro } from '../worker/src/templates.ts'
import { wiederholungsText } from '../worker/src/mail-abschnitte.ts'

let fehler = 0
function gleich(name: string, ist: string, soll: string): void {
  if (ist === soll) return
  fehler++
  console.error(`FEHLER: ${name}\n  ist:  ${ist}\n  soll: ${soll}`)
}

const neuer = (id: number, name: string): NeuMitSynchro => ({ id, name, slug: `t${id}`, seit: '2026-12-01' }) as NeuMitSynchro
const ev = (id: string, name: string, extra: Partial<ReleaseEvent> = {}): ReleaseEvent =>
  ({ id, releaseSlug: `r-${id}`, titleId: 1, name, date: '2026-12-10', releaseType: 'weekly', platform: 'crunchyroll', ...extra }) as ReleaseEvent

type Eingabe = Parameters<typeof digestBetreff>[0]
const leer: Eingabe = { neu: [], neuGemerkt: [], neuAusReihe: [], auchBei: [], mine: [], rest: [], meine: [], events: [], frequency: 'daily' }
const betreff = (teil: Partial<Eingabe>): string => digestBetreff({ ...leer, ...teil })

const A = neuer(1, 'Alpha')
const B = neuer(2, 'Beta')
const C = neuer(3, 'Gamma')
const folge1 = ev('f1', 'Folge Eins')
const folge2 = ev('f2', 'Folge Zwei')
const finale = ev('fin', 'Finalserie', { staffelfinale: true })
const premiere = ev('pre', 'Premierenserie', { platform: 'tv', tvPremiere: true })
const premiere2 = ev('pre2', 'Zweite Premiere', { platform: 'tv', tvPremiere: true })

// 1. Neuzugänge
gleich('genau ein Neuer aus einer Reihe, keiner gemerkt', betreff({ neu: [A], neuAusReihe: [A] }), 'Neu in deiner Reihe: Alpha')
gleich('ein Neuer gemerkt: bekommt Synchro', betreff({ neu: [A], neuGemerkt: [A] }), 'Alpha bekommt eine deutsche Synchro')
gleich(
  'ein Neuer aus Reihe, aber auch einer gemerkt: nicht „in deiner Reihe“',
  betreff({ neu: [A, B], neuGemerkt: [B], neuAusReihe: [A] }),
  '2 Neuzugänge zu deinen gemerkten Titeln',
)
gleich('zwei aus Reihen, keiner gemerkt: Zähler', betreff({ neu: [A, B], neuAusReihe: [A, B] }), '2 Neuzugänge zu deinen gemerkten Titeln')
gleich('drei Neue gemerkt: Zähler 3', betreff({ neu: [A, B, C], neuGemerkt: [A, B, C] }), '3 Neuzugänge zu deinen gemerkten Titeln')
gleich(
  'neu ohne Zuordnung (weder gemerkt noch Reihe), ein Titel',
  betreff({ neu: [A] }),
  'Alpha bekommt eine deutsche Synchro',
)

// 2. Weitere Anbieter
const bei1 = [{ id: 7, name: 'Delta', anbieter: 'Netflix' }]
const bei2 = [...bei1, { id: 8, name: 'Epsilon', anbieter: 'Prime Video' }]
gleich('ein Anbieter', betreff({ auchBei: bei1 }), 'Delta jetzt auch bei Netflix')
gleich('zwei Favoriten bei weiteren Anbietern', betreff({ auchBei: bei2 }), '2 Favoriten jetzt bei weiteren Anbietern')
gleich('auchBei, aber Favoriten-Folge heute: Folgen-Zeile statt Anbieter', betreff({ auchBei: bei1, mine: [folge1], meine: [folge1], events: [folge1] }), '1 Folge deiner Favoriten')
gleich('auchBei, keine Favoriten-Folge, aber Release heute: Sammelzeile', betreff({ auchBei: bei1, events: [folge1] }), 'Heute mit deutscher Synchro: 1 Release')

// Teilbedingungen von „auchBei“ einzeln: nur `mine` bzw. nur `events` entscheidet (im Betrieb liegt `mine` in `events`; hier einzeln geprüft)
gleich('auchBei, nur mine gefüllt (events leer): Folgen-Zeile', betreff({ auchBei: bei1, mine: [folge1] }), '1 Folge deiner Favoriten')
gleich('auchBei, nur events gefüllt (mine leer): Sammelzeile', betreff({ auchBei: bei1, events: [folge1] }), 'Heute mit deutscher Synchro: 1 Release')

// 3. Vorrang
gleich('Neuzugang schlägt auchBei', betreff({ neu: [A], neuGemerkt: [A], auchBei: bei1 }), 'Alpha bekommt eine deutsche Synchro')
gleich('Neuzugang schlägt Finale', betreff({ neu: [A], neuGemerkt: [A], meine: [finale], mine: [finale], events: [finale] }), 'Alpha bekommt eine deutsche Synchro')
gleich('Neuzugang schlägt Premiere', betreff({ neu: [A], neuGemerkt: [A], meine: [premiere], mine: [premiere] }), 'Alpha bekommt eine deutsche Synchro')
gleich('auchBei weicht, sobald ein eigenes Finale heute läuft', betreff({ auchBei: bei1, meine: [finale], mine: [finale], events: [finale] }), 'Finale bei Finalserie')
gleich('Finale schlägt Premiere', betreff({ meine: [premiere, finale], mine: [premiere, finale], events: [premiere, finale] }), 'Finale bei Finalserie')
gleich('Finale schlägt Premiere, Reihenfolge umgekehrt', betreff({ meine: [finale, premiere], mine: [finale, premiere], events: [finale, premiere] }), 'Finale bei Finalserie')

// 4. Finale und Premiere
gleich('Finale', betreff({ meine: [finale], mine: [finale], events: [finale] }), 'Finale bei Finalserie')
gleich('Finale nur bei den eigenen (meine), nicht im Rest', betreff({ rest: [finale], events: [finale] }), 'Heute mit deutscher Synchro: 1 Release')
gleich('Premiere bei den eigenen', betreff({ meine: [premiere], mine: [premiere], events: [premiere] }), 'TV-Premiere: Premierenserie')
gleich('Premiere nur im Rest zählt auch', betreff({ rest: [premiere], events: [premiere] }), 'TV-Premiere: Premierenserie')
gleich('Premiere bei den eigenen geht vor Premiere im Rest', betreff({ meine: [premiere2], mine: [premiere2], rest: [premiere], events: [premiere, premiere2] }), 'TV-Premiere: Zweite Premiere')
gleich('tvPremiere auf Stream-Anbieter zählt nicht', betreff({ meine: [ev('x', 'Streamserie', { tvPremiere: true })], mine: [ev('x', 'Streamserie', { tvPremiere: true })], events: [folge1] }), '1 Folge deiner Favoriten')
gleich('TV ohne tvPremiere zählt nicht', betreff({ rest: [ev('t', 'Fernsehserie', { platform: 'tv' })], events: [folge1] }), 'Heute mit deutscher Synchro: 1 Release')
gleich('tvPremiere im Rest auf Stream-Anbieter zählt nicht', betreff({ rest: [ev('y', 'Reststream', { tvPremiere: true })], events: [folge1] }), 'Heute mit deutscher Synchro: 1 Release')
gleich('Premiere schlägt Favoriten-Folgen', betreff({ meine: [folge1, premiere], mine: [folge1, premiere], events: [folge1, premiere] }), 'TV-Premiere: Premierenserie')

// 5. Favoriten-Folgen
gleich('eine Folge, kein Rest', betreff({ mine: [folge1], meine: [folge1], events: [folge1] }), '1 Folge deiner Favoriten')
gleich('zwei Folgen, kein Rest', betreff({ mine: [folge1, folge2], meine: [folge1, folge2], events: [folge1, folge2] }), '2 Folgen deiner Favoriten')
gleich('eine Folge und Rest', betreff({ mine: [folge1], meine: [folge1], rest: [folge2, folge2, folge2], events: [folge1] }), '1 Folge deiner Favoriten und 3 weitere Releases')
gleich('zwei Folgen und ein Rest', betreff({ mine: [folge1, folge2], meine: [folge1, folge2], rest: [folge2], events: [folge1] }), '2 Folgen deiner Favoriten und 1 weitere Releases')

// 6. Sammelzeile
gleich('täglich, ein Release', betreff({ events: [folge1] }), 'Heute mit deutscher Synchro: 1 Release')
gleich('täglich, drei Releases', betreff({ events: [folge1, folge2, folge2] }), 'Heute mit deutscher Synchro: 3 Releases')
gleich('wöchentlich, ein Release', betreff({ frequency: 'weekly', events: [folge1] }), 'Diese Woche mit deutscher Synchro: 1 Release')
gleich('wöchentlich, drei Releases', betreff({ frequency: 'weekly', events: [folge1, folge2, folge2] }), 'Diese Woche mit deutscher Synchro: 3 Releases')
gleich('wöchentlich, kein Release: Mehrzahl', betreff({ frequency: 'weekly' }), 'Diese Woche mit deutscher Synchro: 0 Releases')
gleich('täglich, kein Release: Mehrzahl', betreff({}), 'Heute mit deutscher Synchro: 0 Releases')
gleich('wöchentlich mit Favoriten-Folge: Favoriten-Zeile, nicht Wochenzeile', betreff({ frequency: 'weekly', mine: [folge1], meine: [folge1], events: [folge1] }), '1 Folge deiner Favoriten')

// 7. Nur belegte Termine zählen als Synchro; `sprache` (offen, erwartet) ist unbelegt
const offen = ev('o1', 'Offene Serie', { sprache: 'offen' })
const erwartet = ev('e1', 'Erwartete Serie', { sprache: 'erwartet' })
gleich('täglich: offen und erwartet zählen nicht mit', betreff({ events: [folge1, offen, folge2, erwartet] }), 'Heute mit deutscher Synchro: 2 Releases')
gleich('wöchentlich: ein belegter neben einem offenen', betreff({ frequency: 'weekly', events: [offen, folge1] }), 'Diese Woche mit deutscher Synchro: 1 Release')
gleich('täglich: nur ein offener, kein Wort von Synchro', betreff({ events: [offen] }), 'Heute im Kalender: 1 Release')
gleich('wöchentlich: nur unbelegte, kein Wort von Synchro', betreff({ frequency: 'weekly', events: [offen, erwartet] }), 'Diese Woche im Kalender: 2 Releases')

// 8. Textfassung und TV-Wiederholungen kennzeichnen Unbelegtes wie die HTML-Zeile
const textZeile = (e: ReleaseEvent) =>
  digestMail([e], 'daily', 'https://anime-kalender.de/', 'https://x/u', {}).text.split('\n').find((z) => z.startsWith('  - ')) ?? ''
gleich('Text: offen', textZeile(offen), '  - Offene Serie, Crunchyroll — Synchro offen')
gleich('Text: erwartet', textZeile(erwartet), '  - Erwartete Serie, Crunchyroll — Synchro erwartet')
gleich('Text: belegt ohne Zusatz', textZeile(folge1), '  - Folge Eins, Crunchyroll')
gleich('Text: TV-Premiere nennt den Sender, dazu kostenlos und offen', textZeile(ev('p1', 'Neue Serie', { platform: 'tv', tvPremiere: true, sender: 'Sender C', sprache: 'offen', kostenlos: true })), '  - Neue Serie, Sender C — heute kostenlos — Synchro offen')
const wdh = wiederholungsText([
  ev('w1', 'Alte Serie', { platform: 'tv', sender: 'Sender A', sprache: 'offen' }),
  ev('w2', 'Belegte Serie', { platform: 'tv', sender: 'Sender B' }),
]).split('\n')
gleich('TV-Wiederholung: offen gekennzeichnet', String(wdh.find((z) => z.includes('Alte Serie'))?.includes('Sender A · Synchro offen')), 'true')
gleich('TV-Wiederholung: belegt ohne Zusatz', String(wdh.find((z) => z.includes('Belegte Serie'))?.includes('Synchro')), 'false')

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('Digest-Betreff: alle Zusicherungen erfüllt')
