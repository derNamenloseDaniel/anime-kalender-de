/**
 * Die Regel „angekündigte Staffel ohne eigene Seite“ (`staffelnOhneSeite`) an festen Fällen; der Bestand steht in
 * `check-staffel-ohne-seite-bestand.ts`. Anlass: The Mighty Nein Staffel 2 (24.11.2026).
 * Aufruf: npx tsx pipeline/check-staffel-ohne-seite.ts
 */
import { abweichungVonBekannt, bestandUrteil, ohneReiter, staffelnOhneSeite } from './lib/staffel-ohne-seite.ts'
import { staffelnAusReleases } from './bau/folgen-staffeln-aus-releases.ts'

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  const gut = JSON.stringify(ist) === JSON.stringify(soll)
  if (!gut) fehler++
  console.log(`${gut ? '✓' : '✖'} ${name}${gut ? '' : ` — ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`}`)
}

const titel = [
  { id: -900001, titleEn: 'Alpha', episodes: 8 },
  { id: -900002, titleEn: 'Beta', episodes: 8 },
  { id: -900003, titleEn: 'Gamma', episodes: 12 },
  { id: -900004, titleEn: 'Delta', episodes: undefined },
]
const rel = (slug: string, titleId: number, ab: number | undefined, am: string, extra: object = {}) => ({ slug, titleId, schedule: { firstEpisodeDate: am, firstEpisodeNumber: ab }, ...extra }) as never
const heute = '2026-11-24'

const s2 = rel('alpha-s2', -900001, 9, '2027-03-24')
pruefe('Staffel 2 ab Folge 9 hinter 8 Folgen, künftig: Fund', staffelnOhneSeite(titel, [rel('x', -900002, 5, '2027-01-01'), s2, rel('y', -900003, 12, '2027-01-01')], heute).map((f) => f.slug), ['alpha-s2'])
pruefe('Titel mit belegten Staffelgrenzen (F157: Staffel als Abschnitt): kein Fund; ein anderer Titel daneben schon', staffelnOhneSeite(titel, [s2, rel('y', -900002, 9, '2027-01-01')], heute, new Set([-900001])).map((f) => f.slug), ['y'])
pruefe('Erste Folge = Folgenzahl + 1 zählt, = Folgenzahl nicht', staffelnOhneSeite(titel, [rel('a', -900002, 9, '2027-01-01'), rel('b', -900002, 8, '2027-01-01')], heute).map((f) => f.slug), ['a'])
pruefe('vergangener Termin: kein Fund', staffelnOhneSeite(titel, [rel('alt', -900001, 9, '2026-11-23')], heute), [])
pruefe('Termin heute zählt noch', staffelnOhneSeite(titel, [rel('heute', -900001, 9, heute)], heute).length, 1)
pruefe('ohne Folgennummer oder erste Folge 1: kein Fund', staffelnOhneSeite(titel, [rel('n', -900001, undefined, '2027-03-24'), rel('eins', -900001, 1, '2027-03-24')], heute), [])
pruefe('Titel ohne Folgenzahl: nichts zu vergleichen', staffelnOhneSeite(titel, [rel('d', -900004, 50, '2027-03-24')], heute), [])
pruefe('widerlegtes Release: kein Fund', staffelnOhneSeite(titel, [rel('w', -900001, 9, '2027-03-24', { widerlegt: { am: '2026-11-20', grund: 'x', gemeldet: true } })], heute), [])
pruefe('Release eines unbekannten Titels: kein Fund', staffelnOhneSeite(titel, [rel('u', -999999, 9, '2027-03-24')], heute), [])
pruefe('Fund nennt Titel, Folge und Tag', staffelnOhneSeite(titel, [s2], heute), [{ slug: 'alpha-s2', titleId: -900001, titel: 'Alpha', ab: 9, am: '2027-03-24' }])

