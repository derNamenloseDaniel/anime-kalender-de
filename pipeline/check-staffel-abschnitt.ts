/**
 * Anbieter-Staffel und Abschnitt bei uns (`lib/staffel-abschnitt.ts`, `lib/pruefungen-abschnitt.ts`, 02.01.2027): die Regeln mit den Zahlen
 * und Folgentiteln echter Fälle, je Bedingung ein Fall, der offen bleiben muss. Den echten Abholer prüft `check-staffel-abschnitt-lauf.ts`.
 */
import type { UnsereFolge } from './lib/episodentitel-block.ts'
import { abschnitteDerTitel, ueberAbschnitt, type AbschnittTitel } from './lib/pruefungen-abschnitt.ts'
import { eineStaffelAndersLang, warumOffen, type OffenLage } from './lib/pruefungen-offen.ts'
import { findeAbschnitt, teileDerFolge, type Abschnitt, type StaffelFrage } from './lib/staffel-abschnitt.ts'
import { sagtSchon } from './lib/staffel-zeichen.ts'
import { probelisten } from './lib/titel-bloecke.ts'

const fehler: string[] = []
const gleich = (was: string, ist: unknown, soll: unknown): void => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${was}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

/* --- Teile einer Folge --- */
gleich('„A / B“ sind zwei', teileDerFolge('Diesels Streiche / Meister Herb und das Hündchen'), ['Diesels Streiche', 'Meister Herb und das Hündchen'])
gleich('„A/B“ und „A/ B“ auch', [teileDerFolge('Die Ritter/Der Koloss'), teileDerFolge('Setter ist krank/ Diesel')], [['Die Ritter', 'Der Koloss'], ['Setter ist krank', 'Diesel']])
gleich('Vier Teile', teileDerFolge('Ein Leck / Anton / Henrietta / Imbiss').length, 4)
gleich('Mehrere Schrägstriche ohne Leerzeichen sind ein Name', teileDerFolge('Cat Pack/Rescue: Tiger Cat Pack/Rescue: Löwe').length, 1)
gleich('Mit Leerzeichen getrennt zählt nur das', teileDerFolge('AC/DC spielt / Der Auftritt').length, 2)

/* --- Die Regel. Staffeln hintereinander: [Folgen je Staffel]; Antwort „Titel S<Nr> von–bis“. --- */
const schnitt = (id: number, ...folgen: number[]): Abschnitt[] => folgen.map((_, i) => ({ id, nr: i + 1, von: folgen.slice(0, i).reduce((a, b) => a + b, 1), bis: folgen.slice(0, i + 1).reduce((a, b) => a + b, 0) }))
const titelListe = (...titel: (string | null)[]): UnsereFolge[] => titel.map((de, i) => ({ nr: i + 1, de, en: `Episode title ${i + 1}` }))
type Meldung = StaffelFrage['meldungen'][number]
const folgen = (n: number, titel: (i: number) => string | null = () => null, befund = 'dub', erste = 1): Meldung[] => Array.from({ length: n }, (_, i) => ({ befund, folge_nr: i + erste, titel: titel(i) }))
const frage = (nr: number, n: number, dazu: Partial<StaffelFrage> = {}): StaffelFrage => ({ nr, folgen: n, erste: 1, nameBekannt: true, davor: [], meldungen: folgen(n), ...dazu })
const antwort = (f: StaffelFrage, abschnitte: Abschnitt[], listen: Record<number, UnsereFolge[]> = {}): string => {
  const u = findeAbschnitt(f, abschnitte, (id) => listen[id] ?? null)
  return u.art === 'offen' ? u.grund : `${u.abschnitt.id} S${u.abschnitt.nr} ${u.bereiche.map((b) => `${b.von}–${b.bis}${b.dub ? '' : ' nein'}`).join(', ')}`
}
const doppelt = (einzelne: number[]) => (i: number) => (einzelne.includes(i) ? `Lange Folge ${i}x` : `Erster Teil ${i}x/Zweiter Teil ${i}x`)

/* SpongeBob: 26 Netflix-Folgen je Staffel, keine Titelliste bei uns. */
const SPONGE = schnitt(-387, 41, 36, 40, 40, 36, 47, 52, 52, 47, 20, 51, 35)
gleich('SpongeBob 8: 21 doppelte und 5 lange sind unsere 52', antwort(frage(8, 26, { meldungen: folgen(26, doppelt([3, 6, 10, 15, 25])) }), SPONGE), '-387 S8 293–344')
gleich('SpongeBob 9: 23 doppelte und 3 lange, wir führen 47', antwort(frage(9, 26, { meldungen: folgen(26, doppelt([6, 9, 22])) }), SPONGE), '-387 S9 345–391')
gleich('SpongeBob 11: 24 doppelte und 2 lange, wir führen 51', antwort(frage(11, 26, { meldungen: folgen(26, doppelt([4, 21])) }), SPONGE), '-387 S11 412–462')
gleich('SpongeBob 10: 26 Doppelfolgen sind nicht unsere 20', antwort(frage(10, 26, { meldungen: folgen(26, doppelt([])) }), SPONGE), 'unsere Staffel 10 hat 20')
gleich('Ohne Titel zählt keine Doppelfolge', antwort(frage(8, 26), SPONGE), 'unsere Staffel 8 hat 52')
gleich('Eine Doppelfolge unter vielen einzelnen macht die übrigen nicht lang', antwort(frage(8, 26, { meldungen: folgen(26, (i) => (i < 2 ? `Hier ${i}x/Dort ${i}x` : `Folge mit Namen ${i}x`)) }), SPONGE), 'unsere Staffel 8 hat 52')
const halb = (n: number) => folgen(8, (i) => (i < n ? `Hier ${i}x/Dort ${i}x` : `Lange Folge ${i}x`))
gleich('Erst die Mehrheit der Folgen macht eine Staffel zu Doppelfolgen', [antwort(frage(1, 8, { meldungen: halb(5) }), schnitt(-1, 16)), antwort(frage(1, 8, { meldungen: halb(4) }), schnitt(-1, 16))], ['-1 S1 1–16', 'unsere Staffel 1 hat 16'])
gleich('Spielraum: drei Folgen ja, vier nein', [antwort(frage(1, 10, { meldungen: folgen(10, doppelt([])) }), schnitt(-1, 23)), antwort(frage(1, 10, { meldungen: folgen(10, doppelt([])) }), schnitt(-1, 24)), antwort(frage(1, 10, { meldungen: folgen(10, doppelt([])) }), schnitt(-1, 17)), antwort(frage(1, 10, { meldungen: folgen(10, doppelt([])) }), schnitt(-1, 16))], ['-1 S1 1–23', 'unsere Staffel 1 hat 24', '-1 S1 1–17', 'unsere Staffel 1 hat 16'])

