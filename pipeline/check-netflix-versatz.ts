/**
 * Ein Titel von uns, mehrere Staffeln beim Anbieter (02.01.2027): Seine Folgennummer gilt nur mit belegtem Versatz. Die Zahlen sind die der
 * echten Fälle, die Kennungen Testkennungen. Den echten Abholer prüft `check-staffel-abschnitt-lauf.ts`.
 */
import { ordneMeldungZu, ordneNachStaffelliste, type AnbieterStaffel } from './lib/folgenbereiche.ts'
import { ordneOhneNummer } from './lib/pruefungen-staffel-unbekannt.ts'
import { staffelnAusMeldungen } from './lib/staffelsumme-gruppe.ts'

const fehler: string[] = []
const gleich = (was: string, ist: unknown, soll: unknown): void => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${was}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const CARTOON = -900001
const ANIME = 900001
/** Jede Staffel zählt neu ab 1, oder der Anbieter zählt durch (`durch`). */
const staffeln = (folgen: number[], durch = false): AnbieterStaffel[] => folgen.map((n, i) => ({ seq: i + 1, name: `St. ${i + 1}`, folgen: n, erste: durch ? folgen.slice(0, i).reduce((a, b) => a + b, 1) : 1 }))
/** Unsere Nummer der ersten Folge jeder Anbieter-Staffel; `null`: offen. */
const ersteFolgen = (liste: AnbieterStaffel[], folgen: number, id = CARTOON): (number | null)[] => liste.map((s) => ordneMeldungZu({ folge: s.erste, staffel: s.seq }, [{ id, titel: 'Probe', folgen }], liste)?.folgeInStaffel ?? null)

/* --- Cartoon: Passt die Summe, folgen die Staffeln aufeinander; sonst steht keine Nummer fest. --- */
gleich('Avatar: 20 + 20 + 21 sind unsere 61', ersteFolgen(staffeln([20, 20, 21]), 61), [1, 21, 41])
gleich('Drei Folgen Abstand gelten, vier nicht', [64, 65, 58, 57].map((n) => ersteFolgen(staffeln([20, 20, 21]), n)[1]), [21, null, 21, null])
gleich('Beat Bugs: 13 + 13 + 26 gegen 78, keine Staffel ohne Nachweis', ersteFolgen(staffeln([13, 13, 26]), 78), [null, null, null])
gleich('Lama Lama 15 + 10 gegen 48, Luna Petunia 5 + 6 gegen 21', [ersteFolgen(staffeln([15, 10]), 48), ersteFolgen(staffeln([5, 6]), 21)], [[null, null], [null, null]])
gleich('Der Grund nennt beide Zahlen', ordneNachStaffelliste(staffeln([13, 13, 26]), [{ id: CARTOON, titel: 'Beat Bugs', folgen: 78 }]).problem, 'Der Anbieter führt 3 Staffeln mit zusammen 52 Folgen, wir 78: Welche unserer Folgen gemeint sind, ist offen')
const eine = ordneNachStaffelliste(staffeln([13]), [{ id: CARTOON, titel: 'Probe', folgen: 52 }])
gleich('Eine einzige Staffel beginnt bei unserer Folge 1', [eine.paare.length, eine.problem, ersteFolgen(staffeln([13]), 52)], [1, undefined, [1]])

/* --- Der Titel ist selbst eine dieser Staffeln. --- */
gleich('Mission: Yozakura Family: 27 + 12, wir 12', ersteFolgen(staffeln([27, 12]), 12, ANIME), [null, 1])
gleich('Aggretsuko: fünf Staffeln mit 10, wir 10: welche, ist offen', ersteFolgen(staffeln([10, 10, 10, 10, 10]), 10, ANIME), [null, null, null, null, null])
gleich('Mit OVA: 30 + 13 gegen 12', ersteFolgen(staffeln([30, 13]), 12, ANIME), [null, 1])
gleich('Ungefähr gleich lang: drei Folgen mehr ja, vier nicht; ab fünf Folgen', [ersteFolgen(staffeln([30, 15]), 12, ANIME), ersteFolgen(staffeln([30, 16]), 12, ANIME), ersteFolgen(staffeln([30, 5]), 6, ANIME)], [[null, 1], [null, null], [null, 1]])
gleich('Die genaue Zahl geht der ungefähren vor', ersteFolgen(staffeln([13, 12]), 12, ANIME), [null, 1])
gleich('Unter fünf Folgen zählt nur die genaue Zahl', ersteFolgen(staffeln([30, 4]), 5, ANIME), [null, null])

