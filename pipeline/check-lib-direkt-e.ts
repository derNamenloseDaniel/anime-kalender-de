/**
 * Direkte Tests für 15 Funktionen aus `pipeline/lib/`, die bisher nur mittelbar über ihre Aufrufer liefen (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil E):
 * - `tv-termine.ts`: `istEinzelsendung`, `nummerFuer`, `istEinzelfilm`
 * - `kalender-plausibilitaet.ts`: `gemessenDeutsch`, `luckenlosAb`, `panelLink`
 * - `titel-verzeichnis.ts`: `buchstabenListe`, `buchstabenLeiste`, `verzeichnisAdressen`
 * - `sammel-titel.ts`: `sammelName`, `ohneSammelName`, `namensWoerter`
 * - `pruefungen-hilfen.ts`: `ausSuchadresse`, `staffelnDerAdresse`, `ausgabenart`
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Ausgang mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, kein Lesen von `public/data`: reine Funktionen mit Fixtures im Speicher.
 */
import type { Title } from '../shared/types.ts'
import type { NewsEintrag } from '../shared/news-typen.ts'
import { istEinzelfilm, istEinzelsendung, nummerFuer } from './lib/tv-termine.ts'
import { gemessenDeutsch, luckenlosAb, panelLink, type Bestand } from './lib/kalender-plausibilitaet.ts'
import { buchstabenLeiste, buchstabenListe, verzeichnisAdressen, type VerzeichnisTitel } from './lib/titel-verzeichnis.ts'
import { SITE } from './lib/titel-seite.ts'
import { namensWoerter, ohneSammelName, sammelName } from './lib/sammel-titel.ts'
import { ausSuchadresse, ausgabenart, staffelnDerAdresse, type PruefTitelStaffel } from './lib/pruefungen-hilfen.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

// ---------------------------------------------------------------------------------------------------------------------
// istEinzelsendung: Folgentitel und Sendungstitel gleichen sich im Namenskern (klein, ohne Akzente, Sonderzeichen = Leerraum); ohne Folgentitel nie
gleich('istEinzelsendung: gleicher Titel', istEinzelsendung({ titel: 'Blade', folge: 'Blade' }), true)
gleich('istEinzelsendung: Schreibweise und Satzzeichen egal', istEinzelsendung({ titel: 'Blade', folge: 'BLADE!' }), true)
gleich('istEinzelsendung: Akzent egal', istEinzelsendung({ titel: 'Pokémon', folge: 'Pokemon' }), true)
gleich('istEinzelsendung: Folgentitel mit Zusatz ist eine Folge', istEinzelsendung({ titel: 'Blade', folge: 'Blade: Trinity' }), false)
gleich('istEinzelsendung: ganz anderer Folgentitel', istEinzelsendung({ titel: 'Blade', folge: 'Der Rückweg' }), false)
gleich('istEinzelsendung: Folgentitel fehlt', istEinzelsendung({ titel: 'Blade' }), false)
gleich('istEinzelsendung: Folgentitel leer', istEinzelsendung({ titel: 'Blade', folge: '' }), false)
// Teilbedingung „folge vorhanden“ allein: beide Kerne wären leer und damit gleich
gleich('istEinzelsendung: Titel leer, Folgentitel fehlt', istEinzelsendung({ titel: '' }), false)
gleich('istEinzelsendung: nur Satzzeichen, Folgentitel fehlt', istEinzelsendung({ titel: '!!!' }), false)

