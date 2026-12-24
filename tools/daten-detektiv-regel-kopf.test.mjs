/**
 * Regelkopf je DD-Regel (N-594): Kennung, Name, Folge, Nenner und die Reihenfolge der drei Regelsammlungen am leeren Bestand.
 * Der Kopf ist der Text, den Daniel in `daten-detektiv.md` und im Lauf-Bericht liest; die Fixtures mit Treffern stehen in
 * `daten-detektiv-regel-texte.test.mjs` und in den Tests je Regelgruppe. Kein Datensatz-Zugriff, keine Uhr.
 */
import assert from 'node:assert/strict'
import * as termine from './daten-detektiv/regeln-termine.ts'
import * as quellen from './daten-detektiv/regeln-quellen.ts'
import * as titel from './daten-detektiv/regeln-titel.ts'

const leer = {
  heute: '2026-12-18',
  titles: [],
  ohneSynchro: [],
  cartoons: [],
  releases: [],
  events: [],
  news: [],
  franchises: {},
  crDub: [],
  motnTonspur: [],
  justwatch: {},
  anisearchDubs: {},
  anisearchDubIds: {},
  anisearchCover: {},
  anisearchFolgen: {},
  tmdbPoster: {},
  anisearchBeschreibung: new Set(),
  synopsen: new Set(),
  handbelegteIds: new Set(),
  handKeine: new Set(),
  dubConfirmed: new Map(),
  urteile: new Map(),
  synchroVonHand: new Set(),
  linkCheck: {},
  linkGewertet: {},
  belegeSonder: [],
}