gleich('Folgen ohne Titel zählen als mindestens eine: 6 doppelte und 4 offene sind nicht 11', [antwort(frage(1, 10, { meldungen: folgen(10, (i) => (i < 6 ? `Hier ${i}x/Dort ${i}x` : null)) }), schnitt(-1, 11)), antwort(frage(1, 10, { meldungen: folgen(10, (i) => (i < 6 ? `Hier ${i}x/Dort ${i}x` : null)) }), schnitt(-1, 13))], ['unsere Staffel 1 hat 11', '-1 S1 1–13'])
gleich('Drei Teile je Folge (Lucas, die Spinne: 26 Folgen, 77 Teile)', antwort(frage(1, 8, { meldungen: folgen(8, (i) => `Eins ${i}x / Zwei ${i}x / Drei ${i}x`) }), schnitt(-1, 24)), '-1 S1 1–24')
gleich('Eine einzige Doppelfolge ist Anfang und Ende zugleich', antwort(frage(1, 1, { meldungen: folgen(1, doppelt([])) }), schnitt(-1, 2)), '-1 S1 1–2')
gleich('TMDB zählt die Staffel wie Netflix (Luna Petunia 3: 6 Doppelfolgen, wir führen 6)', antwort(frage(1, 12, { meldungen: folgen(12, doppelt([])) }), schnitt(-1, 12)), '-1 S1 1–12')

/* Feuerwehrmann Sam: gleich viele Folgen. Rainbow High: 5 gegen 15 und 18. */
const SAM = schnitt(-5200, 8, 8, 9, 8, 26, 51, 41, 26, 25, 25, 15, 13, 26, 26, 26, 26)
gleich('Feuerwehrmann Sam 14 und 15', [antwort(frage(14, 26), SAM), antwort(frage(15, 26), SAM)], ['-5200 S14 282–307', '-5200 S15 308–333'])
gleich('Einzeln gezählt gilt nur die genaue Zahl', [antwort(frage(13, 25), SAM), antwort(frage(13, 27), SAM)], ['unsere Staffel 13 hat 26', 'unsere Staffel 13 hat 26'])
gleich('Rainbow High: unsere Staffeln sind länger', [2, 3, 8].map((nr) => antwort(frage(nr, 5), schnitt(-124331, 18, 15, 18, 14, 14, 16, 5))), ['unsere Staffel 2 hat 15', 'unsere Staffel 3 hat 18', 'diese Staffel führen wir nicht'])

/* Emily Erdbeer: zwei Serien an einer Adresse, beide haben eine Staffel 2 mit 40 Folgen. */
const EMILY = [...schnitt(-197322, 20, 40, 40), ...schnitt(-16033, 4, 40, 15)]
const STADT = titelListe(...Array.from({ length: 20 }, () => null), 'Ein perfekter Beeren-Tag', 'Es gibt kein Freundschaftsrezept', 'Die Schwindel Allee', 'Der Wettstreit', 'Grusel-Karaoke', 'Frühjahrsputz')
const beeren = ['Ein perfekter Beeren-Tag  / Es gibt kein Freundschaftsrezept', 'Die Schwindel Allee  / Der Wettstreit', 'Grusel-Karaoke / Frühjahrsputz']
const staffel2 = frage(2, 20, { meldungen: folgen(20, (i) => beeren[i] ?? `Hier ${i}x / Dort ${i}x`) })
gleich('Emily Erdbeer 2: die Folgentitel nennen die Serie', antwort(staffel2, EMILY, { [-197322]: STADT }), '-197322 S2 21–60')
gleich('Ohne Folgentitel passen beide Serien', antwort(staffel2, EMILY), 'mehrere Titel haben eine Staffel dieser Nummer und Länge')
gleich('Emily Erdbeer 1: nur eine Serie hat eine erste Staffel mit 20', antwort(frage(1, 20), EMILY), '-197322 S1 1–20')
gleich('Titel in Folgen, deren Zahl nicht passt', antwort(frage(2, 9, { meldungen: folgen(9, (i) => beeren[i] ?? null) }), EMILY, { [-197322]: STADT }), 'die Folgentitel liegen in den Folgen 21–60, das sind 40')

