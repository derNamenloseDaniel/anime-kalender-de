/**
 * Anbieter-Staffel ohne Nummer bei uns (`lib/staffel-nach-summe.ts`, `lib/staffel-zeichen.ts`, 01.01.2027): die Regeln mit den Größen
 * echter Fälle, je Regel ein Fall, der offen bleiben muss. Den echten Abholer prüft `check-anbieterstaffeln-reihe.ts`.
 */
import { groesseDerStaffel, type ReiheMeldung } from './lib/anbieterstaffeln-reihe.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import { passtGrob } from './lib/folgenzahl-andere-staffel.ts'
import { titelNachSumme, type SummenTitel } from './lib/staffel-nach-summe.ts'
import { staffelNummern } from './lib/staffel-nummern.ts'
import { ordneUeberZeichen, type ZeichenLage } from './lib/staffel-zeichen.ts'

const fehler: string[] = []
const gleich = (was: string, ist: unknown, soll: unknown): void => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${was}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

/* --- Folgensumme. Kette: [Folgen, Nummer]; Kennung 101, 102 … in Reihenfolge. --- */
type Glied = [folgen: number | undefined, nummer?: number]
const kette = (glieder: Glied[]): SummenTitel[] => glieder.map(([folgen, nummer], i) => ({ id: 101 + i, folgen, nummer }))
const nachSumme = (glieder: Glied[], staffelNr: number, groessen: Record<number, number>) =>
  titelNachSumme({ kette: kette(glieder), staffelNr, groessen: new Map(Object.entries(groessen).map(([k, v]) => [Number(k), v])) })

const DR_STONE: Glied[] = [[24, 1], [11, 2], [11, 3], [11, 3], [12], [12], [13]]
gleich('Dr. Stone: Staffel 4 mit 37 Folgen sind drei Titel', nachSumme(DR_STONE, 4, { 4: 37 }), [105, 106, 107])
gleich('Dr. Stone: mit 24 Folgen die ersten beiden', nachSumme(DR_STONE, 4, { 4: 24 }), [105, 106])
gleich('Dr. Stone: 12 Folgen haben zwei Titel', nachSumme(DR_STONE, 4, { 4: 12 }), null)
gleich('Dr. Stone: 36 Folgen gehen nicht auf', nachSumme(DR_STONE, 4, { 4: 36 }), null)
gleich('Dr. Stone: 25 hätten nur die hinteren beiden', nachSumme(DR_STONE, 4, { 4: 25 }), null)
gleich('Dr. Stone: Staffel 5 ohne bekannte Staffel 4', nachSumme(DR_STONE, 5, { 5: 13 }), null)
gleich('Dr. Stone: Staffel 5 nach einer bekannten Staffel 4', nachSumme(DR_STONE, 5, { 4: 24, 5: 13 }), [107])
gleich('Folgenzahl der gefragten Staffel unbekannt', nachSumme(DR_STONE, 4, { 1: 24 }), null)

const SUPER_WINGS: Glied[] = [[52, 1], [52, 2], [40], [40, 4], [40], [40, 6]]
gleich('Super Wings: Staffel 3 zwischen 2 und 4', nachSumme(SUPER_WINGS, 3, { 3: 40 }), [103])
gleich('Super Wings: Staffel 5 zwischen 4 und 6', nachSumme(SUPER_WINGS, 5, { 1: 50, 2: 50, 5: 40 }), [105])
gleich('Super Wings: Staffel 7 führt die Reihe nicht', nachSumme(SUPER_WINGS, 7, { 7: 40 }), null)
gleich('Super Wings: Staffel 3 mit anderer Folgenzahl', nachSumme(SUPER_WINGS, 3, { 3: 39 }), null)
gleich('Beim Anbieter ist Staffel 2 halb so lang: andere Zählung', nachSumme(SUPER_WINGS, 3, { 2: 26, 3: 40 }), null)
gleich('Beim Anbieter ist Staffel 1 doppelt so lang: andere Zählung', nachSumme(SUPER_WINGS, 3, { 1: 104, 3: 40 }), null)
gleich('Staffel 1 um die Hälfte länger zählt noch gleich', nachSumme([[30, 1], [13]], 2, { 1: 45, 2: 13 }), [102])
gleich('Staffel 1 noch eine Folge länger nicht mehr', nachSumme([[30, 1], [13]], 2, { 1: 46, 2: 13 }), null)
gleich('Staffel 1 um ein Drittel kürzer zählt noch gleich', nachSumme([[30, 1], [13]], 2, { 1: 20, 2: 13 }), [102])
gleich('Staffel 1 noch eine Folge kürzer nicht mehr', nachSumme([[30, 1], [13]], 2, { 1: 19, 2: 13 }), null)
gleich('Staffel 1 ohne Folgenzahl bei uns widerspricht nicht', nachSumme([[undefined, 1], [13]], 2, { 1: 24, 2: 13 }), [102])
gleich('Eine spätere Staffel mit Nummer stört nicht', nachSumme(SUPER_WINGS, 3, { 3: 40, 6: 5 }), [103])