// ---------------------------------------------------------------------------------------------------------------------
// nummerFuer: Schlüssel der Liste sind Folgenkerne (`folgenKern`); wörtlich, sonst der eine ähnliche Kern (Abstand ≤ 2, ab 10 Zeichen), zuletzt ohne führenden Artikel (Kern ab 10 Zeichen)
const nummern = new Map<string, number>([
  ['prolog', 0],
  ['derrückweg', 4],
  ['hopplaschulfest', 11],
  ['liedimnebel', 5],
  ['sturm', 6],
  ['abcdefghi', 8],
  ['totsuki', 9],
  ['deraufbruch', 7],
])
gleich('nummerFuer: ohne Liste', nummerFuer(undefined, 'Der Rückweg'), undefined)
gleich('nummerFuer: leere Liste', nummerFuer(new Map(), 'Der Rückweg'), undefined)
gleich('nummerFuer: wörtlich', nummerFuer(nummern, 'Der Rückweg'), 4)
gleich('nummerFuer: wörtlich, Groß-/Kleinschreibung und Satzzeichen egal', nummerFuer(nummern, 'DER RÜCKWEG!'), 4)
gleich('nummerFuer: Längungszeichen auf Grundvokal', nummerFuer(nummern, 'Tōtsuki'), 9)
gleich('nummerFuer: „Folge n:“ vorweg ist Zählung, kein Titel', nummerFuer(nummern, 'Folge 12: Der Rückweg'), 4)
gleich('nummerFuer: Nummer 0 ist eine Nummer (wörtlich)', nummerFuer(nummern, 'Prolog'), 0)
gleich('nummerFuer: unbekannte Folge', nummerFuer(nummern, 'Ein ganz anderer Titel'), undefined)
// ähnlicher Kern: eine Schreibvariante („Hoplla“/„Hoppla“, Abstand 1), eindeutig
gleich('nummerFuer: Schreibvariante trifft den einen ähnlichen Kern', nummerFuer(nummern, 'Hoplla Schulfest'), 11)
gleich('nummerFuer: Schreibvariante trifft auch die Nummer 0', nummerFuer(new Map([['prologvorspiel', 0]]), 'Prolog Vorspeil'), 0)
gleich('nummerFuer: Abstand 2 zählt noch', nummerFuer(nummern, 'Hoplla Schulfesx'), 11)
gleich('nummerFuer: Abstand 3 zählt nicht mehr', nummerFuer(nummern, 'Hoplla Schulfexx'), undefined)
const zweiAehnliche = new Map<string, number>([['hopplaschulfest', 1], ['hopplaschulfesx', 2]])
gleich('nummerFuer: zwei ähnliche Kerne, keine Raterei', nummerFuer(zweiAehnliche, 'Hoplla Schulfest'), undefined)
gleich('nummerFuer: wörtlicher Treffer geht vor mehreren ähnlichen', nummerFuer(zweiAehnliche, 'Hoppla Schulfest'), 1)
// Mindestlänge 10 für die Ähnlichkeit: 9 Zeichen nein, 10 Zeichen ja
gleich('nummerFuer: 9 Zeichen, eine Abweichung, nein', nummerFuer(new Map([['abcdefghi', 8]]), 'abcdefghx'), undefined)
gleich('nummerFuer: 10 Zeichen, eine Abweichung, ja', nummerFuer(new Map([['abcdefghij', 8]]), 'abcdefghix'), 8)
// führender Artikel: nur wenn der Rest 10 Zeichen und mehr hat
gleich('nummerFuer: „Ein Lied im Nebel“ gegen „Lied im Nebel“ (11 Zeichen)', nummerFuer(nummern, 'Ein Lied im Nebel'), 5)
gleich('nummerFuer: „Das“ vorweg', nummerFuer(nummern, 'Das Lied im Nebel'), 5)
gleich('nummerFuer: „Eine“ vorweg', nummerFuer(nummern, 'Eine Lied im Nebel'), 5)
gleich('nummerFuer: Artikel, Rest nur 5 Zeichen, nein', nummerFuer(nummern, 'Der Sturm'), undefined)
gleich('nummerFuer: Artikel, Rest 9 Zeichen, nein', nummerFuer(new Map([['abcdefghi', 8]]), 'Die abcdefghi'), undefined)
gleich('nummerFuer: Artikel, Rest 10 Zeichen, ja', nummerFuer(new Map([['abcdefghij', 8]]), 'Die abcdefghij'), 8)
// Vorspann „Reihe: “ zählt nicht: die Liste führt die Neuauflage mit eigener Zählung
gleich('nummerFuer: Vorspann „Reihe: Titel“ trifft den Titel allein nicht', nummerFuer(nummern, 'Fish-Man Island Saga: Der Aufbruch'), undefined)
gleich('nummerFuer: derselbe Titel ohne Vorspann trifft', nummerFuer(nummern, 'Der Aufbruch'), 7)