/* Titipo: zwei Anime ohne gemeinsame Reihe, also ohne Staffelnummer. */
const TITIPO: Abschnitt[] = [{ id: 188066, von: 1, bis: 26 }, { id: 188067, von: 1, bis: 26 }]
const ZWEI = { 188066: titelListe('Völlig verirrt', 'Nächster Halt, Großtöffingen!'), 188067: titelListe('Chi Chi, der Frechdachs', 'Willkommen, Jenny!', 'Eric ist der Beste', 'Jobtausch') }
const loks = ['Chi Chi, der Frechdachs / Willkommen, Jenny!', 'Eric ist der Beste / Jobtausch']
gleich('Titipo: die Titel nennen den Titel', antwort(frage(2, 13, { meldungen: folgen(13, (i) => loks[i] ?? `Hier ${i}x / Dort ${i}x`) }), TITIPO, ZWEI), '188067 Sundefined 1–26')
gleich('Titipo ohne Treffer: keine Nummer, kein Titel', antwort(frage(2, 13, { meldungen: folgen(13, doppelt([])) }), TITIPO, ZWEI), 'diese Staffel führen wir nicht')
gleich('Ein Folgentitel, den zwei Titel führen, zählt nicht', antwort(frage(1, 13, { meldungen: folgen(13, (i) => ['Der Anfang hier', 'Das Ende hier'][i] ?? `Hier ${i}x / Dort ${i}x`) }), TITIPO, { 188066: titelListe('Der Anfang hier', 'Das Ende hier'), 188067: titelListe('Der Anfang hier', 'Das Ende hier') }), 'diese Staffel führen wir nicht')

/* Treffer: mindestens zwei, vier von fünf; einer woanders sperrt den Weg über die Nummer. */
const ZEHN = titelListe(...Array.from({ length: 20 }, (_, i) => `Abenteuer Nummer${'abcdefghijklmnopqrst'[i]}`))
const ZWEIMAL = schnitt(-7, 10, 10)
const aus = (...nr: number[]) => folgen(10, (i) => (nr[i] ? ZEHN[nr[i]! - 1]!.de : null))
gleich('Vier von fünf Treffern reichen', antwort(frage(1, 10, { meldungen: aus(11, 12, 13, 14, 1) }), ZWEIMAL, { [-7]: ZEHN }), '-7 S2 11–20')
gleich('Drei von vier nicht, und die Nummer trägt dann auch nicht', antwort(frage(1, 10, { meldungen: aus(11, 12, 13, 1) }), ZWEIMAL, { [-7]: ZEHN }), 'Folgentitel gehören zu anderen Staffeln')
gleich('Ein einzelner Treffer woanders: offen', antwort(frage(1, 10, { meldungen: aus(15) }), ZWEIMAL, { [-7]: ZEHN }), 'Folgentitel gehören zu anderen Staffeln')
gleich('Ein einzelner Treffer in der Staffel gleicher Nummer: gut', antwort(frage(2, 10, { meldungen: aus(15) }), ZWEIMAL, { [-7]: ZEHN }), '-7 S2 11–20')
gleich('Mit Titeln darf die Zahl um drei abweichen (Solar Opposites 3: 12 zu 11)', [antwort(frage(2, 13, { meldungen: [...aus(11, 12, 13), ...folgen(3, () => null, 'dub', 11)] }), ZWEIMAL, { [-7]: ZEHN }), antwort(frage(2, 14, { meldungen: [...aus(11, 12, 13), ...folgen(4, () => null, 'dub', 11)] }), ZWEIMAL, { [-7]: ZEHN })], ['-7 S2 11–20', 'die Folgentitel liegen in den Folgen 11–20, das sind 10'])
const fremd = folgen(10, (i) => `Die Armflosser-List ${i}x`)
gleich('Fremde Folgen unter der Adresse (Mission Scooby-Doo): kein Titel kommt vor', antwort(frage(1, 10, { meldungen: fremd }), ZWEIMAL, { [-7]: ZEHN }), 'kein Folgentitel kommt bei uns vor')
const englisch = ZEHN.map((f, i) => (i < 5 ? f : { ...f, de: f.en }))
gleich('Führen wir die Hälfte nur englisch, sagt das nichts', antwort(frage(1, 10, { meldungen: fremd }), ZWEIMAL, { [-7]: englisch }), '-7 S1 1–10')
const nurDeutsch = (von: number, bis: number) => ZEHN.map((f) => (f.nr >= von && f.nr <= bis ? f : { ...f, de: f.en }))
gleich('Sechs von zehn deutsch genügen, am Anfang wie am Ende der Staffel', [nurDeutsch(1, 6), nurDeutsch(5, 10), nurDeutsch(6, 10)].map((liste) => antwort(frage(1, 10, { meldungen: fremd }), ZWEIMAL, { [-7]: liste })), ['kein Folgentitel kommt bei uns vor', 'kein Folgentitel kommt bei uns vor', '-7 S1 1–10'])
gleich('Nur die Folgen der eigenen Staffel zählen dafür', antwort(frage(1, 10, { meldungen: fremd }), ZWEIMAL, { [-7]: ZEHN.map((f, i) => (i < 10 ? { ...f, de: f.en } : f)) }), '-7 S1 1–10')
gleich('Ein Titel mit Schrägstrich, den wir so führen, ist ein Treffer (Emily Erdbeer 1)', antwort(frage(5, 10, { meldungen: folgen(10, (i) => ['Der Ofen / Die Legende', 'Gemeine Beeren / Gruselball'][i] ?? null) }), ZWEIMAL, { [-7]: titelListe('Der Ofen / Die Legende', 'Gemeine Beeren / Gruselball') }), '-7 S1 1–10')
gleich('Platzhalter sind keine Folgentitel', [antwort(frage(1, 10, { meldungen: folgen(10, (i) => `Folge ${i + 1}`) }), ZWEIMAL, { [-7]: ZEHN }), antwort(frage(1, 10, { meldungen: fremd }), ZWEIMAL, { [-7]: titelListe(...Array.from({ length: 20 }, (_, i) => `Folge ${i + 1}`)) })], ['-7 S1 1–10', '-7 S1 1–10'])
gleich('Anderer Serienname (Kleinreimstadt zum Mitsingen): offen, mit Treffern egal', [antwort(frage(1, 10, { nameBekannt: false }), ZWEIMAL), antwort(frage(2, 10, { nameBekannt: false, meldungen: aus(15) }), ZWEIMAL, { [-7]: ZEHN })], ['der Serienname der Seite ist ein anderer', '-7 S2 11–20'])