const TOKYO_GHOUL: Glied[] = [[12, 1], [12, 2], [12], [12, 4]]
gleich('Tokyo Ghoul: Staffel 3 mit 24 Folgen reicht über den Titel mit Nummer 4', nachSumme(TOKYO_GHOUL, 3, { 3: 24 }), [103, 104])
gleich('Tokyo Ghoul: Staffel 3 mit 12 Folgen ist einer', nachSumme(TOKYO_GHOUL, 3, { 3: 12 }), [103])

gleich('Tokyo Ghoul: eine gemeldete Staffel 4 gehört zum Titel mit dieser Nummer', nachSumme(TOKYO_GHOUL, 3, { 3: 12, 4: 12 }), [103])

const IKKI: Glied[] = [[13, 1], [12], [12], [12], [3]]
gleich('Ikki Tousen: Staffel 2 allein hat drei Stellen', nachSumme(IKKI, 2, { 2: 12 }), null)
gleich('Ikki Tousen: mit Staffel 3 und 4 dahinter bleibt eine', nachSumme(IKKI, 2, { 2: 12, 3: 12, 4: 12 }), [102])
gleich('Ikki Tousen: Staffel 3 mit 2 davor und 4 dahinter', nachSumme(IKKI, 3, { 2: 12, 3: 12, 4: 12 }), [103])
gleich('Ikki Tousen: Staffel 4', nachSumme(IKKI, 4, { 2: 12, 3: 12, 4: 12 }), [104])
gleich('Ikki Tousen: nur Staffel 3 dahinter, zwei Stellen frei', nachSumme(IKKI, 2, { 2: 12, 3: 12 }), null)
gleich('Ikki Tousen: eine Staffel dahinter passt nirgends', nachSumme(IKKI, 2, { 2: 12, 3: 12, 4: 12, 5: 7 }), null)
gleich('Ikki Tousen: die Staffel davor passt nicht', nachSumme(IKKI, 3, { 2: 7, 3: 12, 4: 12 }), null)
gleich('Spätere Staffeln werden von hinten gelegt', nachSumme([[12, 1], [12], [13], [12], [14]], 2, { 2: 12, 3: 13, 4: 14 }), [102])
gleich('Ein Titel mit einer Folge am Ende der Summe', nachSumme([[12, 1], [12], [1]], 2, { 2: 13 }), [102, 103])
gleich('Eine unbekannte Staffel davor ist kein Titel mit einer Folge', nachSumme([[12, 1], [1], [13]], 3, { 3: 13 }), null)
gleich('Fairy Tail: Staffel 4 mit 25 Folgen ist nicht „100 Years Quest“', nachSumme([[175, 1], [102, 2], [51, 3], [25]], 4, { 4: 25 }), null)
gleich('Lange Serie, der Anbieter zählt sie als eine Staffel', nachSumme([[175, 1], [25]], 2, { 1: 175, 2: 25 }), [102])
gleich('60 Folgen ohne gemeldete Staffel 1 gehen noch', nachSumme([[60, 1], [25]], 2, { 2: 25 }), [102])
gleich('61 Folgen ohne gemeldete Staffel 1 nicht mehr', nachSumme([[61, 1], [25]], 2, { 2: 25 }), null)
gleich('Naruto: eine Staffel der ersten Serie ist nicht die zweite Serie', nachSumme([[220, 1], [500]], 5, { 1: 19, 2: 33, 3: 28, 4: 26, 5: 29 }), null)
gleich('Zwischen den Nummern fehlt eine Folgenzahl', nachSumme([[12, 1], [12], [undefined], [12, 4]], 2, { 2: 12 }), null)
gleich('Hinter der nächsten Nummer stört sie nicht', nachSumme([[12, 1], [12], [12, 3], [undefined]], 2, { 2: 12 }), [102])
gleich('Keine Nummer davor', nachSumme([[12], [12], [12, 3]], 2, { 2: 12 }), null)
gleich('Nummern einer Unterserie fallen zurück', nachSumme([[12, 1], [24, 2], [12, 1], [12, 2], [13]], 3, { 3: 13 }), null)
gleich('Schon die zweite Nummer fällt zurück', nachSumme([[24, 2], [12, 1], [12], [13]], 3, { 2: 12, 3: 13 }), null)
gleich('Zwischen den Nummern ist kein Platz', nachSumme([[12, 1], [14, 3]], 2, { 2: 14 }), null)
gleich('Die Staffel dahinter hat eine Folge mehr als unsere', nachSumme([[12, 1], [13], [14]], 2, { 2: 13, 3: 15 }), null)
gleich('Die Staffel dahinter passt', nachSumme([[12, 1], [13], [14]], 2, { 2: 13, 3: 14 }), [102])
gleich('Die Staffel davor reicht schon über die nächste Nummer', nachSumme([[12, 1], [12], [12, 4], [13]], 3, { 2: 24, 3: 13 }), null)

