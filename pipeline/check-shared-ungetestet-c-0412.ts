/**
 * Zusicherungen für drei Funktionen aus `shared/`, deren Name bisher in keinem Test vorkam (Q6k, Nacht 04.12.2026):
 * `dubAbdeckung` (shared/dub-grenze.ts), `juengsteNein` (shared/nein-wiedervorlage.ts) und
 * `markiereNachLuecke` (shared/luecken.ts). Die Soll-Werte sind eigene Literale, nicht aus dem Prüfling gelesen.
 * Läuft in `check:logic`; Mutationsprobe `tools/mutationen/shared-ungetestet-c-0412.json`.
 */
import { dubAbdeckung, type DubBereich } from '../shared/dub-grenze.ts'
import { juengsteNein, type NeinBeleg } from '../shared/nein-wiedervorlage.ts'
import { markiereNachLuecke } from '../shared/luecken.ts'
import type { ReleaseEvent, VermerkAusgeblieben } from '../shared/types.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`FEHLER: ${name}\n  soll:  ${JSON.stringify(soll)}\n  ist:   ${JSON.stringify(ist)}`)
}

// ---------- dubAbdeckung ----------
const deutsch = (from: number, to: number): DubBereich => ({ from, to, dub: true })
const ohneTon = (from: number, to: number): DubBereich => ({ from, to, dub: false })

gleich('ohne Bereiche gilt dub für die ganze Serie (12)', dubAbdeckung(undefined, 12), { belegt: 12, vollstaendig: true })
gleich('leere Bereichsliste wie ohne Bereiche (5)', dubAbdeckung([], 5), { belegt: 5, vollstaendig: true })
gleich('ohne Bereiche und ohne Folgenzahl: 0 belegt, keine Aussage', dubAbdeckung(undefined, undefined), { belegt: 0, vollstaendig: true })
gleich('Kill Blue: 1–4 belegt bei 12 Folgen ist nicht vollständig', dubAbdeckung([deutsch(1, 4)], 12), { belegt: 4, vollstaendig: false })
gleich('1–4 deutsch, 5–12 ohne Ton: nur 4 zählen', dubAbdeckung([deutsch(1, 4), ohneTon(5, 12)], 12), { belegt: 4, vollstaendig: false })
gleich('nur Bereiche ohne Ton: 0 belegt', dubAbdeckung([ohneTon(1, 12)], 12), { belegt: 0, vollstaendig: false })
gleich('zwei deutsche Bereiche werden addiert (6 + 5)', dubAbdeckung([deutsch(1, 6), deutsch(8, 12)], 12), { belegt: 11, vollstaendig: false })
gleich('ein Bereich 1–1 zählt als eine Folge (Grenze to = from)', dubAbdeckung([deutsch(3, 3)], 12), { belegt: 1, vollstaendig: false })
gleich('Grenze: belegt = gesamt ist vollständig', dubAbdeckung([deutsch(1, 12)], 12), { belegt: 12, vollstaendig: true })
gleich('Grenze: belegt knapp unter gesamt (11 von 12)', dubAbdeckung([deutsch(1, 11)], 12), { belegt: 11, vollstaendig: false })
gleich('Grenze: belegt über gesamt (durchgehend gezählt) bleibt vollständig', dubAbdeckung([deutsch(1, 13)], 12), { belegt: 13, vollstaendig: true })
gleich('Bereiche ohne Folgenzahl: keine Aussage, aber gezählt', dubAbdeckung([deutsch(1, 4)], undefined), { belegt: 4, vollstaendig: true })
gleich('Folgenzahl 0 gilt als unbekannt', dubAbdeckung([deutsch(1, 4)], 0), { belegt: 4, vollstaendig: true })
gleich('verkehrter Bereich (to < from) zählt nie negativ', dubAbdeckung([deutsch(5, 3), deutsch(1, 2)], 12), { belegt: 2, vollstaendig: false })

// ---------- juengsteNein ----------
let nr = 0
const beleg = (anilistId: number, platform: string, rest: Partial<NeinBeleg>): NeinBeleg => ({ anilistId, platform, url: `https://example.org/${++nr}`, ...rest })
const urls = (l: NeinBeleg[]): (string | undefined)[] => l.map((b) => b.url)