const mitStaffeln = [{ id: -900009, titleEn: 'Theta', episodes: 16, staffeln: [{ nr: 1, folgen: 8 }, { nr: 2, folgen: 8, start: '2027-03-24' }] }, { id: -900010, titleEn: 'Iota', episodes: 8, staffeln: [{ nr: 1, folgen: 8 }] }, { id: -900011, titleEn: 'Kappa', episodes: 16, staffeln: [{ nr: 1, folgen: 16 }] }]
pruefe('Folgenzahl 16 aus Staffeln 8+8: Release ab Folge 9 ist ein Fund (Blindheit 25.11.2026)', staffelnOhneSeite(mitStaffeln, [rel('t2', -900009, 9, '2027-03-24')], heute).map((f) => f.slug), ['t2'])
pruefe('alter Stand (eine Staffel, 8 Folgen): Release ab Folge 9 ist ebenfalls ein Fund', staffelnOhneSeite(mitStaffeln, [rel('i2', -900010, 9, '2027-03-24')], heute).map((f) => f.slug), ['i2'])
pruefe('Staffel 1 mit 16 Folgen: Release ab Folge 9 ist kein Fund, ab Folge 17 schon', staffelnOhneSeite(mitStaffeln, [rel('k1', -900011, 9, '2027-03-24'), rel('k2', -900011, 17, '2027-03-24')], heute).map((f) => f.slug), ['k2'])

const klein = [{ id: -900006, titleEn: undefined, titleDe: undefined, episodes: 1 }, { id: -900007, titleEn: undefined, titleDe: 'Zeta', episodes: 0 }, { id: -900008, titleEn: 'Eta', titleDe: 'Zeta', episodes: 1 }]
pruefe('erste Folge 2 hinter 1 Folge: Fund; Name fällt auf Kennung zurück', staffelnOhneSeite(klein, [rel('k', -900006, 2, '2027-01-01')], heute).map((f) => f.titel), ['-900006'])
pruefe('erste Folge 1 hinter 0 Folgen: kein Fund (erste Staffel)', staffelnOhneSeite(klein, [rel('n', -900007, 1, '2027-01-01')], heute), [])
pruefe('Name: englischer vor deutschem, deutscher vor Kennung', [staffelnOhneSeite(klein, [rel('d', -900008, 2, '2027-01-01')], heute)[0]!.titel, staffelnOhneSeite(klein, [rel('d', -900007, 2, '2027-01-01')], heute)[0]!.titel], ['Eta', 'Zeta'])

const f1 = staffelnOhneSeite(titel, [s2, rel('y', -900003, 12, '2027-01-01'), rel('b2', -900002, 9, '2027-02-01')], heute)
const bek = new Map([['alpha-s2', 'Grund'], ['alt-eintrag', 'Grund']])
pruefe('Ratsche: neuer Fall und erledigter Eintrag werden getrennt genannt', abweichungVonBekannt(f1, bek), { neu: ['b2'], erledigt: ['alt-eintrag'] })
pruefe('Ratsche: alles bekannt, nichts erledigt', abweichungVonBekannt(f1.slice(0, 1), new Map([['alpha-s2', 'Grund']])), { neu: [], erledigt: [] })
pruefe('Ratsche: zwei Termine desselben Release zählen einmal', abweichungVonBekannt([...f1.slice(0, 1), ...f1.slice(0, 1)], new Map()).neu, ['alpha-s2'])

/* Exit-Zweig des Bestandsprüfers: je Meldeart ein Fall (neu / erledigt) und der grüne Gegenfall. */
const nurNeu = bestandUrteil(f1.slice(0, 1), new Map())
pruefe('Bestand: nur ein neuer Fall ist rot', [nurNeu.rot, nurNeu.meldungen.length], [true, 1])
const nurErledigt = bestandUrteil([], new Map([['erfundener-eintrag', 'Grund']]))
pruefe('Bestand: nur ein erledigter Eintrag ist rot', [nurErledigt.rot, nurErledigt.meldungen], [true, ['FEHLER: erfundener-eintrag steht in BEKANNT, ist aber kein Fall mehr — Eintrag streichen']])
pruefe('Bestand: alles bekannt ist grün', bestandUrteil(f1.slice(0, 1), new Map([['alpha-s2', 'Grund']])), { rot: false, meldungen: [] })