/* --- Die Nummer in Klammern, wie aniSearch sie schreibt. --- */
const glied = (id: number, name: string, jpStart: string) => ({ id, name, format: 'TV', jpStart })
const FLUEGEL = [glied(101, 'Flugprobe', '2014-09-01'), glied(102, 'Flugprobe (Staffel 2)', '2017-03-01'), glied(103, 'Flugprobe Missionen', '2019-02-25'), glied(104, 'Flugprobe (Staffel 4)', '2020-03-30'), glied(105, 'Flugprobe: Tiere', '2021-03-29'), glied(106, 'Flugprobe: Staffel 6', '2022-02-28')]
gleich('„(Staffel 2)“ hinter dem Reihennamen', [...staffelNummern(FLUEGEL)].sort((a, b) => a[0] - b[0]), [[101, 1], [102, 2], [104, 4], [106, 6]])
gleich('„(Staffel 2)“ hinter einem eigenen Namen zählt nicht', staffelNummern([FLUEGEL[0]!, glied(102, 'Flugprobe Missionen (Staffel 2)', '2017-03-01'), FLUEGEL[5]!]).get(102), undefined)

/* --- Die Zeichen zusammen. --- */
const SEITE = 'B0SEITE003'
const adresse = (kennung: string) => `https://www.amazon.de/gp/video/detail/${kennung}`
const meldung = (x: Partial<ReiheMeldung> = {}): ReiheMeldung => ({ befund: 'dub', folge_nr: null, folgen: 40, staffel: 3, staffeln: null, notiz: `Amazon-Seite ${SEITE}: alle 40 Folgen geprüft`, gemeldet_am: '2026-12-28T10:00:00Z', ...x })
const beleg = (anilistId: number, x: Partial<DubCheck> = {}): DubCheck => ({ anilistId, platform: 'primevideo', url: adresse(`B0BELEG${100 + Math.abs(anilistId)}`), dub: true, checkedAt: '2026-10-01', ...x })
const FOLGEN: Record<number, number> = { 101: 52, 102: 52, 103: 40, 104: 40, 105: 40, 106: 40 }
const BESTAND = FLUEGEL.map((m) => ({ id: m.id, episodes: FOLGEN[m.id] }))