/* --- Zwei Titel, zwei Staffeln: Eine kleine Abweichung ist die OVA, bei einer Reihe unter fünf Folgen ein anderer Titel. --- */
const zweiTitel = (anbieter: number[], unsere: number[]) => ordneNachStaffelliste(staffeln(anbieter), unsere.map((folgen, i) => ({ id: ANIME + i, titel: `Titel ${i + 1}`, folgen }))).problem ?? null
gleich('Gleich kurz, drei mehr, fünf gegen sechs', [zweiTitel([12, 3], [12, 3]), zweiTitel([12, 15], [12, 12]), zweiTitel([12, 6], [12, 5])], [null, null, null])
gleich('Vier gegen drei ist ein anderer Titel', zweiTitel([12, 4], [12, 3]), 'Staffel 2: Anbieter 4 Folgen, wir 3 (Titel 2)')

/* --- Länger als jede Staffel: Nur der Anfang steht fest. --- */
gleich('Naruto Shippuden: 53 + 59 + 54 von 500, nur Staffel 1', ersteFolgen(staffeln([53, 59, 54]), 500, ANIME), [1, null, null])
gleich('Staffel 1 ist länger als der Titel: offen', ersteFolgen(staffeln([27, 30]), 12, ANIME), [null, null])

/* --- Unsere Folgenzahl ist unbekannt (0 oder Platzhalter). --- */
const sprung = staffeln([61, 16, 15], true).map((s) => (s.seq === 3 ? { ...s, erste: 90 } : s))
gleich('One Piece zählt durch: 1, 62, 78', [ersteFolgen(staffeln([61, 16, 15], true), 0, ANIME), ersteFolgen(staffeln([61, 16, 15], true), Number.MAX_SAFE_INTEGER, ANIME)], [[1, 62, 78], [1, 62, 78]])
gleich('Jede Staffel neu gezählt: nur der Anfang, mit Grund', [ersteFolgen(staffeln([61, 16]), Number.MAX_SAFE_INTEGER, ANIME), ordneNachStaffelliste(staffeln([61, 16]), [{ id: ANIME, titel: 'Probe', folgen: 0 }]).problem], [[1, null], 'Der Anbieter führt 2 Staffeln mit zusammen 77 Folgen, unsere Folgenzahl ist unbekannt: Welche unserer Folgen gemeint sind, ist offen'])
gleich('Ein Sprung in der Zählung: nicht durchgezählt', ersteFolgen(sprung, Number.MAX_SAFE_INTEGER, ANIME), [1, null, null])

/* --- Netflix ohne Staffelliste: Die Meldungen sagen, welche Staffel. --- */
const meldung = (staffel: number | null, folge_nr: number | null, plattform = 'netflix') => ({ staffel, folge_nr, plattform, notiz: null })
const unser = (id: number) => [{ id, titel: 'Probe', folgen: 68 }]
const ausMeldungen = (gruppe: ReturnType<typeof meldung>[], titel = unser(CARTOON)) => staffelnAusMeldungen(gruppe, titel)?.map((s) => `${s.seq}:${s.folgen}@${s.erste}`).join(' ') ?? null
gleich('Bibi Blocksberg: Staffel 9 bis Folge 8, gleich in welcher Reihenfolge', ausMeldungen([meldung(9, 2), meldung(9, 8), meldung(9, 1)]), '9:8@1')
gleich('Nicht beim Anime, bei zwei Titeln, bei Prime, ohne Staffel oder Folge', [ausMeldungen([meldung(2, 1)], unser(ANIME)), ausMeldungen([meldung(2, 1)], [...unser(CARTOON), ...unser(-900002)]), ausMeldungen([meldung(2, 1, 'primevideo')]), ausMeldungen([meldung(2, 1), meldung(null, 2)]), ausMeldungen([meldung(2, 1), meldung(2, null)])], [null, null, null, null, null])

/* --- Die mitgemeldete Staffelliste gilt nur bei einem Cartoon: Beim Anime ist Staffel N ein eigener Titel. --- */
const LISTE = '[{"seq":2,"folgen":26,"erste":1},{"seq":3,"folgen":26,"erste":1}]'
const ohneNummer = async (id: number, staffelNr = 3) => {
  const p = { id: 1, plattform: 'netflix', url: 'https://www.netflix.com/title/900816', befund: 'dub', staffel: staffelNr, staffeln: LISTE, folge_nr: 1, notiz: null, seiten_kennung: null } as never
  return (await ordneOhneNummer({ p, gruppe: [p], ids: [id], staffelNr, reihe: [{ id, name: 'Probe', format: 'TV' }] as never, liste: [], archiv: async () => null, belege: [], nachUrl: new Map(), gtiLage: {} as never, anbieterStruktur: {} })).art
}
gleich('Cartoon mit Staffel 3 in der Liste, mit Staffel 7 nicht, Anime', [await ohneNummer(CARTOON), await ohneNummer(CARTOON, 7), await ohneNummer(ANIME)], ['netflix', 'offen', 'offen'])

if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
console.log('Netflix-Versatz: alle Fälle grün')