/** Erwartete Köpfe: [Funktion, Kennung, Name, Folge, Nenner am leeren Bestand]. */
const koepfe = [
  [termine.datumMonoton, 'DD-01', 'Datum steigt nicht mit der Folgennummer', 'Kalender zeigt eine spätere Folge vor einer früheren', 0],
  [termine.vergangenOhneBeobachtung, 'DD-04', 'Vergangener Termin ohne gesehene Folge', 'Panel zählt eine Folge als erschienen, die kein Abruf je gesehen hat', 0],
  [termine.wochentaktAbweichung, 'DD-09', 'Wochentakt-Abweichung zwischen beobachteten Folgen', 'Fortschreibung ab dem letzten Stützpunkt kann einen falschen Wochentag treffen', 0],
  [termine.laeuftOhneLebenszeichen, 'DD-10', '„Läuft" ohne Lebenszeichen seit 60 Tagen', 'Kalender kündigt Woche für Woche Folgen an, die niemand belegt', 0],
  [termine.filmMitFolgen, 'DD-13', 'Film oder Einzelwerk mit mehreren Folgen', 'Panel zählt „x von n Folgen" für einen Film', 0],
  [termine.deutschVorJapan, 'DD-14', 'Deutscher Termin vor der japanischen Erstausstrahlung', 'Das Datum oder die Titelzuordnung ist falsch', 0],
  [termine.ankuendigungOhneFrischeQuelle, 'DD-20', 'Künftiger Termin ohne Quelle der letzten 90 Tage', 'Eine verschobene Ankündigung bleibt als Termin stehen', 0],
  [termine.eventIdsEindeutig, 'DD-21', 'Event-Kennung doppelt', 'Im Kalender-Abo verschmelzen zwei Termine zu einem', 0],
  [termine.termineWiderlegter, 'DD-23', 'Widerlegter Termin mit Kalendereinträgen', 'Ein widerlegter Termin steht im Kalender', 0],
  [termine.terminMitCa, 'DD-26', 'Termin der nächsten 14 Tage mit „≈“', 'Karte zeigt „Folge 9/≈12“ oder „≈ Folge 9“, obwohl die Angabe an einer Quelle stehen könnte', 0],
  [quellen.toteWege, 'DD-03', 'Weg laut Link-Prüfung tot (404) — 0 Wege nie geprüft', 'Besucher klickt auf eine Seite, die es nicht gibt', 0],
  [quellen.toggleTrotzSynchroQuelle, 'DD-06', 'Hinter dem Toggle, aber Quelle führt Synchro', 'Ein Titel mit deutscher Fassung fehlt im Hauptbestand', 0],
  [quellen.premiereGegenErstausgabe, 'DD-11', '„Premiere" Jahre nach der aniSearch-Erstausgabe', '„Start der deutschen Fassung" für eine Fassung, die es seit Jahren gibt', 0],
  [quellen.dubGegenZweitquelle, 'DD-12', 'Weg „deutsch", Zweitquelle sagt „kein Deutsch" (0 weitere durch Handbeleg/Urteil entschieden)', '„DE ✓" an einem Weg ohne deutschen Ton', 0],
  [quellen.discKaufweg, 'DD-16', 'Disc ohne Produktseite als Kaufweg', '„Kaufen" führt ins Leere oder auf eine Suche', 0],
  [quellen.newsVerweise, 'DD-17', 'News-Meldung zeigt auf verschwundenes Release', 'Meldung verliert ihren Beleg-Link (fällt auf die Anbieterseite zurück), Termin-Verlauf reißt ab', 0],
  [quellen.terminOhneWeg, 'DD-19', 'Termin bei einem Anbieter ohne Weg dorthin', 'Panel nennt den Anbieter, aber keinen Link', 0],
  [titel.releaseFolgenUeberTitel, 'DD-02', 'Release-Folgenzahl über der Titel-Folgenzahl', 'Panel verspricht Folgen, die das Werk nicht hat', 0],
  [titel.coverFehltTrotzQuelle, 'DD-05', 'Cover fehlt, Zweitquelle kennt eines (0 von 0 ohne Cover)', 'Karte ohne Bild, obwohl ein Bild da wäre', 0],
  [titel.dubletten, 'DD-07', 'Doppelte Werke', 'Zwei Karten für ein Werk, Termine auf der falschen', 0],
  [titel.ohneWegTrotzJustwatch, 'DD-08', 'Titel ohne Weg, JustWatch kennt einen mit deutschem Ton (0 ohne Weg und Termin)', 'Besucher erfährt nicht, wo er den Titel sehen kann', 0],
  [titel.reihenVerweise, 'DD-15', 'Reihen-Verweis ins Leere', 'Karussell der Reihe zeigt ein Glied ohne Seite', 0],
  [titel.wegFelder, 'DD-18', 'Weg-Felder widersprechen sich', 'Folgenbereiche oder „geteilte Seite" werden falsch angezeigt', 0],
  [titel.folgenzahlGegenAnisearch, 'DD-22', 'Folgenzahl: AniList gegen aniSearch-Folgenliste', '„x von n Folgen" rechnet mit der falschen Gesamtzahl', 0],
  [titel.synopsisFehlt, 'DD-25', 'Handlung fehlt, aniSearch hat eine (0 ohne Handlung)', 'Panel ohne Beschreibung, obwohl eine vorliegt', 0],
]
for (const [f, id, name, folge, nenner] of koepfe) {
  assert.deepEqual(f(leer), { id, name, folge, geprueft: nenner, treffer: [] }, `${id}: Kopf am leeren Bestand`)
}

/** Die Sammlungen liefern ihre Regeln in dieser Reihenfolge (Bericht und Wache lesen sie so). */
const ids = (liste) => liste.map((r) => r.id)
assert.deepEqual(ids(termine.regelnTermine(leer)), ['DD-01', 'DD-04', 'DD-09', 'DD-10', 'DD-13', 'DD-14', 'DD-20', 'DD-21', 'DD-23', 'DD-26', 'DD-54'])
assert.deepEqual(ids(quellen.regelnQuellen(leer)), ['DD-03', 'DD-06', 'DD-11', 'DD-12', 'DD-16', 'DD-17', 'DD-19'])
assert.deepEqual(ids(titel.regelnTitel(leer)), ['DD-02', 'DD-05', 'DD-07', 'DD-08', 'DD-15', 'DD-18', 'DD-22', 'DD-24', 'DD-25'])

console.log('daten-detektiv-regel-kopf.test: ok')