function zeichen(x: Partial<ZeichenLage> = {}) {
  const gruppe = x.gruppe ?? [meldung()]
  const u = ordneUeberZeichen({ gruppe, alle: gruppe, plattform: 'primevideo', url: adresse('B0AUFTRAG1'), kennung: SEITE, staffelNr: 3, ids: [101], reihe: FLUEGEL, liste: BESTAND, belege: [], ausWegen: [], handwege: [], ...x })
  return u && ('ids' in u ? `${u.art} ${u.ids.join()}` : `${u.art}: ${u.zuTun}`)
}
gleich('Ohne Beleg: der Titel bekommt die Seite', zeichen(), 'titel 103')
gleich('Steht das Ja schon, ist nichts zu schreiben', zeichen({ belege: [beleg(103)] }), 'schon 103')
gleich('Ein Ja bis zur letzten Folge zählt auch', zeichen({ belege: [beleg(103, { dubRanges: [{ from: 1, to: 40, dub: true }] })] }), 'schon 103')
gleich('Ein Ja für einen Teil reicht nicht', zeichen({ belege: [beleg(103, { dubRanges: [{ from: 1, to: 39, dub: true }] })] }), 'titel 103')
gleich('Ein Ja ab Folge 2 reicht nicht', zeichen({ belege: [beleg(103, { dubRanges: [{ from: 2, to: 40, dub: true }] })] }), 'titel 103')
gleich('Ein Nein ist kein Ja', zeichen({ belege: [beleg(103, { dub: false })] }), 'titel 103')
gleich('Ein Bereich ohne Deutsch ist kein Ja', zeichen({ belege: [beleg(103, { dub: undefined, dubRanges: [{ from: 1, to: 40, dub: false }] })] }), 'titel 103')
gleich('Ein Ja aus einem Artikel ist keine Messung', zeichen({ belege: [beleg(103, { nurArtikel: true })] }), 'titel 103')
gleich('Ein Weg, den es nicht mehr gibt, sagt kein Ja', zeichen({ belege: [beleg(103, { available: false })] }), 'titel 103')
gleich('Das Ja eines anderen Anbieters zählt nicht', zeichen({ belege: [beleg(103, { platform: 'netflix' })] }), 'titel 103')
gleich('Das Ja eines anderen Titels zählt nicht', zeichen({ belege: [beleg(104)] }), 'titel 103')
const nein = [meldung({ befund: 'kein_dub' })]
gleich('„Kein Deutsch“ ohne Widerspruch', zeichen({ gruppe: nein }), 'titel 103')
gleich('„Kein Deutsch“ gegen ein Ja bleibt offen', zeichen({ gruppe: nein, belege: [beleg(103)] }), 'offen: Beleg am Titel 103 prüfen')
gleich('„Kein Deutsch“ gegen ein Ja aus einem Artikel bleibt offen', zeichen({ gruppe: nein, belege: [beleg(103, { nurArtikel: true })] }), 'offen: Beleg am Titel 103 prüfen')
gleich('„Kein Deutsch“ neben einem Nein', zeichen({ gruppe: nein, belege: [beleg(103, { dub: false })] }), 'titel 103')
gleich('Ja und Nein in einer Meldung sind kein Ja', zeichen({ gruppe: [meldung({ folge_nr: 1 }), meldung({ folge_nr: 40, befund: 'kein_dub' })], belege: [beleg(103)] }), 'offen: Beleg am Titel 103 prüfen')
gleich('„Nicht verfügbar“ ordnet nichts zu', zeichen({ gruppe: [meldung(), meldung({ befund: 'weg' })] }), null)
gleich('Netflix hat keine Seite je Staffel', zeichen({ plattform: 'netflix' }), null)
gleich('Am Tag der Meldung lief die nächste Staffel noch nicht', zeichen({ staffelNr: 7, reihe: [...FLUEGEL, glied(107, 'Flugprobe: Zukunft', '2027-01-09')], liste: [...BESTAND, { id: 107, episodes: 40 }] }), null)
gleich('Eine Staffel, die am Tag der Meldung begann, zählt', zeichen({ staffelNr: 7, reihe: [...FLUEGEL, glied(107, 'Flugprobe: Zukunft', '2026-12-28')], liste: [...BESTAND, { id: 107, episodes: 40 }] }), 'titel 107')
gleich('Zwei Tage gemeldet: der spätere zählt', zeichen({ staffelNr: 7, gruppe: [meldung(), meldung({ gemeldet_am: '2026-09-01T10:00:00Z' })], reihe: [...FLUEGEL, glied(107, 'Flugprobe: Zukunft', '2026-12-28')], liste: [...BESTAND, { id: 107, episodes: 40 }] }), 'titel 107')
gleich('Die Meldungen der Adresse bestätigen unsere Zählung', zeichen({ alle: [meldung(), meldung({ staffel: 2, folgen: 50, notiz: 'Amazon-Seite B0SEITE002: alle 50 Folgen geprüft' })] }), 'titel 103')
gleich('Andere Ausgabe derselben Staffel: die gelesene Seite zählt', zeichen({ alle: [meldung(), meldung({ folgen: 12, notiz: 'Amazon-Seite B0ANDERE03: alle 12 Folgen geprüft' })] }), 'titel 103')
gleich('Die Meldungen der Adresse widersprechen unserer Zählung', zeichen({ alle: [meldung(), meldung({ staffel: 2, folgen: 26, notiz: 'Amazon-Seite B0SEITE002: alle 26 Folgen geprüft' })] }), null)
const ohneGroesse = [meldung({ folgen: null, notiz: null })]
gleich('Ohne Folgenzahl keine Summe', zeichen({ gruppe: ohneGroesse, alle: [meldung()] }), null)