const altNein = beleg(901, 'crunchyroll', { dub: false, checkedAt: '2026-09-01' })
const neuJa = beleg(901, 'crunchyroll', { dub: true, checkedAt: '2026-10-01' })
gleich('jüngeres Ja hebt das Nein auf', juengsteNein([altNein, neuJa]), [])
gleich('Reihenfolge der Eingabe egal: jüngeres Ja zuerst', juengsteNein([neuJa, altNein]), [])
const altJa = beleg(902, 'netflix', { dub: true, checkedAt: '2026-09-01' })
const neuNein = beleg(902, 'netflix', { dub: false, checkedAt: '2026-10-01' })
gleich('jüngeres Nein nach älterem Ja bleibt', urls(juengsteNein([altJa, neuNein])), urls([neuNein]))
gleich('jüngeres Nein vor älterem Ja in der Liste bleibt', urls(juengsteNein([neuNein, altJa])), urls([neuNein]))
const gleichtagJa = beleg(903, 'adn', { dub: true, checkedAt: '2026-10-01' })
const gleichtagNein = beleg(903, 'adn', { available: false, checkedAt: '2026-10-01T08:30:00Z' })
gleich('gleicher Tag: der spätere in der Liste gewinnt (Nein zuletzt)', urls(juengsteNein([gleichtagJa, gleichtagNein])), urls([gleichtagNein]))
gleich('gleicher Tag: der spätere in der Liste gewinnt (Ja zuletzt)', juengsteNein([gleichtagNein, gleichtagJa]), [])
const nein904 = beleg(904, 'disney', { available: false, checkedAt: '2026-08-01' })
gleich('jüngerer Beleg ohne Urteil verdrängt das Nein nicht', urls(juengsteNein([nein904, beleg(904, 'disney', { checkedAt: '2026-11-01' })])), urls([nein904]))
gleich('Beleg ohne Datum zählt nicht', juengsteNein([beleg(905, 'adn', { dub: false })]), [])
const datiert906 = beleg(906, 'adn', { dub: false, checkedAt: '2026-07-01' })
gleich('Beleg ohne Datum verdrängt das datierte Nein nicht', urls(juengsteNein([datiert906, beleg(906, 'adn', { dub: true })])), urls([datiert906]))
const crNein = beleg(907, 'crunchyroll', { dub: false, checkedAt: '2026-10-01' })
const nfJa = beleg(907, 'netflix', { dub: true, checkedAt: '2026-11-01' })
gleich('ein Ja bei einem anderen Anbieter hebt das Nein nicht auf', urls(juengsteNein([crNein, nfJa])), urls([crNein]))
const idNein = beleg(908, 'netflix', { dub: false, checkedAt: '2026-10-01' })
const idJa = beleg(909, 'netflix', { dub: true, checkedAt: '2026-11-01' })
gleich('ein Ja bei einem anderen Titel hebt das Nein nicht auf', urls(juengsteNein([idNein, idJa])), urls([idNein]))
const dubJaVerfuegbarNein = beleg(910, 'prime', { dub: true, available: false, checkedAt: '2026-10-01' })
gleich('dub ja, aber nicht im Angebot: ist ein Nein', urls(juengsteNein([dubJaVerfuegbarNein])), urls([dubJaVerfuegbarNein]))
const dubNeinVerfuegbarJa = beleg(911, 'prime', { dub: false, available: true, checkedAt: '2026-10-01' })
gleich('dub nein, aber im Angebot: ist ein Nein', urls(juengsteNein([dubNeinVerfuegbarJa])), urls([dubNeinVerfuegbarJa]))
gleich('nur Ja-Belege: nichts', juengsteNein([beleg(912, 'adn', { dub: true, checkedAt: '2026-10-01' }), beleg(913, 'adn', { available: true, checkedAt: '2026-10-02' })]), [])
gleich('leere Eingabe', juengsteNein([]), [])
const zwei1 = beleg(914, 'adn', { dub: false, checkedAt: '2026-10-01' })
const zwei2 = beleg(915, 'adn', { dub: false, checkedAt: '2026-10-02' })
gleich('zwei Titel: beide Neins bleiben, in Eingabereihenfolge', urls(juengsteNein([zwei1, zwei2])), urls([zwei1, zwei2]))