// ---------------------------------------------------------------------------------------------------------------------
// istEinzelfilm: Format MOVIE und höchstens eine Folge (Folgenzahl unbekannt zählt als 1)
const film = (format: string | undefined, episodes?: number) => istEinzelfilm({ format, episodes } as Pick<Title, 'format' | 'episodes'>)
gleich('istEinzelfilm: MOVIE mit einer Folge', film('MOVIE', 1), true)
gleich('istEinzelfilm: MOVIE ohne Folgenzahl', film('MOVIE'), true)
gleich('istEinzelfilm: MOVIE mit Folgenzahl 0', film('MOVIE', 0), true)
gleich('istEinzelfilm: MOVIE mit zwei Folgen', film('MOVIE', 2), false)
gleich('istEinzelfilm: MOVIE mit zwölf Folgen', film('MOVIE', 12), false)
gleich('istEinzelfilm: TV mit einer Folge', film('TV', 1), false)
gleich('istEinzelfilm: OVA ohne Folgenzahl', film('OVA'), false)
gleich('istEinzelfilm: Format fehlt', film(undefined, 1), false)

// ---------------------------------------------------------------------------------------------------------------------
// gemessenDeutsch: nur „deutsch“ UND „gemessen“, Schlüssel `<titleId>|<anbieter>` ohne die Folge, doppelte fallen zusammen
const urteile: Bestand['urteile'] = {
  '7|netflix|Folge 1': { urteil: 'deutsch', art: 'gemessen' },
  '7|netflix|Folge 2': { urteil: 'deutsch', art: 'gemessen' },
  '8|primevideo|': { urteil: 'deutsch', art: 'gemessen' },
  '9|crunchyroll|Folge 1': { urteil: 'deutsch', art: 'gemeldet' },
  '10|netflix|Folge 1': { urteil: 'original', art: 'gemessen' },
  '11|disneyplus|Folge 1': { art: 'gemessen' },
  '12|netflix|Folge 1': { urteil: 'deutsch' },
}
gleich('gemessenDeutsch: nur gemessenes Deutsch, je Anbieter einmal', [...gemessenDeutsch(urteile)], ['7|netflix', '8|primevideo'])
gleich('gemessenDeutsch: keine Urteile', [...gemessenDeutsch({})], [])
gleich('gemessenDeutsch: nur Nicht-Treffer', [...gemessenDeutsch({ '9|a|F': { urteil: 'deutsch', art: 'gemeldet' }, '10|a|F': { urteil: 'original', art: 'gemessen' } })], [])

// ---------------------------------------------------------------------------------------------------------------------
// luckenlosAb: Obergrenze 400 Einträge. Voll (mehr als 400): der Tag nach dem Tag von Platz 400 (nach Tag absteigend); sonst die älteste nicht-offizielle Meldung; ohne die: heute
const tagN = (n: number): string => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10)
const meldung = (am: string, art: string): NewsEintrag => ({ am, titelId: 1, titel: 'T', slug: 't', meldungen: [{ art }] }) as unknown as NewsEintrag
const eintraege = (von: number, bis: number): NewsEintrag[] => Array.from({ length: bis - von + 1 }, (_, i) => meldung(tagN(von + i), 'neu'))
gleich('Hilfsdaten: Tag 0, Tag 1 und Tag 400', [tagN(0), tagN(1), tagN(400)], ['2026-01-01', '2026-01-02', '2027-02-05'])
// 401 Einträge (Tag 0 bis 400): Platz 400 von oben ist Tag 1 (2026-01-02), lückenlos ab dem Tag danach
gleich('luckenlosAb: 401 Einträge, Platz 400 setzt die Grenze', luckenlosAb(eintraege(0, 400), '2026-12-06'), '2026-01-03')
gleich('luckenlosAb: 401 Einträge, die jüngsten zuerst', luckenlosAb(eintraege(0, 400).reverse(), '2026-12-06'), '2026-01-03')
gleich('luckenlosAb: 402 Einträge, Grenze wandert mit', luckenlosAb(eintraege(0, 401), '2026-12-06'), '2026-01-04')
// genau 400 Einträge: nicht voll, also die älteste nicht-offizielle Meldung
gleich('luckenlosAb: genau 400 Einträge sind nicht gekappt', luckenlosAb(eintraege(0, 399), '2026-12-06'), '2026-01-01')
gleich('luckenlosAb: 400 Einträge, die jüngsten zuerst', luckenlosAb(eintraege(0, 399).reverse(), '2026-12-06'), '2026-01-01')
gleich('luckenlosAb: wenige Einträge, älteste gilt', luckenlosAb([meldung('2026-11-20', 'neu'), meldung('2026-11-03', 'neu'), meldung('2026-11-15', 'neu')], '2026-12-06'), '2026-11-03')
gleich(
  'luckenlosAb: ältere offizielle Meldung zählt nicht',
  luckenlosAb([meldung('2025-05-01', 'offiziell'), meldung('2026-11-20', 'neu'), meldung('2026-11-03', 'angekuendigt')], '2026-12-06'),
  '2026-11-03',
)
gleich('luckenlosAb: Eintrag mit offizieller Meldung neben anderer Art zählt auch nicht', luckenlosAb([{ ...meldung('2025-05-01', 'neu'), meldungen: [{ art: 'neu' }, { art: 'offiziell' }] } as unknown as NewsEintrag, meldung('2026-11-20', 'neu')], '2026-12-06'), '2026-11-20')
gleich('luckenlosAb: keine News, heute', luckenlosAb([], '2026-12-06'), '2026-12-06')
gleich('luckenlosAb: nur offizielle Meldungen, heute', luckenlosAb([meldung('2025-05-01', 'offiziell'), meldung('2025-06-01', 'offiziell')], '2026-12-06'), '2026-12-06')