const WIEDERGEBURT = [glied(101, 'Probewelt', '2020-04-05'), glied(102, 'Probewelt X', '2021-07-03')]
gleich('„X“ ohne Neun davor ist keine Zehn', zeichen({ staffelNr: 2, reihe: WIEDERGEBURT, liste: [{ id: 101, episodes: 12 }, { id: 102, episodes: 40 }], gruppe: [meldung({ staffel: 2 })] }), 'titel 102')
const ZEHN = ['', ' II', ' III', ' IV', ' V', ' VI', ' VII', ' VIII', ' IX', ' X', ': Ende'].map((n, i) => glied(101 + i, `Probewelt${n}`, `20${10 + i}-01-01`))
gleich('„X“ nach „IX“ ist die Zehn', zeichen({ staffelNr: 11, reihe: ZEHN, liste: ZEHN.map((m) => ({ id: m.id, episodes: 40 })), gruppe: [meldung({ staffel: 11 })] }), 'titel 111')

gleich('Grob passend: bis zur Hälfte mehr, bis zum Drittel weniger', [45, 46, 20, 19].map((n) => passtGrob(n, 30)), [true, false, true, false])
gleich('Folgenzahl der Seite: die höchste Angabe', groesseDerStaffel([meldung({ folgen: 1, folge_nr: 7 }), meldung({ folgen: 12 })]), 12)
gleich('Folgenzahl der Seite: zwei Seiten, zwei Zahlen', groesseDerStaffel([meldung(), meldung({ folgen: 12, notiz: 'Amazon-Seite B0ANDERE03: alle 12 Folgen geprüft' })]), null)

/* Die gelesene Seite steht schon irgendwo. */
const anSeite = { url: adresse(SEITE) }
gleich('Von Hand eingetragene Seite, auch mit einer Folge mehr', zeichen({ handwege: [{ anilistId: 105, platform: 'primevideo', url: `https://www.amazon.de/dp/${SEITE}` }], gruppe: [meldung({ folgen: 41 })] }), 'titel 105')
gleich('Von Hand eingetragene Seite eines anderen Anbieters', zeichen({ handwege: [{ anilistId: 105, platform: 'joyn', ...anSeite }] }), 'titel 103')
gleich('Von Hand eingetragen ist eine andere Seite', zeichen({ handwege: [{ anilistId: 105, platform: 'primevideo', url: adresse('B0ANDERE05') }, { platform: 'primevideo' }] }), 'titel 103')
gleich('Beleg an der Seite, Folgenzahl stimmt', zeichen({ belege: [beleg(106, anSeite)] }), 'schon 106')
gleich('Beleg an der Seite, Folgenzahl stimmt nicht', zeichen({ belege: [beleg(102, anSeite)] }), null)
gleich('Zwei Titel an der Seite, zusammen genau', zeichen({ ausWegen: [103, 104], gruppe: [meldung({ folgen: 80 })], belege: [beleg(103, anSeite), beleg(104, anSeite)] }), 'schon 103,104')
gleich('Zwei Titel an der Seite, einem fehlt das Ja', zeichen({ ausWegen: [103, 104], gruppe: [meldung({ folgen: 80 })], belege: [beleg(103, anSeite)] }), 'titel 103,104')
gleich('Zwei Titel an der Seite, eine zu viel', zeichen({ ausWegen: [103, 104], gruppe: [meldung({ folgen: 81 })] }), null)
gleich('Titel an der Seite ohne Folgenzahl', zeichen({ ausWegen: [999] }), null)
const halb = { folgen: 20, notiz: `Amazon-Seite ${SEITE}: nur 20 von 80 Folgen geladen — Rest ungeprüft` }
gleich('Halb geladen an zwei Titeln: offen', zeichen({ ausWegen: [103, 104], gruppe: [meldung(halb)] }), null)
gleich('Halb geladen an einem Titel: wie überall ein Ja', zeichen({ gruppe: [meldung({ ...halb, notiz: halb.notiz.replace('80', '40') })] }), 'titel 103')
gleich('Ohne Kennung zählt die Summe', zeichen({ kennung: '', belege: [beleg(106, anSeite)] }), 'titel 103')