// ---------- markiereNachLuecke ----------
const vermerk = (extra: Partial<VermerkAusgeblieben> = {}): VermerkAusgeblieben => ({ erwartetAm: '2026-09-13T08:00:00Z', ...extra }) as VermerkAusgeblieben
function ev(episode: number | undefined, extra: Partial<ReleaseEvent> = {}): ReleaseEvent {
  return { id: `x-${episode}`, releaseSlug: 'x', titleId: 900001, date: '2026-09-20', releaseType: 'weekly', platform: 'crunchyroll', episode, ...extra } as ReleaseEvent
}
const marken = (l: ReleaseEvent[]): (boolean | undefined)[] => l.map((e) => e.nachLuecke)

const reihe = [ev(7), ev(8, { estimated: true, verpasst: vermerk() }), ev(9, { estimated: true }), ev(10, { estimated: true }), ev(11, { estimated: false })]
const ergebnis = markiereNachLuecke(reihe)
gleich('Lücke bei 8: 9 und 10 (geschätzt) tragen nachLuecke, 7, 8 und belegte 11 nicht', marken(ergebnis), [undefined, undefined, true, true, undefined])
gleich('gibt dieselbe Liste zurück', ergebnis === reihe, true)

const ohneLuecke = [ev(1), ev(2, { estimated: true }), ev(3, { estimated: true })]
gleich('ohne Ausfall wird nichts markiert', marken(markiereNachLuecke(ohneLuecke)), [undefined, undefined, undefined])
gleich('leere Liste bleibt leer', markiereNachLuecke([]), [])

const nachgeholt = [ev(8, { estimated: true, verpasst: vermerk({ erschienenAm: '2026-10-04' }) }), ev(9, { estimated: true })]
gleich('nachgeholter Ausfall (erschienenAm) ist keine Lücke', marken(markiereNachLuecke(nachgeholt)), [undefined, undefined])

const zweiLuecken = [ev(5, { estimated: true }), ev(6, { estimated: true, verpasst: vermerk() }), ev(8, { estimated: true, verpasst: vermerk() }), ev(9, { estimated: true })]
gleich('mehrere Ausfälle: die erste (kleinste) Nummer zählt, nicht die letzte', marken(markiereNachLuecke(zweiLuecken)), [undefined, undefined, undefined, true])
const umgekehrt = [ev(9, { estimated: true }), ev(8, { estimated: true, verpasst: vermerk() }), ev(6, { estimated: true, verpasst: vermerk() }), ev(7, { estimated: true })]
gleich('mehrere Ausfälle in beliebiger Listenreihenfolge: kleinste Nummer', marken(markiereNachLuecke(umgekehrt)), [true, undefined, undefined, true])

const verpasstUndNachher = [ev(8, { verpasst: vermerk() }), ev(9, { estimated: true, verpasst: vermerk({ erschienenAm: '2026-10-04' }) }), ev(10, { estimated: true })]
gleich('Folge nach der Lücke mit eigenem Vermerk bekommt keine zweite Marke, 10 schon', marken(markiereNachLuecke(verpasstUndNachher)), [undefined, undefined, true])

const gleicheNummer = [ev(8, { verpasst: vermerk() }), ev(8, { date: '2026-09-27', estimated: true }), ev(9, { date: '2026-09-27', estimated: true })]
gleich('fortgeschriebene Folge mit derselben Nummer wie die Lücke wird nicht markiert, die nächste schon', marken(markiereNachLuecke(gleicheNummer)), [undefined, undefined, true])

const ohneNummer = [ev(8, { verpasst: vermerk() }), ev(undefined, { estimated: true })]
gleich('geschätzter Termin ohne Folgennummer wird nicht markiert', marken(markiereNachLuecke(ohneNummer)), [undefined, undefined])
const luecheOhneNummer = [ev(undefined, { verpasst: vermerk() }), ev(3, { estimated: true })]
gleich('Ausfall ohne Folgennummer ergibt keine Grenze', marken(markiereNachLuecke(luecheOhneNummer)), [undefined, undefined])

console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : 'shared (dubAbdeckung, juengsteNein, markiereNachLuecke): alle Zusicherungen halten.')
process.exit(fehler ? 1 : 0)