// ---------------------------------------------------------------------------------------------------------------------
// panelLink: Adresse des Datenbank-Panels mit Titelkennung
const karte = new Map([[7, 70], [12345, 9]])
gleich('panelLink: AniList 12345 führt auf die eigene Kennung 9', panelLink(12345, karte), 'https://anime-kalender.de/#/datenbank?t=9')
gleich('panelLink: AniList 7 führt auf das Panel der eigenen Kennung 70', panelLink(7, karte), 'https://anime-kalender.de/#/datenbank?t=70')
gleich('panelLink: ohne Karte liest er die eigenen Kennungen', panelLink(999999999), 'AniList 999999999 (ohne eigene Kennung)')
gleich('panelLink: ohne eigene Kennung kein Link', panelLink(8, karte), 'AniList 8 (ohne eigene Kennung)')

// ---------------------------------------------------------------------------------------------------------------------
// buchstabenListe / buchstabenLeiste / verzeichnisAdressen
const vz = (name: string, adresse: string): VerzeichnisTitel => ({ name, adresse, belegt: true })
const gruppen = new Map<string, VerzeichnisTitel[]>([
  ['0-9', [vz('009-1', '1')]],
  ['a', [vz('Akira', '2'), vz('Angel Beats', '3')]],
  ['k', [vz('K-On', '4'), vz('Kaiji', '5'), vz('Kill la Kill', '6')]],
])
const buchstaben = buchstabenListe(gruppen)
gleich('buchstabenListe: Schlüssel und Anzahl in Reihenfolge der Gruppen', buchstaben, [{ schluessel: '0-9', anzahl: 1 }, { schluessel: 'a', anzahl: 2 }, { schluessel: 'k', anzahl: 3 }])
gleich('buchstabenListe: keine Gruppen', buchstabenListe(new Map()), [])
gleich('buchstabenListe: Gruppe ohne Titel zählt 0', buchstabenListe(new Map([['z', []]])), [{ schluessel: 'z', anzahl: 0 }])