/* Dee und ihre Freunde in Oz: Netflix nennt den Film Staffel 1; „Die Zauberin von Oz“ (Folge 16 seiner Staffel 2) ist unsere Folge 16. */
const vorher = (davor: [number, number][], abschnitte: Abschnitt[], nr = 2, n = 16) => antwort(frage(nr, n, { davor: davor.map(([s, folgenZahl]) => ({ nr: s, folgen: folgenZahl })) }), abschnitte)
gleich('Staffel 1 des Anbieters ist nicht unsere: die Nummern sind verschoben', vorher([[1, 1]], schnitt(-9, 16, 16)), 'seine Staffel 1 (1 Folgen) passt nicht zu unserer, die Nummern sind verschoben')
gleich('Gleich lang, bis drei Folgen mehr, in bis zu vier Teilen gezählt', [16, 19, 9, 4].map((n) => vorher([[1, n]], schnitt(-9, 16, 16))), Array(4).fill('-9 S2 17–32'))
gleich('Mehr als vier Teile je Folge oder vier Folgen zu viel: verschoben', [3, 20].map((n) => vorher([[1, n]], schnitt(-9, 16, 16)).startsWith(`seine Staffel 1 (${n} Folgen)`)), [true, true])
gleich('Unter fünf Folgen ohne Spielraum', [vorher([[1, 5]], schnitt(-9, 4, 16)).startsWith('seine Staffel 1'), vorher([[1, 4]], schnitt(-9, 4, 16)), vorher([[1, 8]], schnitt(-9, 5, 16))], [true, '-9 S2 5–20', '-9 S2 6–21'])
gleich('Jede frühere Staffel zählt, auch die zweite', vorher([[1, 10], [2, 2]], schnitt(-9, 10, 10, 16), 3), 'seine Staffel 2 (2 Folgen) passt nicht zu unserer, die Nummern sind verschoben')
gleich('Eine frühere Staffel, die wir an der Adresse nicht führen, sagt nichts', vorher([[1, 1]], [{ id: 2, nr: 2, von: 1, bis: 16 }]), '2 S2 1–16')
gleich('Zwei Serien mit Staffel 1: eine passende genügt', vorher([[1, 20]], EMILY, 2, 40).startsWith('seine'), false)
gleich('Ohne Staffelliste zählen nur die Folgentitel', [{}, { meldungen: aus(11, 12) }, { meldungen: aus(11) }].map((dazu) => antwort(frage(2, 10, { ohneListe: true, ...dazu }), ZWEIMAL, { [-7]: ZEHN })), ['der Anbieter nennt seine Staffeln nicht, und die Folgentitel reichen nicht', '-7 S2 11–20', 'der Anbieter nennt seine Staffeln nicht, und die Folgentitel reichen nicht'])
gleich('Ein Folgentitel in der Staffel geht vor', antwort(frage(2, 10, { davor: [{ nr: 1, folgen: 1 }], meldungen: aus(15) }), ZWEIMAL, { [-7]: ZEHN }), '-7 S2 11–20')

/* Zählt der Anbieter anders (10 Doppelfolgen gegen 20), gilt der Befund nur, wenn die ganze Staffel dasselbe sagt. */
const mit = (...ersatz: Partial<Meldung>[]) => folgen(10).map((m, i) => ({ ...m, ...ersatz[i] }))
const inTeilen = (meldungen: Meldung[]) => antwort(frage(1, 10, { meldungen: meldungen.map((m) => ({ ...m, titel: doppelt([])(m.folge_nr!) })) }), schnitt(-7, 20, 20))
gleich('Kein Deutsch, in Teilen gezählt', inTeilen(folgen(10, () => null, 'kein_dub')), '-7 S1 1–20 nein')
gleich('Ja und Nein, in Teilen gezählt', inTeilen(mit({ befund: 'kein_dub' })), 'Ja und Nein in einer Staffel, die wir anders zählen')
gleich('Randfolgen: beide nötig, die Mitte nicht', [folgen(10).slice(1), folgen(10).slice(0, 9), [folgen(10)[0]!, folgen(10)[9]!]].map(inTeilen), ['erste oder letzte Folge fehlt', 'erste oder letzte Folge fehlt', '-7 S1 1–20'])

/* Gleich viele einzelne Folgen: Jede steht für sich, auch einzeln gemeldet. */
gleich('Kein Deutsch', antwort(frage(1, 10, { meldungen: folgen(10, () => null, 'kein_dub') }), ZWEIMAL), '-7 S1 1–10 nein')
gleich('Ja und Nein', antwort(frage(2, 10, { meldungen: mit({}, {}, { befund: 'kein_dub' }, { befund: 'kein_dub' }) }), ZWEIMAL), '-7 S2 11–12, 13–14 nein, 15–20')
gleich('Ja und Nein, die Titel stehen an ihrer Stelle', antwort(frage(1, 10, { meldungen: aus(1, 2, 3, 4).map((m, i) => ({ ...m, befund: i ? 'dub' : 'kein_dub' })) }), ZWEIMAL, { [-7]: ZEHN }), '-7 S1 1–1 nein, 2–10')
const vertauscht = (befund: string) => antwort(frage(1, 10, { meldungen: aus(2, 1, 3, 4).map((m, i) => ({ ...m, befund: i ? 'dub' : befund })) }), ZWEIMAL, { [-7]: ZEHN })
gleich('Anders sortiert: bei Ja und Nein offen, sonst egal', [vertauscht('kein_dub'), vertauscht('dub')], ['Ja und Nein, und die Folgentitel stehen bei uns in anderer Reihenfolge', '-7 S1 1–10'])
gleich('„nicht verfügbar“', antwort(frage(1, 10, { meldungen: mit({ befund: 'weg' }) }), ZWEIMAL), '„nicht verfügbar“ ist gemeldet')
gleich('Nur einzelne Folgen gemeldet', [folgen(10).slice(1), folgen(10).slice(0, 9), [folgen(10)[4]!]].map((meldungen) => antwort(frage(2, 10, { meldungen }), ZWEIMAL)), ['-7 S2 12–20', '-7 S2 11–19', '-7 S2 15–15'])
gleich('Netflix zählt durch: Staffel 2 beginnt bei 11', [antwort(frage(2, 10, { erste: 11, meldungen: folgen(10, () => null, 'dub', 11) }), ZWEIMAL), antwort(frage(2, 10, { erste: 11 }), ZWEIMAL)], ['-7 S2 11–20', 'keine Folge liegt in dieser Staffel'])
gleich('Nummern vor und hinter der Staffel gehören nicht dazu', antwort(frage(2, 10, { erste: 11, meldungen: folgen(12, () => null, 'dub', 10) }), ZWEIMAL), '-7 S2 11–20')