/* Ein Cartoon mit eigenen Staffeln: Prime zählt SpongeBob anders, das Ja für die ganze Serie steht schon. */
const SCHWAMM = [20, 22, 18].map((folgen, i) => ({ nr: i + 1, folgen }))
const SERIE = [glied(-387, 'Schwammprobe', '1999-05-01'), glied(-388, 'Schwammprobe: Ableger', '2021-03-04')]
const schwamm = (x: Partial<ZeichenLage> = {}) => zeichen({ ids: [-387], reihe: SERIE, liste: [{ id: -387, episodes: 60, staffeln: SCHWAMM }, { id: -388, episodes: 40 }], gruppe: [meldung({ folgen: 26 })], ...x })
gleich('Cartoon: Staffel 3 ist unsere, das Ja steht', schwamm({ belege: [beleg(-387)] }), 'schon -387')
gleich('Cartoon: ohne Ja bleibt es offen', schwamm(), null)
gleich('Cartoon: das Ja eines anderen Anbieters', schwamm({ belege: [beleg(-387, { platform: 'netflix' })] }), null)
gleich('Cartoon: das Ja des Ablegers', schwamm({ belege: [beleg(-388)] }), null)
gleich('Cartoon: ein Ja von der ersten bis zur letzten Folge', schwamm({ belege: [beleg(-387, { dubRanges: [{ from: 1, to: 60, dub: true }] })] }), 'schon -387')
gleich('Cartoon: ein Ja ab Folge 2 an anderer Adresse', schwamm({ belege: [beleg(-387, { dubRanges: [{ from: 2, to: 60, dub: true }] })] }), null)
gleich('Cartoon: ein Ja ohne die letzte Folge an anderer Adresse', schwamm({ belege: [beleg(-387, { dubRanges: [{ from: 1, to: 59, dub: true }] })] }), null)
gleich('Cartoon: eine Staffel, die er nicht hat', schwamm({ staffelNr: 4, belege: [beleg(-387)] }), null)
gleich('Cartoon: „kein Deutsch“ gegen das Ja', schwamm({ gruppe: nein.map((m) => ({ ...m, folgen: 26 })), belege: [beleg(-387)] }), null)
gleich('Cartoon: zwei Titel am Auftrag', schwamm({ ids: [-387, -388], belege: [beleg(-387)] }), null)
gleich('Cartoon: nur für westliche Serien', zeichen({ ids: [101], liste: [{ id: 101, episodes: 60, staffeln: SCHWAMM }], gruppe: [meldung({ folgen: 26 })], belege: [beleg(101)] }), null)
/* Shaun das Schaf: Netflix führt Doppelfolgen, der Handbeleg nennt unsere Folgen 43–60 ohne Deutsch. */
const AUFTRAG = adresse('B0AUFTRAG1')
const bereich = (from: number, to: number, dub = false, url = AUFTRAG) => [beleg(-387, { url, dub: undefined, dubRanges: [{ from, to, dub }] })]
const schaf = (belege: DubCheck[], x: Partial<ZeichenLage> = {}) => schwamm({ gruppe: nein, belege, ...x })
gleich('Bereich deckt die Staffel', schaf(bereich(43, 60)), 'schon -387')
gleich('Bereich deckt sie bei jedem Anbieter', schaf(bereich(43, 60).map((b) => ({ ...b, platform: 'netflix' as const })), { plattform: 'netflix' }), 'schon -387')
gleich('Bereich beginnt eine Folge später', schaf(bereich(44, 60)), null)
gleich('Bereich endet eine Folge früher', schaf(bereich(43, 59)), null)
gleich('Bereich sagt das Gegenteil', schaf(bereich(43, 60, true)), null)
gleich('Bereich an anderer Adresse', schaf(bereich(43, 60, false, adresse('B0ANDERE07'))), null)
gleich('Bereich ohne Adresse', schaf(bereich(43, 60).map(({ url: _url, ...b }) => b)), null)
gleich('Eine frühere Staffel fehlt bei uns: der Beginn ist offen', schaf(bereich(23, 40), { liste: [{ id: -387, episodes: 60, staffeln: SCHWAMM.slice(1) }] }), null)
gleich('Ja und Nein in der Meldung', schaf(bereich(43, 60), { gruppe: [...nein, meldung()] }), null)
gleich('Specials zählen nicht zu den früheren Staffeln', schaf(bereich(43, 60), { liste: [{ id: -387, episodes: 60, staffeln: [{ nr: 0, folgen: 5 }, ...SCHWAMM] }] }), 'schon -387')

if (fehler.length) {
  console.error(`✖ check-staffel-zeichen: ${fehler.length}\n  ${fehler.join('\n  ')}`)
  process.exit(1)
}
console.log('✓ check-staffel-zeichen')