const KOPF = '<p style="margin:0 0 1.5rem;line-height:2;">'
const link = (s: string, text: string) => `<a href="${SITE}titel/${s}/" style="color:#7dd3fc;">${text}</a>`
gleich(
  'buchstabenLeiste: ohne aktuellen Buchstaben alles Links, Ziffern als „0–9“',
  buchstabenLeiste(buchstaben),
  `${KOPF}${link('0-9', '0–9 (1)')} · ${link('a', 'A (2)')} · ${link('k', 'K (3)')}</p>`,
)
gleich(
  'buchstabenLeiste: aktueller Buchstabe in der Mitte ohne Link',
  buchstabenLeiste(buchstaben, 'a'),
  `${KOPF}${link('0-9', '0–9 (1)')} · <strong>A (2)</strong> · ${link('k', 'K (3)')}</p>`,
)
gleich(
  'buchstabenLeiste: aktuelle Ziffernseite ohne Link',
  buchstabenLeiste(buchstaben, '0-9'),
  `${KOPF}<strong>0–9 (1)</strong> · ${link('a', 'A (2)')} · ${link('k', 'K (3)')}</p>`,
)
gleich('buchstabenLeiste: unbekannter aktueller Buchstabe ändert nichts', buchstabenLeiste(buchstaben, 'q'), buchstabenLeiste(buchstaben))
gleich('buchstabenLeiste: keine Buchstaben', buchstabenLeiste([]), `${KOPF}</p>`)
gleich('verzeichnisAdressen: Übersicht und je Buchstabe eine Adresse', verzeichnisAdressen(buchstaben), [`${SITE}titel/`, `${SITE}titel/0-9/`, `${SITE}titel/a/`, `${SITE}titel/k/`])
gleich('verzeichnisAdressen: ohne Buchstaben nur die Übersicht', verzeichnisAdressen([]), [`${SITE}titel/`])

// ---------------------------------------------------------------------------------------------------------------------
// sammelName / ohneSammelName: der erste Titel in »Guillemets« und der Rest ohne alle Namen
gleich('sammelName: ein Name', sammelName('Neue Staffel »Fool Night« ab Dienstag'), 'Fool Night')
gleich('sammelName: bei zwei Namen der erste', sammelName('»Eins« und »Zwei«'), 'Eins')
gleich('sammelName: Staffelwort gehört zum Namen', sammelName('»K: Seven Stories – Movie 1« im Kino'), 'K: Seven Stories – Movie 1')
gleich('sammelName: leere Guillemets, dann der zweite Name', sammelName('»« und »X«'), 'X')
gleich('sammelName: nur leere Guillemets', sammelName('»«'), undefined)
gleich('sammelName: keine Guillemets', sammelName('Ohne Anführung'), undefined)
gleich('sammelName: gerade Anführungszeichen zählen nicht', sammelName('"Fool Night" ab Dienstag'), undefined)
gleich('sammelName: leerer Text', sammelName(''), undefined)
gleich('ohneSammelName: Zusatz bleibt', ohneSammelName('Anime »Love & Lies« – Staffel 2'), 'Anime  – Staffel 2')
gleich('ohneSammelName: alle Namen fallen weg', ohneSammelName('A »x« und »y« B'), 'A  und  B')
gleich('ohneSammelName: Name allein', ohneSammelName('»Love & Lies«'), '')
gleich('ohneSammelName: ohne Guillemets unverändert', ohneSammelName('Ohne Anführung – Staffel 4'), 'Ohne Anführung – Staffel 4')
gleich('ohneSammelName: leere Guillemets bleiben stehen', ohneSammelName('»« Rest'), '»« Rest')

// ---------------------------------------------------------------------------------------------------------------------
// namensWoerter: klein, ohne Akzente und Apostroph, „&“ als „and“, Rest trennt Wörter
gleich('namensWoerter: „&“ wird „and“', namensWoerter('Love & Lies'), ['love', 'and', 'lies'])
gleich('namensWoerter: „&“ ohne Leerzeichen trennt ebenfalls', namensWoerter('Love&Lies'), ['love', 'and', 'lies'])
gleich('namensWoerter: „and“ ausgeschrieben gleich', namensWoerter('Love and Lies'), ['love', 'and', 'lies'])
gleich('namensWoerter: Doppelpunkt trennt, Zahl bleibt', namensWoerter('Cyberpunk: Edgerunners II'), ['cyberpunk', 'edgerunners', 'ii'])
gleich('namensWoerter: Bindestrich trennt', namensWoerter('K-On 2'), ['k', 'on', '2'])
gleich('namensWoerter: Apostroph fällt weg, kein Trenner', namensWoerter('Don’t Want'), ['dont', 'want'])
gleich('namensWoerter: gerader Apostroph', namensWoerter("Don't Want"), ['dont', 'want'])
gleich('namensWoerter: Gravis und einfaches Anführungszeichen links fallen weg', namensWoerter('`n‘Roll'), ['nroll'])
// Der Akut „´“ (U+00B4) zerfällt unter NFKD in Leerzeichen + Akzent, bevor die Apostroph-Zeile ihn sieht: er trennt, wie heute gebaut (gemessen, nicht gewünscht)
gleich('namensWoerter: Akut U+00B4 trennt statt zu entfallen', namensWoerter('L´Arc'), ['l', 'arc'])
gleich('namensWoerter: Akzent, zusammengesetzt', namensWoerter('Pokémon'), ['pokemon'])
gleich('namensWoerter: Akzent, getrennt geschrieben', namensWoerter('Pokémon'), ['pokemon'])
gleich('namensWoerter: Längungsstrich', namensWoerter('Ōkami'), ['okami'])
gleich('namensWoerter: fremde Schrift fällt weg', namensWoerter('ナルト Naruto'), ['naruto'])
gleich('namensWoerter: nur Zeichen', namensWoerter('!!! ???'), [])
gleich('namensWoerter: leer', namensWoerter(''), [])