gleich('Zwei Titel an der Adresse: Die Staffel davor muss nur zu einem passen', antwort(frage(2, 10, { davor: [{ nr: 1, folgen: 10 }] }), [...schnitt(-8, 1, 5), ...ZWEIMAL]), '-7 S2 11–20')

/* KonoSuba: Netflix zählt die OVA zur Staffel (11, 11, 13), AniList nicht (10, 10, 11). */
const ganz = (id: number, nr: number, n: number): Abschnitt => ({ id, nr, von: 1, bis: n, ganzerTitel: true })
gleich('Ganzer Anime mit OVA: bis drei Folgen mehr', [11, 13, 14, 9].map((n) => antwort(frage(2, n), [ganz(21699, 2, 10)])), ['21699 S2 1–10', '21699 S2 1–10', 'unsere Staffel 2 hat 10', 'unsere Staffel 2 hat 10'])
gleich('Nicht bei einer Reihe aus drei Teilen, nicht bei der Staffel eines Cartoons', [antwort(frage(1, 6), [ganz(1, 1, 5)]), antwort(frage(1, 5), [ganz(1, 1, 4)]), antwort(frage(2, 11), ZWEIMAL)], ['1 S1 1–5', 'unsere Staffel 1 hat 4', 'unsere Staffel 2 hat 10'])
gleich('Mit OVA zählt der Anbieter anders: Ja und Nein bleibt offen', antwort(frage(2, 11, { meldungen: folgen(11).map((m, i) => ({ ...m, befund: i ? 'dub' : 'kein_dub' })) }), [ganz(21699, 2, 10)]), 'Ja und Nein in einer Staffel, die wir anders zählen')

/* --- Unsere Abschnitte --- */
const serie = (id: number, titleDe: string, episodes: number | undefined, dazu: Partial<AbschnittTitel> = {}): AbschnittTitel => ({ id, titleDe, episodes, format: 'TV', ...dazu })
const st = (...n: number[]) => n.map((folgen, i) => ({ nr: i + 1, folgen }))
const reihe = [{ id: 1, name: 'Probe', format: 'TV', jpStart: '2001-01-01' }, { id: 2, name: 'Probe 2', format: 'TV', jpStart: '2003-01-01' }, { id: 3, name: 'Probe: Der Film', format: 'MOVIE', jpStart: '2002-01-01' }]
const reihen = new Map(reihe.map((r) => [r.id, reihe]))
const LISTE = [serie(1, 'Probe', 12), serie(2, 'Probe 2', 13), serie(3, 'Probe: Der Film', 1, { format: 'MOVIE' }), serie(4, 'Allein', 24), serie(5, 'Ohne Zahl', undefined), serie(-8, 'Paw', 94, { staffeln: st(60, 34), staffelnQuelle: 'justwatch' }), serie(-9, 'Jack', 21, { staffeln: st(1, 10, 10), staffelnQuelle: 'handbeleg' }), serie(-10, 'Schief', 30, { staffeln: st(10, 20) })]
const TMDB: Record<number, { nr: number; folgen: number }[]> = { [-8]: st(47, 47), [-9]: st(10, 10, 1), [-10]: st(50, 50) }
const kurz = (ids: number[]) => abschnitteDerTitel(ids, LISTE, reihen, (id) => TMDB[id]).map((a) => `${a.id}/${a.nr ?? '?'} ${a.von}–${a.bis}`)
gleich('Anime: Nummer aus der Reihe, ohne Film', kurz([2, 1, 3, 1]), ['2/2 1–13', '1/1 1–12'])
gleich('Allein an der Adresse ist Staffel 1, zu zweit ohne Nummer', [kurz([4]), kurz([4, 1])], [['4/1 1–24'], ['4/? 1–24', '1/1 1–12']])
const mitFilm = new Map([[4, [{ id: 4, name: 'Allein', format: 'TV', jpStart: '2001-01-01' }, { id: 3, name: 'Der Film', format: 'MOVIE', jpStart: '2002-01-01' }]]])
gleich('Ein Film in der Reihe ändert daran nichts', abschnitteDerTitel([4], LISTE, mitFilm, () => undefined).map((a) => a.nr), [1])
gleich('Eine Folgestaffel allein an der Adresse bleibt Staffel 2', kurz([2]), ['2/2 1–13'])
gleich('Ohne Folgenzahl oder unbekannt: nichts', kurz([5, 99]), [])
gleich('Cartoon: TMDB zählt wie die Folgentitel, JustWatch nur ersatzweise, von Hand gezählt geht vor', [kurz([-8]), kurz([-10]), kurz([-9])], [['-8/1 1–47', '-8/2 48–94'], ['-10/1 1–10', '-10/2 11–30'], ['-9/1 1–1', '-9/2 2–11', '-9/3 12–21']])