/* Reiter (02.12.2026): der Zähler „ohne Reiter“ und die Ableitung der Grenzen aus belegten Terminen. */
const fall = (ab: number) => ({ slug: `s${ab}`, titleId: -900001, titel: 'Alpha', ab, am: '2027-03-24' })
pruefe('ohne Reiter: ohne Datei, ohne passende Staffel: Fund; mit Staffel ab dieser Folge: keiner', [ohneReiter([fall(9)], new Map()).length, ohneReiter([fall(9)], new Map([[-900001, [[1, 1, 8]]]])).length, ohneReiter([fall(9)], new Map([[-900001, [[1, 1, 8], [2, 9, 16]]]])).length], [1, 1, 0])
pruefe('ohne Reiter: Staffel 3 ohne Reiter, Staffel 2 hat einen', ohneReiter([fall(9), fall(17)], new Map([[-900001, [[1, 1, 8], [2, 9, 16]]]])).map((f) => f.ab), [17])

const s1 = { staffeln: [{ nr: 1, folgen: 8 }] }
const plan = (ab: number | undefined, anzahl?: number, extra: object = {}) => ({ schedule: { firstEpisodeDate: '2027-03-24', firstEpisodeNumber: ab, episodeCount: anzahl }, ...extra }) as never
pruefe('Staffeln aus Terminen: Staffel 2 ab Folge 9 mit 8 Folgen', staffelnAusReleases(s1, [plan(9, 8)]), [[1, 1, 8], [2, 9, 16]])
pruefe('Staffeln aus Terminen: ohne Folgenzahl bleibt die Staffel offen', staffelnAusReleases(s1, [plan(9)]), [[1, 1, 8], [2, 9]])
pruefe('Staffeln aus Terminen: Lücke (Start 10 statt 9) erfindet keine Staffel', staffelnAusReleases(s1, [plan(10, 8)]), undefined)
pruefe('Staffeln aus Terminen: Kette Staffel 2 und 3, gleicher Start einmal', staffelnAusReleases(s1, [plan(17, 8), plan(9, 8), plan(9, 8)]), [[1, 1, 8], [2, 9, 16], [3, 17, 24]])
pruefe('Staffeln aus Terminen: nach einer offenen Staffel endet die Kette', staffelnAusReleases(s1, [plan(9), plan(17, 8)]), [[1, 1, 8], [2, 9]])
pruefe('Staffeln aus Terminen: widerlegt, ohne Folgennummer, Folge ≤ Staffel 1: nichts', staffelnAusReleases(s1, [plan(9, 8, { widerlegt: { am: '2026-12-01', grund: 'x', gemeldet: true } }), plan(undefined, 8), plan(8, 8)]), undefined)
/* Gleiche Startfolge, mehrere Termine (Prüfer 5710, A4a): das Ergebnis hängt nicht an der Reihenfolge. */
pruefe('Staffeln aus Terminen: belegte Zahl schlägt „ohne“, beide Reihenfolgen', [staffelnAusReleases(s1, [plan(9), plan(9, 8)]), staffelnAusReleases(s1, [plan(9, 8), plan(9)])], [[[1, 1, 8], [2, 9, 16]], [[1, 1, 8], [2, 9, 16]]])
pruefe('Staffeln aus Terminen: zwei verschiedene Zahlen lassen die Staffel offen, beide Reihenfolgen', [staffelnAusReleases(s1, [plan(9, 8), plan(9, 10), plan(17, 8)]), staffelnAusReleases(s1, [plan(17, 8), plan(9, 10), plan(9, 8)])], [[[1, 1, 8], [2, 9]], [[1, 1, 8], [2, 9]]])
/* Randfälle 0 (A4d): Staffel 1 ohne Folgen leitet nichts ab, Folgenzahl 0 ist unbelegt (offene Staffel). */
pruefe('Staffeln aus Terminen: Staffel 1 mit 0 Folgen: nichts', staffelnAusReleases({ staffeln: [{ nr: 1, folgen: 0 }] }, [plan(1, 8)]), undefined)
pruefe('Staffeln aus Terminen: Folgenzahl 0 lässt die Staffel offen', staffelnAusReleases(s1, [plan(9, 0)]), [[1, 1, 8], [2, 9]])
pruefe('Staffeln aus Terminen: ohne Staffel 1 oder ohne Staffeln nichts', [staffelnAusReleases({ staffeln: undefined }, [plan(9, 8)]), staffelnAusReleases({ staffeln: [{ nr: 2, folgen: 8 }] }, [plan(9, 8)])], [undefined, undefined])

console.log(`${fehler ? '✖' : '✓'} Staffel ohne Seite: ${fehler} Fehler`)
process.exit(fehler ? 1 : 0)