// ---------------------------------------------------------------------------------------------------------------------
// ausSuchadresse: der Titel im Suchbegriff `k` der Prime-Suche, genau ein Treffer im Bestand (Schlüssel `titelSchluessel`)
const nachTitel = new Map<string, number[]>([
  ['code geass akito', [5]],
  ['code geass', [9]],
  ['doppelt', [3, 3]],
  ['streit', [1, 2]],
  ['streit teil 2', [1, 2]],
  ['naruto', [14]],
])
const suche = (k: string) => `https://www.amazon.de/s?k=${encodeURIComponent(k)}&i=instant-video`
gleich('ausSuchadresse: Titel im Klartext', ausSuchadresse(nachTitel, suche('Code Geass Akito')), [5])
gleich('ausSuchadresse: „+“ als Leerzeichen', ausSuchadresse(nachTitel, 'https://www.amazon.de/s?k=Code+Geass+Akito&i=instant-video'), [5])
gleich('ausSuchadresse: zweiter Titel gleicher Art', ausSuchadresse(nachTitel, suche('Naruto')), [14])
gleich('ausSuchadresse: Teilnummer „— Teil 2“ fällt im zweiten Versuch weg', ausSuchadresse(nachTitel, suche('Code Geass — Teil 2')), [9])
gleich('ausSuchadresse: Teilnummer mit Bindestrich', ausSuchadresse(nachTitel, suche('Code Geass - Teil 12')), [9])
gleich('ausSuchadresse: Teilnummer mit Halbgeviertstrich, Teil in Kleinschrift', ausSuchadresse(nachTitel, suche('Code Geass – teil 3')), [9])
gleich('ausSuchadresse: dieselbe Kennung doppelt zählt einmal', ausSuchadresse(nachTitel, suche('Doppelt')), [3])
gleich('ausSuchadresse: zwei Kennungen sind mehrdeutig', ausSuchadresse(nachTitel, suche('Streit')), [])
gleich('ausSuchadresse: erster Versuch mehrdeutig, zweiter eindeutig', ausSuchadresse(new Map([['streit teil 2', [1, 2]], ['streit', [4]]]), suche('Streit — Teil 2')), [4])
gleich('ausSuchadresse: erster Versuch eindeutig geht vor', ausSuchadresse(new Map([['streit teil 2', [7]], ['streit', [4]]]), suche('Streit — Teil 2')), [7])
gleich('ausSuchadresse: Suchbegriff leer, auch wenn der Bestand einen leeren Schlüssel führt', ausSuchadresse(new Map([['', [99]]]), 'https://www.amazon.de/s?k=&i=instant-video'), [])
gleich('ausSuchadresse: „Teil 2“ nur am Ende des Suchbegriffs wird abgeschnitten', ausSuchadresse(new Map([['code geassextra', [20]]]), suche('Code Geass — Teil 2 Extra')), [])
gleich('ausSuchadresse: Titel nicht im Bestand', ausSuchadresse(nachTitel, suche('Unbekannt')), [])
gleich('ausSuchadresse: Suchbegriff leer', ausSuchadresse(nachTitel, 'https://www.amazon.de/s?k=&i=instant-video'), [])
gleich('ausSuchadresse: Adresse ohne Suchbegriff', ausSuchadresse(nachTitel, 'https://www.amazon.de/dp/B0ABCDEFGH'), [])
gleich('ausSuchadresse: keine Adresse', ausSuchadresse(nachTitel, 'kein link'), [])
gleich('ausSuchadresse: leerer Bestand', ausSuchadresse(new Map(), suche('Naruto')), [])