/* --- Die Naht: Belege, Anbieter, Gründe --- */
type Lage = Parameters<typeof ueberAbschnitt>[0]
const URL7 = 'https://www.netflix.com/title/900700'
const zeile = (n: number, staffel: number | null, dazu: object = {}) => ({ id: n, plattform: 'netflix', url: URL7, befund: 'dub', folge_nr: n, staffel, titel: null, serientitel: null, notiz: null, folge: null, ...dazu })
const gruppe = (n: number, staffel: number | null, dazu: object = {}) => Array.from({ length: n }, (_, i) => zeile(i + 1, staffel, dazu))
const SERIE = serie(-7, 'Testserie', 20, { staffeln: st(10, 10), staffelnQuelle: 'handbeleg', titleEn: 'Test Show' })
const zwei = [{ seq: 1, folgen: 10, erste: 1 }, { seq: 2, folgen: 10, erste: 1 }]
const naht = (dazu: Partial<Record<keyof Lage, unknown>> = {}) => {
  const g = (dazu.gruppe ?? gruppe(10, 2)) as Lage['gruppe']
  return ueberAbschnitt({ p: g.at(-1)!, gruppe: g, ids: [-7], liste: [SERIE], reiheVon: new Map(), anbieterStaffeln: zwei, belege: [], ...dazu } as Lage)
}
const text = (e: ReturnType<typeof naht>) => (e?.art === 'titel' ? `${e.id} ${e.cartoon.bereiche.map((b) => `${b.von}–${b.bis} ${b.dub} ${b.belegt.length}`).join(', ')}` : e?.art === 'offen' ? e.zuTun : (e?.art ?? null))
gleich('Staffel 2 liegt auf 11–20, alle geprüft', text(naht()), '-7 11–20 true 10')
gleich('Nur die Ränder gemeldet: der Bereich gilt, geprüft sind zwei', text(naht({ gruppe: [zeile(1, 2), zeile(10, 2)] })), '-7 11–20 true 2')
const halbe = [{ seq: 2, folgen: 5, erste: 1 }]
const inHalben = (...nr: number[]) => nr.map((n) => zeile(n, 2, { notiz: `Folge ${n}: Erster Teil ${n}x / Zweiter Teil ${n}x` }))
gleich('In Teilen gezählt: alle gemeldet heißt alle geprüft, nur die Ränder heißt keine', [naht({ anbieterStaffeln: halbe, gruppe: inHalben(1, 2, 3, 4, 5) }), naht({ anbieterStaffeln: halbe, gruppe: inHalben(1, 5) })].map(text), ['-7 11–20 true 10', '-7 11–20 true 0'])
const doppelstaffel = naht({ gruppe: [...gruppe(10, 2), ...gruppe(10, 1)] })
gleich('Der Vermerk nennt jede Umrechnung', doppelstaffel?.art === 'titel' && doppelstaffel.umrechnung, { ok: true, versatz: 0, vermerk: 'Umrechnung: Staffel 1 des Anbieters (10 Folgen) sind unsere Folgen 1–10, bestimmt durch Staffelnummer und Folgenzahl; Staffel 2 des Anbieters (10 Folgen) sind unsere Folgen 11–20, bestimmt durch Staffelnummer und Folgenzahl' })
gleich('Zwei Staffeln in einer Gruppe', text(naht({ gruppe: [...gruppe(10, 2), ...gruppe(10, 1)] })), '-7 1–10 true 10, 11–20 true 10')
gleich('Anime: die Nummer kommt aus der Reihe', text(naht({ ids: [2], liste: LISTE, reiheVon: reihen, anbieterStaffeln: [{ seq: 2, folgen: 13, erste: 1 }], gruppe: gruppe(13, 2) })), '2 1–13 true 13')
gleich('Anime mit OVA beim Anbieter: 14 gegen 13', text(naht({ ids: [2], liste: LISTE, reiheVon: reihen, anbieterStaffeln: [{ seq: 2, folgen: 14, erste: 1 }], gruppe: gruppe(14, 2) })), '2 1–13 true 13')
gleich('Ohne Staffel oder Folge, ohne Liste, bei Prime: bisheriger Grund', [naht({ gruppe: gruppe(10, null) }), naht({ gruppe: [zeile(1, 2, { folge_nr: null })] }), naht({ anbieterStaffeln: [] }), naht({ gruppe: gruppe(10, 2, { plattform: 'primevideo' }) })].map(text), [null, null, null, null])
gleich('Staffel fehlt in der Liste des Anbieters', text(naht({ gruppe: gruppe(10, 14) })), 'Staffel 14 von „Testserie“: steht nicht in der Staffelliste des Anbieters')
gleich('Die Naht reicht weiter, dass die Liste nur aus den Meldungen stammt', text(naht({ ohneListe: true })), 'Staffel 2 (10 Folgen) von „Testserie“: der Anbieter nennt seine Staffeln nicht, und die Folgentitel reichen nicht')
gleich('Die Staffeln davor kommen aus der Liste des Anbieters, bei Disney+ mit der Größe der Seite', [[{ seq: 1, folgen: 1, erste: 1 }, zwei[1]], [{ seq: 1, folgen: 1, gesamt: 10 }, zwei[1]], [zwei[1], { seq: 3, folgen: 1, erste: 1 }]].map((anbieterStaffeln) => text(naht({ anbieterStaffeln }))), ['Staffel 2 (10 Folgen) von „Testserie“: seine Staffel 1 (1 Folgen) passt nicht zu unserer, die Nummern sind verschoben', '-7 11–20 true 10', '-7 11–20 true 10'])
gleich('Eine laufende Staffel dahinter verschiebt nichts', text(naht({ liste: [serie(-7, 'Testserie', 30, { staffeln: st(10, 10, 10), staffelnQuelle: 'handbeleg' })], anbieterStaffeln: [...zwei, { seq: 3, folgen: 1, erste: 1 }] })), '-7 11–20 true 10')
gleich('Der Grund nennt Staffel, Folgen und Serie', [naht({ anbieterStaffeln: [{ seq: 2, folgen: 9, erste: 1 }], gruppe: gruppe(9, 2) })].map((e) => [text(e), e?.art === 'offen' ? e.grund : null])[0], ['Staffel 2 (9 Folgen) von „Testserie“: unsere Staffel 2 hat 10', 'Staffel 2 (9 Folgen): unsere Staffel 2 hat 10'])
gleich('Disney+ nennt die Größe der Seite extra', text(naht({ anbieterStaffeln: [{ seq: 2, folgen: 4, gesamt: 10 }], gruppe: gruppe(10, 2, { plattform: 'disneyplus' }) })), '-7 11–20 true 10')
gleich('Serienname: deutsch, englisch, fremd', ['Testserie', 'TEST SHOW', 'Testserie zum Mitsingen'].map((serientitel) => text(naht({ gruppe: gruppe(10, 2, { serientitel }) }))), ['-7 11–20 true 10', '-7 11–20 true 10', 'Staffel 2 (10 Folgen) von „Testserie“: der Serienname der Seite ist ein anderer'])
gleich('Fehlt der Serienname, zählt der Titel der Seite', text(naht({ gruppe: gruppe(10, 2, { titel: 'Ganz anders' }) })), 'Staffel 2 (10 Folgen) von „Testserie“: der Serienname der Seite ist ein anderer')
const beleg = (dazu: object) => [{ anilistId: -7, platform: 'netflix', url: URL7, dub: true, checkedAt: '2026-12-01', ...dazu }]
const ja = (from: number, to: number) => ({ dubRanges: [{ from, to, dub: true }] })
gleich('Der Beleg sagt es schon: ganz, im Bereich', [beleg({}), beleg(ja(5, 20))].map((belege) => text(naht({ belege }))), ['schon', 'schon'])
gleich('Nicht schon: anderer Bereich, andere Adresse, anderer Anbieter', [beleg(ja(1, 19)), beleg(ja(12, 20)), beleg(ja(11, 15)), beleg({ url: 'https://www.netflix.com/title/900701' }), beleg({ platform: 'disneyplus' })].map((belege) => text(naht({ belege }))), Array(5).fill('-7 11–20 true 10'))
const nein = gruppe(10, 2, { befund: 'kein_dub' })
const gegen = 'Staffel 2 (10 Folgen) von „Testserie“: widerspräche dem Beleg am Titel -7'
gleich('Ein Nein gegen ein Ja desselben Anbieters: offen', [beleg({}), beleg(ja(20, 20)), beleg(ja(11, 11)), beleg({ url: undefined })].map((belege) => text(naht({ belege, gruppe: nein }))), [gegen, gegen, gegen, gegen])
const teils = gruppe(10, 2).map((m, i) => ({ ...m, befund: i < 4 ? 'kein_dub' : 'dub' }))
gleich('Ja und Nein: Widerspricht nur ein Bereich, bleibt alles offen', text(naht({ belege: beleg(ja(11, 14)), gruppe: teils })), gegen)
gleich('Ja und Nein: erst beide Bereiche zusammen stehen schon, ein einzelner genügt nicht', [[], beleg(ja(15, 20)), beleg({ dubRanges: [{ from: 11, to: 14, dub: false }, { from: 15, to: 20, dub: true }] }), beleg(ja(14, 20))].map((belege) => text(naht({ belege, gruppe: teils }))), ['-7 11–14 false 4, 15–20 true 6', '-7 11–14 false 4, 15–20 true 6', 'schon', gegen])
gleich('Ein Nein neben einem Ja für andere Folgen', [beleg(ja(1, 10)), beleg(ja(21, 30)), beleg({ anilistId: -6 })].map((belege) => text(naht({ belege, gruppe: nein }))), ['-7 11–20 false 10', '-7 11–20 false 10', '-7 11–20 false 10'])
gleich('Eine Staffel steht schon, die andere nicht: nur die neue', text(naht({ gruppe: [...gruppe(10, 1), ...gruppe(10, 2)], belege: beleg(ja(1, 10)) })), '-7 11–20 true 10')
const urteil = (dazu: object, deutsch = true) => sagtSchon({ anilistId: 1, platform: 'netflix', checkedAt: '2026-12-01', dub: true, ...dazu }, deutsch, 11, 20)
gleich('Ein Beleg sagt es schon: ganz oder über den ganzen Bereich', [urteil({}), urteil(ja(11, 20)), urteil(ja(12, 20)), urteil(ja(11, 19))], [true, true, false, false])
gleich('Nicht aus einem Artikel, nicht bei „nicht verfügbar“, nicht mit dem anderen Urteil', [urteil({ nurArtikel: true }), urteil({ available: false }), urteil({}, false), urteil({ dub: false }, false), urteil({ dubRanges: [{ from: 11, to: 20, dub: false }] })], [false, false, false, true, false])
probelisten.set(-71, titelListe('Der rote Faden', 'Das blaue Band'))
probelisten.set(-72, titelListe('Die grüne Wiese', 'Der graue Stein'))
const paar = [serie(-71, 'Erste', 2, { staffeln: st(2), staffelnQuelle: 'handbeleg' }), serie(-72, 'Zweite', 2, { staffeln: st(2), staffelnQuelle: 'handbeleg' })]
const notiz = (titel: string[], staffel: number) => titel.map((t, i) => zeile(i + 1, staffel, { notiz: `gemessen — Folge ${i + 1}: ${t} — Netflix: St. ${staffel}` }))
const beide = [{ seq: 1, folgen: 2, erste: 1 }, { seq: 2, folgen: 2, erste: 1 }]
gleich('Der Folgentitel aus der Notiz entscheidet zwischen zwei Serien', text(naht({ ids: [-71, -72], liste: paar, anbieterStaffeln: beide, gruppe: notiz(['Die grüne Wiese', 'Der graue Stein'], 1) })), '-72 1–2 true 2')
gleich('Zwei Staffeln, zwei Titel: offen', text(naht({ ids: [-71, -72], liste: paar, anbieterStaffeln: beide, gruppe: [...notiz(['Die grüne Wiese', 'Der graue Stein'], 1), ...notiz(['Der rote Faden', 'Das blaue Band'], 2)] })), 'Mehrere Staffeln von „Erste“: sie gehören verschiedenen Titeln')
gleich('Disney+ nennt den Folgentitel im eigenen Feld, Netflix dort seine Kennung', ['disneyplus', 'netflix'].map((plattform) => text(naht({ ids: [-71, -72], liste: paar, anbieterStaffeln: beide, gruppe: ['Die grüne Wiese', 'Der graue Stein'].map((folge, i) => zeile(i + 1, 1, { plattform, folge })) }))), ['-72 1–2 true 2', 'Staffel 1 (2 Folgen) von „Erste“: mehrere Titel haben eine Staffel dieser Nummer und Länge'])