// ---------------------------------------------------------------------------------------------------------------------
// staffelnDerAdresse: Staffeln nach Erstausstrahlung (Jahr, Jahreszeit); Filme neben Serien raus; ein Titel braucht keine Folgenzahl
const t = (id: number, rest: Partial<PruefTitelStaffel>): PruefTitelStaffel => ({ id, ...rest })
const liste: PruefTitelStaffel[] = [
  t(1, { titleDe: 'Staffel Zwei', episodes: 12, jpYear: 2021, jpSeason: 'SPRING', format: 'TV' }),
  t(2, { titleEn: 'Season One', episodes: 24, jpYear: 2020, jpSeason: 'FALL', format: 'TV' }),
  t(3, { titleDe: 'Der Film', episodes: 1, jpYear: 2022, format: 'MOVIE' }),
  t(4, { titleDe: 'Staffel Zwei b', episodes: 13, jpYear: 2021, jpSeason: 'WINTER', format: 'TV' }),
  t(5, { titleDe: 'Ohne Zahl', format: 'TV' }),
  t(6, { format: 'TV' }),
  t(7, { titleDe: 'Film Eins', episodes: 2, jpYear: 2019, format: 'MOVIE' }),
  t(8, { titleDe: 'Web-Staffel', episodes: 6, jpYear: 2023, format: 'ONA' }),
  t(9, { titleDe: 'Kurzform', episodes: 5, jpYear: 2018, format: 'TV_SHORT' }),
  t(20, { titleDe: 'Fall', episodes: 1, jpYear: 2025, jpSeason: 'FALL', format: 'TV' }),
  t(21, { titleDe: 'Summer', episodes: 2, jpYear: 2025, jpSeason: 'SUMMER', format: 'TV' }),
  t(22, { titleDe: 'Spring', episodes: 3, jpYear: 2025, jpSeason: 'SPRING', format: 'TV' }),
  t(23, { titleDe: 'Winter', episodes: 4, jpYear: 2025, jpSeason: 'WINTER', format: 'TV' }),
  t(24, { titleDe: 'Ohne Jahr', episodes: 7, jpSeason: 'FALL', format: 'TV' }),
  t(25, { titleDe: 'Ohne Zeit', episodes: 8, jpYear: 2025, format: 'TV' }),
  t(30, { titleDe: 'Deutsch', titleEn: 'English', episodes: 3, jpYear: 2030, format: 'TV' }),
]
const MAX = 9007199254740991
gleich(
  'staffelnDerAdresse: nach Jahr, dann Jahreszeit; Film neben Serien fällt weg',
  staffelnDerAdresse(liste, [1, 2, 3, 4]),
  [{ id: 2, titel: 'Season One', folgen: 24 }, { id: 4, titel: 'Staffel Zwei b', folgen: 13 }, { id: 1, titel: 'Staffel Zwei', folgen: 12 }],
)
gleich(
  'staffelnDerAdresse: Winter vor Frühling vor Sommer vor Herbst, ohne Angabe wie Winter',
  staffelnDerAdresse(liste, [20, 21, 22, 23, 25]).map((s) => s.id),
  [23, 25, 22, 21, 20],
)
gleich('staffelnDerAdresse: fehlendes Jahr zählt als 0 und kommt zuerst', staffelnDerAdresse(liste, [20, 24]).map((s) => s.id), [24, 20])
gleich('staffelnDerAdresse: fehlendes Jahr, Kennung ohne Jahr zuerst genannt', staffelnDerAdresse(liste, [24, 20]).map((s) => s.id), [24, 20])
gleich('staffelnDerAdresse: Reihenfolge der Kennungen ist egal', staffelnDerAdresse(liste, [4, 1, 2]).map((s) => s.id), [2, 4, 1])
gleich('staffelnDerAdresse: bei mehreren Titeln fällt der ohne Folgenzahl weg', staffelnDerAdresse(liste, [1, 5]), [{ id: 1, titel: 'Staffel Zwei', folgen: 12 }])
gleich('staffelnDerAdresse: ein einziger Titel ohne Folgenzahl bleibt, Zahl unbegrenzt', staffelnDerAdresse(liste, [5]), [{ id: 5, titel: 'Ohne Zahl', folgen: MAX }])
gleich('staffelnDerAdresse: ein einziger Titel ohne Namen heißt wie seine Kennung', staffelnDerAdresse(liste, [6]), [{ id: 6, titel: '6', folgen: MAX }])
gleich('staffelnDerAdresse: ein einziger Titel mit Folgenzahl behält sie', staffelnDerAdresse(liste, [1]), [{ id: 1, titel: 'Staffel Zwei', folgen: 12 }])
gleich('staffelnDerAdresse: deutscher Name geht vor dem englischen', staffelnDerAdresse(liste, [30]), [{ id: 30, titel: 'Deutsch', folgen: 3 }])
gleich('staffelnDerAdresse: Kennung nicht in der Liste', staffelnDerAdresse(liste, [99]), [])
gleich('staffelnDerAdresse: keine Kennungen', staffelnDerAdresse(liste, []), [])
gleich('staffelnDerAdresse: nur Filme bleiben, nach Jahr', staffelnDerAdresse(liste, [3, 7]).map((s) => s.id), [7, 3])
gleich('staffelnDerAdresse: Film neben ONA-Serie fällt weg', staffelnDerAdresse(liste, [3, 8]).map((s) => s.id), [8])
gleich('staffelnDerAdresse: Film neben TV_SHORT bleibt (kein TV/ONA)', staffelnDerAdresse(liste, [3, 9]).map((s) => s.id), [9, 3])

// ---------------------------------------------------------------------------------------------------------------------
// ausgabenart: OVA/OAV als ganzes Wort, Special und Sonderfolge/-beitrag als Wortanfang; OVA geht vor Special
gleich('ausgabenart: OVA', ausgabenart('Die OVA zur Serie'), 'OVA')
gleich('ausgabenart: OAV', ausgabenart('Eine OAV'), 'OVA')
gleich('ausgabenart: Kleinschrift', ausgabenart('ova folge'), 'OVA')
gleich('ausgabenart: OVA mit Satzzeichen', ausgabenart('Serie (OVA)'), 'OVA')
gleich('ausgabenart: „Nova“ ist keine OVA', ausgabenart('Nova Prospekt'), null)
gleich('ausgabenart: „Ovation“ ist keine OVA', ausgabenart('Ovation'), null)
gleich('ausgabenart: Special', ausgabenart('Summer Special'), 'SPECIAL')
gleich('ausgabenart: Specials (Plural)', ausgabenart('Alle Specials'), 'SPECIAL')
gleich('ausgabenart: Special nach Bindestrich', ausgabenart('Extra-Special'), 'SPECIAL')
gleich('ausgabenart: Sonderfolge', ausgabenart('Sonderfolge 1'), 'SPECIAL')
gleich('ausgabenart: Sonderfolgen (Plural)', ausgabenart('Zwei Sonderfolgen'), 'SPECIAL')
gleich('ausgabenart: Sonderbeitrag', ausgabenart('Sonderbeitrag zur Staffel'), 'SPECIAL')
gleich('ausgabenart: „Aspecial“ trifft nicht (Wortanfang)', ausgabenart('Aspecial'), null)
gleich('ausgabenart: OVA vor Special', ausgabenart('OVA Special'), 'OVA')
gleich('ausgabenart: Special vor OVA im Text, OVA gewinnt', ausgabenart('Special: die OVA'), 'OVA')
gleich('ausgabenart: gewöhnlicher Text', ausgabenart('Staffel 2'), null)
gleich('ausgabenart: leer', ausgabenart(''), null)

if (fehler.length) {
  console.error(`check-lib-direkt-e: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log(
  'check-lib-direkt-e: istEinzelsendung, nummerFuer, istEinzelfilm, gemessenDeutsch, luckenlosAb, panelLink, buchstabenListe, buchstabenLeiste, verzeichnisAdressen, sammelName, ohneSammelName, namensWoerter, ausSuchadresse, staffelnDerAdresse, ausgabenart.',
)