/* --- Warum eine Gruppe liegen bleibt --- */
const einBlock = (folgenZahl: number, unsere: [number, number][]) => eineStaffelAndersLang([{ seq: 1, name: '', folgen: folgenZahl, erste: 1 }], unsere.map(([id, n]) => ({ id, titel: '', folgen: n })))
gleich('Eine Staffel, anders lang als der Cartoon: die Folgentitel werden gefragt', [einBlock(26, [[-1, 203]]), einBlock(26, [[-1, 30]]), einBlock(26, [[-1, 22]])], [true, true, true])
gleich('Nicht bei gleicher Länge, einem Anime, zwei Titeln, zwei Staffeln oder ohne Liste', [einBlock(26, [[-1, 29]]), einBlock(26, [[-1, 23]]), einBlock(26, [[1, 203]]), einBlock(26, [[-1, 203], [-2, 50]]), eineStaffelAndersLang(zwei.map((s) => ({ ...s, name: '' })), [{ id: -1, titel: '', folgen: 203 }]), eineStaffelAndersLang(undefined, [{ id: -1, titel: '', folgen: 203 }])], Array(6).fill(false))
const grund = (dazu: Partial<OffenLage>) => warumOffen({ gruppe: [{ befund: 'dub', folge_nr: 1 }], ids: [1], anbieterStaffeln: [{ seq: 1, name: '', folgen: 10, erste: 1 }], jeStaffel: new Map(), nichtGefuehrt: new Set(), zuordnung: undefined, summenGrund: null, summeTraegt: false, titelTragen: false, zuPruefen: [], ...dazu })?.zuTun ?? null
const problem = { paare: [], ohneEntsprechung: [], problem: 'passt nicht' }
const SEITE = 'Staffelaufteilung der Seite prüfen'
gleich('Die Gründe der Reihe nach', [grund({ summenGrund: 'Summe', zuordnung: problem }), grund({ zuordnung: problem }), grund({})], ['Folgenzählung klären', 'Staffelaufteilung des Anbieters klären', SEITE])
gleich('Ohne Folgennummer zählen Summe und Problem nicht', grund({ summenGrund: 'Summe', zuordnung: problem, gruppe: [{ befund: 'dub', folge_nr: null }] }), SEITE)
gleich('Die Staffelsumme trägt, oder es gibt Paare', [grund({ zuordnung: problem, summeTraegt: true }), grund({ zuordnung: { ...problem, paare: [{}] as never } })], [SEITE, SEITE])
const angekommen = new Map([[1, [{}]]])
gleich('Passt die Summe nicht, tragen nur Folgentitel alle Folgen', [grund({ zuordnung: problem, jeStaffel: angekommen, titelTragen: true }), grund({ zuordnung: problem, jeStaffel: angekommen })], [null, 'Staffelaufteilung des Anbieters klären'])
gleich('Beginnt die Liste später, braucht es die Umrechnung trotzdem', grund({ zuordnung: problem, jeStaffel: angekommen, titelTragen: true, anbieterStaffeln: [{ seq: 5, name: '', folgen: 26, erste: 1 }] }), 'Staffelaufteilung des Anbieters klären')
gleich('Etwas kommt an: kein Grund', [grund({ jeStaffel: new Map([[1, [{}]]]) }), grund({ nichtGefuehrt: new Set([1]) }), grund({ anbieterStaffeln: undefined })], [null, null, null])
gleich('Leer oder an einem anderen Titel zählt nicht', [grund({ jeStaffel: new Map([[1, []]]) }), grund({ jeStaffel: new Map([[2, [{}]]]) })], [SEITE, SEITE])
gleich('Widersprüchliche Folgentitel stehen davor', warumOffen({ gruppe: [], ids: [], anbieterStaffeln: [], jeStaffel: new Map(), nichtGefuehrt: new Set(), zuordnung: undefined, summenGrund: null, summeTraegt: false, titelTragen: false, zuPruefen: ['Staffel 3: a', 'Staffel 4: b'] })?.grund, 'Folgentitel widersprechen sich — Staffel 3: a — Folgentitel widersprechen sich — Staffel 4: b — keine Folge der Meldung fällt in die Zielstaffeln')

if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
console.log('Staffel und Abschnitt: alle Fälle grün')
