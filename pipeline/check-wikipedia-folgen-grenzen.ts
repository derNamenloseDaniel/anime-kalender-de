/**
 * Grenzfälle des Wikipedia-Folgenlesers (N-58, 10.12.2026): `bereinigen`, `folgenAusWikitext` und `folgenAusTabellen` aus `pipeline/lib/wikipedia-folgen.ts`.
 * Bisher prüfte nur ein Ausschnitt in `check-logic.ts` je einen Pfad (drei saubere Einträge, eine rowspan-Tabelle); die Verwerfungszweige
 * (Nummer 0 / „abc“ / 3.5, fehlender Titel, `st` 0, ungültiges Datum) und die Tabellenzweige (eine Datumszelle, rowspan über drei Zeilen,
 * Tabelle ohne „Deutscher Titel“, mehrere Tabellen) hatten keinen Fall.
 *
 * Alle Soll-Werte stehen als Literale da, aus der Absicht der Kopfkommentare der Datei, nicht aus dem Prüfling. Verglichen wird streng
 * (`isDeepStrictEqual`): ein Feld `ead: undefined` ist ein Fehler, damit ein überflüssiges Feld nicht durch JSON verschwindet.
 * Je Rolle (gültiger Eintrag, verworfener Eintrag, Tabelle gelesen, Tabelle ignoriert) mindestens zwei Glieder. Kein Netz, kein `public/data`.
 */
import { isDeepStrictEqual } from 'node:util'
import { bereinigen, folgenAusTabellen, folgenAusWikitext } from './lib/wikipedia-folgen.ts'

const fehler: string[] = []
const gleich = (name: string, ist: unknown, soll: unknown) => {
  if (!isDeepStrictEqual(ist, soll)) fehler.push(`${name} (${JSON.stringify({ ist, soll })})`)
}

/** Ein Eintrag der Vorlage, Felder je Zeile. */
const eintrag = (felder: string[], vorlage = 'Episodenlisteneintrag2') => `{{${vorlage}\n${felder.map((f) => `| ${f}`).join('\n')}\n}}`

// ---------- bereinigen: je Regel ----------
gleich('bereinigen: <ref/> selbstschließend, danach ein <ref>…</ref> (zwei Belege)', bereinigen('A<ref name="x"/> B <ref>c</ref> D'), 'A B D')
gleich('bereinigen: <ref name=…>Beleg</ref> samt Inhalt weg', bereinigen('Titel<ref name="b">Beleg 1</ref>'), 'Titel')
gleich('bereinigen: zwei Belege hintereinander, nicht gierig', bereinigen('A<ref>x</ref>B<ref>y</ref>C'), 'ABC')
gleich('bereinigen: <br> wird ein Leerzeichen', bereinigen('A<br>B'), 'A B')
gleich('bereinigen: <br/> und <br /> ebenso', bereinigen('A<br/>B<br />C<BR>D'), 'A B C D')
gleich('bereinigen: andere Tags fallen weg, Text bleibt', bereinigen('<small>klein</small> und <span style="a">breit</span>'), 'klein und breit')
gleich('bereinigen: {{lang|ja|Text}} behält den Text', bereinigen('{{lang|ja|Kimi no Na wa}}'), 'Kimi no Na wa')
gleich('bereinigen: {{Lang}} in Großschreibung und mit Leerzeichen', bereinigen('{{ LANG | ja | Text }}'), 'Text')
gleich('bereinigen: andere Vorlage fällt ganz weg', bereinigen('A{{Anker|x}}B'), 'AB')
gleich('bereinigen: Vorlage in Vorlage (zwei Ebenen)', bereinigen('A{{x|{{y|z}}}}B'), 'AB')
gleich('bereinigen: {{lang}} um eine Vorlage herum behält den Text', bereinigen('{{lang|ja|{{nihongo|q}}Text}}'), 'Text')
gleich('bereinigen: fünf Ebenen fallen ganz weg (Obergrenze 5 Durchläufe)', bereinigen('A{{a|{{b|{{c|{{d|{{e}}}}}}}}}}B'), 'AB')
gleich('bereinigen: sechs Ebenen: die äußerste bleibt als Rest stehen', bereinigen('A{{a|{{b|{{c|{{d|{{e|{{f}}}}}}}}}}}}B'), 'A{{a|}}B')
gleich('bereinigen: [[Ziel|Anzeige]] ergibt die Anzeige', bereinigen('[[Dragon Ball Super|Super]]'), 'Super')
gleich('bereinigen: [[Ziel]] ergibt das Ziel', bereinigen('Der [[Saiyajin]] kommt'), 'Der Saiyajin kommt')
gleich('bereinigen: zwei und drei Apostrophe weg, einzelner bleibt', bereinigen("''kursiv'' '''fett''' Ash's"), "kursiv fett Ash's")
gleich('bereinigen: &nbsp; wird Leerzeichen', bereinigen('Teil&nbsp;1'), 'Teil 1')
gleich('bereinigen: Leerraum zusammengezogen und beschnitten', bereinigen('  A \n\t B   '), 'A B')
gleich('bereinigen: leer bleibt leer', bereinigen(''), '')
gleich('bereinigen: nur Auszeichnung ergibt leer', bereinigen('<ref>x</ref>{{Anker|y}}'), '')

// ---------- folgenAusWikitext: gültige Einträge ----------
gleich(
  'Wikitext: Vollständiger Eintrag mit Verweis, Kursiv, Beleg und Datum',
  folgenAusWikitext(eintrag(['NR_ST = 2', 'NR_GES = 14', "DT = [[Link|Titel]] ''kursiv''<ref name=\"a\"/>", 'EAD = 4. Sep. 2024'])),
  [{ nr: 14, st: 2, dt: 'Titel kursiv', ead: '2024-09-04' }],
)
gleich(
  'Wikitext: Vorlage ohne „2“ wird genauso gelesen',
  folgenAusWikitext(eintrag(['NR_ST = 1', 'NR_GES = 7', 'DT = Eins', 'EAD = 1. Januar 2020'], 'Episodenlisteneintrag')),
  [{ nr: 7, st: 1, dt: 'Eins', ead: '2020-01-01' }],
)
gleich(
  'Wikitext: zwei Einträge bleiben in Seitenreihenfolge, auch bei absteigender Nummer',
  folgenAusWikitext([eintrag(['NR_GES = 9', 'DT = Neun']), eintrag(['NR_GES = 3', 'DT = Drei'])].join('\n')),
  [{ nr: 9, dt: 'Neun' }, { nr: 3, dt: 'Drei' }],
)
gleich(
  'Wikitext: Text vor der ersten Vorlage und andere Vorlagen mit denselben Feldnamen zählen nicht',
  folgenAusWikitext(`{{Episodenlistenkopf\n| NR_GES = 99\n| DT = Kopf\n}}\nText\n${eintrag(['NR_GES = 1', 'DT = Eins'])}\n{{Episodenlisteneintrag3\n| NR_GES = 98\n| DT = Dreier\n}}`),
  [{ nr: 1, dt: 'Eins' }],
)
gleich('Wikitext: doppeltes Feld, das erste gilt', folgenAusWikitext(eintrag(['NR_GES = 4', 'DT = Erster', 'DT = Zweiter', 'NR_GES = 5'])), [{ nr: 4, dt: 'Erster' }])
gleich('Wikitext: Feld mit Ziffer (DT2) überschreibt DT nicht', folgenAusWikitext(eintrag(['NR_GES = 4', 'DT = Haupt', 'DT2 = Neben'])), [{ nr: 4, dt: 'Haupt' }])
gleich('Wikitext: Titel mit {{lang}} behält den Text', folgenAusWikitext(eintrag(['NR_GES = 6', 'DT = {{lang|ja|Kamehameha}}-Welle'])), [{ nr: 6, dt: 'Kamehameha-Welle' }])

// ---------- folgenAusWikitext: Nummer ----------
gleich('Wikitext: NR_GES 0 fällt weg', folgenAusWikitext(eintrag(['NR_GES = 0', 'DT = Null'])), [])
gleich('Wikitext: NR_GES negativ fällt weg', folgenAusWikitext(eintrag(['NR_GES = -1', 'DT = Minus'])), [])
gleich('Wikitext: NR_GES „abc“ fällt weg', folgenAusWikitext(eintrag(['NR_GES = abc', 'DT = Text'])), [])
gleich('Wikitext: NR_GES 3.5 fällt weg (keine ganze Zahl)', folgenAusWikitext(eintrag(['NR_GES = 3.5', 'DT = Halb'])), [])
gleich('Wikitext: NR_GES fehlt, fällt weg', folgenAusWikitext(eintrag(['NR_ST = 1', 'DT = Ohne Nummer'])), [])
gleich('Wikitext: NR_GES leer, fällt weg', folgenAusWikitext(eintrag(['NR_GES =', 'DT = Leer'])), [])
gleich('Wikitext: NR_GES 1 ist die kleinste gültige Nummer', folgenAusWikitext(eintrag(['NR_GES = 1', 'DT = Eins'])), [{ nr: 1, dt: 'Eins' }])
gleich('Wikitext: Nummer mit Verweis und Beleg wird bereinigt gelesen', folgenAusWikitext(eintrag(['NR_GES = [[12]]<ref>x</ref>', 'DT = Zwölf'])), [{ nr: 12, dt: 'Zwölf' }])

// ---------- folgenAusWikitext: Titel ----------
gleich('Wikitext: DT fehlt, fällt weg', folgenAusWikitext(eintrag(['NR_GES = 2', 'EAD = 1. Mai 2020'])), [])
gleich('Wikitext: DT nur Beleg, nach dem Bereinigen leer, fällt weg', folgenAusWikitext(eintrag(['NR_GES = 2', 'DT = <ref>x</ref>'])), [])
gleich('Wikitext: DT nur Leerzeichen, fällt weg', folgenAusWikitext(eintrag(['NR_GES = 2', 'DT =    '])), [])
gleich(
  'Wikitext: ein verworfener Eintrag zwischen zwei gültigen reißt die Reihe nicht ab',
  folgenAusWikitext([eintrag(['NR_GES = 1', 'DT = Eins']), eintrag(['NR_GES = 0', 'DT = Null']), eintrag(['NR_GES = 3', 'DT = Drei'])].join('\n')),
  [{ nr: 1, dt: 'Eins' }, { nr: 3, dt: 'Drei' }],
)

// ---------- folgenAusWikitext: Nummer in der Staffel ----------
gleich('Wikitext: NR_ST fehlt, kein st', folgenAusWikitext(eintrag(['NR_GES = 5', 'DT = A'])), [{ nr: 5, dt: 'A' }])
gleich('Wikitext: NR_ST 0 ergibt kein st', folgenAusWikitext(eintrag(['NR_ST = 0', 'NR_GES = 5', 'DT = A'])), [{ nr: 5, dt: 'A' }])
gleich('Wikitext: NR_ST „abc“ ergibt kein st', folgenAusWikitext(eintrag(['NR_ST = abc', 'NR_GES = 5', 'DT = A'])), [{ nr: 5, dt: 'A' }])
gleich('Wikitext: NR_ST 2.5 ergibt kein st', folgenAusWikitext(eintrag(['NR_ST = 2.5', 'NR_GES = 5', 'DT = A'])), [{ nr: 5, dt: 'A' }])
gleich('Wikitext: NR_ST negativ ergibt kein st', folgenAusWikitext(eintrag(['NR_ST = -3', 'NR_GES = 5', 'DT = A'])), [{ nr: 5, dt: 'A' }])
gleich('Wikitext: NR_ST mit Verweis und Beleg wird bereinigt gelesen', folgenAusWikitext(eintrag(['NR_ST = [[2]]<ref>x</ref>', 'NR_GES = 5', 'DT = A'])), [{ nr: 5, st: 2, dt: 'A' }])
gleich(
  'Wikitext: Kommentarzeile zwischen Vorlagenname und erstem Feld, der Eintrag wird trotzdem gelesen',
  folgenAusWikitext('{{Episodenlisteneintrag2\n<!-- Kommentar -->\n| NR_GES = 1\n| DT = Eins\n}}'),
  [{ nr: 1, dt: 'Eins' }],
)
gleich('Wikitext: NR_ST 1 ergibt st 1', folgenAusWikitext(eintrag(['NR_ST = 1', 'NR_GES = 5', 'DT = A'])), [{ nr: 5, st: 1, dt: 'A' }])

// ---------- folgenAusWikitext: Erstausstrahlung ----------
gleich('Wikitext: EAD fehlt, kein ead', folgenAusWikitext(eintrag(['NR_GES = 5', 'DT = A'])), [{ nr: 5, dt: 'A' }])
gleich('Wikitext: EAD kein Datum, kein ead', folgenAusWikitext(eintrag(['NR_GES = 5', 'DT = A', 'EAD = unbekannt'])), [{ nr: 5, dt: 'A' }])
gleich('Wikitext: EAD 30. Februar, kein ead (Tag gibt es nicht)', folgenAusWikitext(eintrag(['NR_GES = 5', 'DT = A', 'EAD = 30. Februar 2016'])), [{ nr: 5, dt: 'A' }])
gleich('Wikitext: EAD mit Beleg und Verweis wird gelesen', folgenAusWikitext(eintrag(['NR_GES = 5', 'DT = A', 'EAD = [[4. Mai]] 2021<ref>x</ref>'])), [{ nr: 5, dt: 'A', ead: '2021-05-04' }])
gleich('Wikitext: EAD ausgeschriebener Monat', folgenAusWikitext(eintrag(['NR_GES = 5', 'DT = A', 'EAD = 12. März 2003'])), [{ nr: 5, dt: 'A', ead: '2003-03-12' }])
gleich('Wikitext: EAD kommt aus der Zeile EAD, nicht aus einem Datum im Titel', folgenAusWikitext(eintrag(['NR_GES = 5', 'DT = Am 1. Mai 2000', 'EAD = 2. Juni 2001'])), [{ nr: 5, dt: 'Am 1. Mai 2000', ead: '2001-06-02' }])

// ---------- folgenAusWikitext: leere und fremde Eingaben ----------
gleich('Wikitext: leerer Text', folgenAusWikitext(''), [])
gleich('Wikitext: Seite ganz ohne Vorlage', folgenAusWikitext('Eine Liste ohne Einträge.\n| NR_GES = 1\n| DT = Lose Zeile'), [])
gleich('Wikitext: Vorlage ohne Felder', folgenAusWikitext('{{Episodenlisteneintrag2\n}}'), [])
gleich('Wikitext: Feldname in Kleinbuchstaben wird nicht gelesen', folgenAusWikitext(eintrag(['nr_ges = 5', 'dt = A'])), [])
gleich('Wikitext: Tabellentext liefert über den Wikitext-Leser nichts', folgenAusWikitext('{|\n! Nr. !! Deutscher Titel\n|-\n| 1 || Eins\n|}'), [])

// ---------- folgenAusTabellen ----------
const tabelle = (zeilen: string[], kopf = '! Nr. !! Deutscher Titel !! Datum') => ['{| class="wikitable"', kopf, ...zeilen, '|}'].join('\n')

gleich(
  'Tabelle: zwei Datumszellen, die letzte ist die deutsche Erstausstrahlung',
  folgenAusTabellen(tabelle(['|-', '| 1', '| Eins', '| 25. Jan. 1999', '| 7. Apr. 2003'])),
  [{ nr: 1, dt: 'Eins', ead: '2003-04-07' }],
)
gleich(
  'Tabelle: drei Datumszellen, die letzte gilt',
  folgenAusTabellen(tabelle(['|-', '| 1', '| Eins', '| 1. Jan. 1999', '| 2. Feb. 2000', '| 3. März 2001'])),
  [{ nr: 1, dt: 'Eins', ead: '2001-03-03' }],
)
gleich('Tabelle: nur eine Datumszelle, unklar welches Land, kein ead', folgenAusTabellen(tabelle(['|-', '| 1', '| Eins', '| 25. Jan. 1999'])), [{ nr: 1, dt: 'Eins' }])
gleich('Tabelle: keine Datumszelle, kein ead', folgenAusTabellen(tabelle(['|-', '| 2', '| Zwei'])), [{ nr: 2, dt: 'Zwei' }])
gleich(
  'Tabelle: ein Datum und ein Strich zählen nicht als zwei Daten',
  folgenAusTabellen(tabelle(['|-', '| 3', '| Drei', '| 1. Jan. 1999', '| —'])),
  [{ nr: 3, dt: 'Drei' }],
)
gleich(
  'Tabelle: Datum, Strich, Datum: die zwei Daten zählen, der Strich nicht',
  folgenAusTabellen(tabelle(['|-', '| 3', '| Drei', '| 1. Jan. 1999', '| —', '| 2. Feb. 2000'])),
  [{ nr: 3, dt: 'Drei', ead: '2000-02-02' }],
)
gleich(
  'Tabelle: ein ungültiges zweites Datum (30. Februar) zählt nicht, also nur eines',
  folgenAusTabellen(tabelle(['|-', '| 4', '| Vier', '| 1. Jan. 1999', '| 30. Februar 2016'])),
  [{ nr: 4, dt: 'Vier' }],
)
gleich(
  'Tabelle: Originaltitel zwischen Titel und Daten stört nicht',
  folgenAusTabellen(tabelle(['|-', '| 5', '| Fünf', '| Original Five', '| 1. Jan. 1999', '| 2. Feb. 2000'])),
  [{ nr: 5, dt: 'Fünf', ead: '2000-02-02' }],
)

// Nummern
gleich('Tabelle: zweite Zahlenzelle ist die Nummer in der Staffel', folgenAusTabellen(tabelle(['|-', '| 142', '| 7', '| Sieben'])), [{ nr: 142, st: 7, dt: 'Sieben' }])
gleich('Tabelle: nur eine Zahlenzelle, kein st', folgenAusTabellen(tabelle(['|-', '| 142', '| Titel'])), [{ nr: 142, dt: 'Titel' }])
gleich('Tabelle: erste Zelle keine Zahl, Zeile fällt weg', folgenAusTabellen(tabelle(['|-', '| Sonderfolge', '| Titel'])), [])
gleich('Tabelle: erste Zelle leer, Zeile fällt weg', folgenAusTabellen(tabelle(['|-', '| ', '| Titel'])), [])
gleich('Tabelle: nur Zahlen, kein Titel, Zeile fällt weg', folgenAusTabellen(tabelle(['|-', '| 1', '| 2'])), [])
gleich('Tabelle: Titelzelle leer, Zeile fällt weg', folgenAusTabellen(tabelle(['|-', '| 5', '| '])), [])
gleich(
  'Tabelle: verworfene Zeile zwischen zwei gültigen reißt nichts ab',
  folgenAusTabellen(tabelle(['|-', '| 1', '| Eins', '|-', '| x', '| Iks', '|-', '| 3', '| Drei'])),
  [{ nr: 1, dt: 'Eins' }, { nr: 3, dt: 'Drei' }],
)
gleich('Tabelle: leere Zeile (|- ohne Zellen) wird übersprungen', folgenAusTabellen(tabelle(['|-', '|-', '| 1', '| Eins'])), [{ nr: 1, dt: 'Eins' }])
gleich('Tabelle: Zeilen in einer Zeile mit ||', folgenAusTabellen(tabelle(['|-', '| 1 || Eins || 1. Jan. 1999 || 2. Feb. 2000'])), [{ nr: 1, dt: 'Eins', ead: '2000-02-02' }])
gleich('Tabelle: Titel mit Verweis und Attributen wird bereinigt', folgenAusTabellen(tabelle(['|-', '| 1', '| style="x"| [[A|Titel]] \'\'eins\'\''])), [{ nr: 1, dt: 'Titel eins' }])
gleich('Tabelle: Titel mit Gleichheitszeichen, aber ohne Attribut-Strich, bleibt ganz', folgenAusTabellen(tabelle(['|-', '| 1', '| a = b'])), [{ nr: 1, dt: 'a = b' }])
gleich('Tabelle: Kopfzeilen-Zellen (!) und Überschrift (|+) in einer Zeile zählen nicht als Zellen', folgenAusTabellen(tabelle(['|-', '|+ Hinweis', '! Kopf', '| 1', '| Eins'])), [{ nr: 1, dt: 'Eins' }])
gleich('Tabelle: Zeilenattribute hinter |- stören nicht', folgenAusTabellen(tabelle(['|- style="background:#eee"', '| 1', '| Eins'])), [{ nr: 1, dt: 'Eins' }])

// rowspan
gleich(
  'Tabelle: rowspan 3 gilt für drei Zeilen, nicht für die vierte',
  folgenAusTabellen(tabelle(['|-', '| rowspan="3"| 10', '| A', '|-', '| B', '|-', '| C', '|-', '| 11', '| D'])),
  [{ nr: 10, dt: 'A' }, { nr: 10, dt: 'B' }, { nr: 10, dt: 'C' }, { nr: 11, dt: 'D' }],
)
gleich(
  'Tabelle: rowspan 2 gilt für zwei Zeilen, die dritte hat ihre eigene Nummer',
  folgenAusTabellen(tabelle(['|-', '| rowspan="2"| 10', '| 1', '| A', '|-', '| 2', '| B', '|-', '| 11', '| 3', '| C'])),
  [{ nr: 10, st: 1, dt: 'A' }, { nr: 10, st: 2, dt: 'B' }, { nr: 11, st: 3, dt: 'C' }],
)
gleich(
  'Tabelle: rowspan ohne Anführungszeichen und in Großschreibung',
  folgenAusTabellen(tabelle(['|-', '| ROWSPAN=2| 10', '| A', '|-', '| B'])),
  [{ nr: 10, dt: 'A' }, { nr: 10, dt: 'B' }],
)
gleich(
  'Tabelle: rowspan 1 und eine Zelle ohne rowspan wirken nicht auf die nächste Zeile',
  folgenAusTabellen(tabelle(['|-', '| rowspan="1"| 10', '| A', '|-', '| 11', '| B'])),
  [{ nr: 10, dt: 'A' }, { nr: 11, dt: 'B' }],
)
gleich(
  'Tabelle: rowspan auf der letzten Zelle (Datum) wird in die Folgezeile am Zeilenende übernommen',
  folgenAusTabellen(tabelle(['|-', '| 1', '| Eins', '| 1. Jan. 1999', '| rowspan="2"| 2. Feb. 2000', '|-', '| 2', '| Zwei', '| 3. Mär. 1999'])),
  [{ nr: 1, dt: 'Eins', ead: '2000-02-02' }, { nr: 2, dt: 'Zwei', ead: '2000-02-02' }],
)
gleich(
  'Tabelle: rowspan in der Titelspalte (zwei Folgen teilen einen Titel)',
  folgenAusTabellen(tabelle(['|-', '| 1', '| rowspan="2"| Doppelfolge', '|-', '| 2'])),
  [{ nr: 1, dt: 'Doppelfolge' }, { nr: 2, dt: 'Doppelfolge' }],
)
gleich(
  'Tabelle: ein offener rowspan der ersten Tabelle gilt nicht in der zweiten',
  folgenAusTabellen([tabelle(['|-', '| rowspan="5"| 1', '| Eins']), tabelle(['|-', '| 2', '| Zwei'])].join('\n\nText dazwischen\n\n')),
  [{ nr: 1, dt: 'Eins' }, { nr: 2, dt: 'Zwei' }],
)

// Tabellen
gleich(
  'Tabelle: ohne Spalte „Deutscher Titel“ wird sie ignoriert',
  folgenAusTabellen(tabelle(['|-', '| 1', '| Eins'], '! Nr. !! Originaltitel')),
  [],
)
gleich(
  'Tabelle: Spaltenname in Kleinbuchstaben genügt',
  folgenAusTabellen(tabelle(['|-', '| 1', '| Eins'], '! Nr. !! deutscher titel')),
  [{ nr: 1, dt: 'Eins' }],
)
gleich(
  'Tabelle: erste Tabelle ignoriert, zweite gelesen, Reihenfolge der Seite',
  folgenAusTabellen([tabelle(['|-', '| 1', '| Eins'], '! Nr. !! Originaltitel'), tabelle(['|-', '| 2', '| Zwei']), tabelle(['|-', '| 3', '| Drei'])].join('\n')),
  [{ nr: 2, dt: 'Zwei' }, { nr: 3, dt: 'Drei' }],
)
gleich(
  'Tabelle: Überschrift „Deutscher Titel“ in der zweiten Kopfzeile (nach zwei |-) wird noch gefunden',
  folgenAusTabellen(['{| class="wikitable"', '! Nr. !! Titel', '|-', '! 1 !! 2', '|-', '! Nr. !! Deutscher Titel', '|-', '| 1', '| Eins', '|}'].join('\n')),
  [{ nr: 1, dt: 'Eins' }],
)
gleich(
  'Tabelle: Überschrift erst nach drei |- gilt nicht mehr (nur die ersten drei Abschnitte werden angesehen)',
  folgenAusTabellen(['{| class="wikitable"', '! Nr.', '|-', '| 1', '|-', '| 2', '|-', '! Deutscher Titel', '|-', '| 1', '| Eins', '|}'].join('\n')),
  [],
)
gleich(
  'Tabelle: „{|“ mitten im Satz ist kein Tabellenanfang',
  folgenAusTabellen('Syntax: {| Deutscher Titel\n|-\n| 1\n| Eins\n|}'),
  [],
)
gleich(
  'Tabelle: Text vor der ersten Tabelle wird nie als Tabelle gelesen',
  folgenAusTabellen(`Deutscher Titel\n|-\n| 1\n| Vortext\n${tabelle(['|-', '| 2', '| Zwei'])}`),
  [{ nr: 2, dt: 'Zwei' }],
)
gleich('Tabelle: leere Tabelle', folgenAusTabellen('{|\n! Deutscher Titel\n|}'), [])
gleich('Tabelle: leerer Text', folgenAusTabellen(''), [])
gleich('Tabelle: Text ohne Tabelle', folgenAusTabellen('Nur Text, Deutscher Titel, 1 | Eins'), [])
gleich('Tabelle: Wikitext-Vorlagen liefern über den Tabellen-Leser nichts', folgenAusTabellen(eintrag(['NR_GES = 1', 'DT = Eins'])), [])
gleich(
  'Tabelle: Tabelle ohne Schlusszeile |} wird bis zum Ende gelesen',
  folgenAusTabellen(['{| class="wikitable"', '! Nr. !! Deutscher Titel', '|-', '| 1', '| Eins'].join('\n')),
  [{ nr: 1, dt: 'Eins' }],
)
gleich(
  'Tabelle: Zeilen nach der Schlusszeile |} gehören nicht mehr zur Tabelle',
  folgenAusTabellen(['{| class="wikitable"', '! Nr. !! Deutscher Titel', '|-', '| 1', '| Eins', '|}', '|-', '| 2', '| Zwei'].join('\n')),
  [{ nr: 1, dt: 'Eins' }],
)

// Erste Datenzeile ohne `|-` hinter dem Kopf (N-238; erfundener Wikitext)
gleich(
  'Tabelle: erste Datenzeile ohne |- hinter dem !-Kopf zählt mit',
  folgenAusTabellen(['{| class="wikitable"', '! Nr.', '! Deutscher Titel', '|1', '|Titel A', '|-', '|2', '|Titel B', '|}'].join('\n')),
  [{ nr: 1, dt: 'Titel A' }, { nr: 2, dt: 'Titel B' }],
)
gleich(
  'Tabelle: mit |- hinter dem Kopf bleiben es dieselben zwei Folgen',
  folgenAusTabellen(['{| class="wikitable"', '! Nr.', '! Deutscher Titel', '|-', '|1', '|Titel A', '|-', '|2', '|Titel B', '|}'].join('\n')),
  [{ nr: 1, dt: 'Titel A' }, { nr: 2, dt: 'Titel B' }],
)
gleich(
  'Tabelle: Überschrift |+ vor dem Kopf und erste Datenzeile ohne |-',
  folgenAusTabellen(['{| class="wikitable"', '|+ Staffel 1', '! Nr. !! Deutscher Titel', '|1', '|Titel A', '|}'].join('\n')),
  [{ nr: 1, dt: 'Titel A' }],
)
gleich(
  'Tabelle: Kopf mit |-Zellen (Super-Wings-Stil) ohne Datenzeile liefert keine Scheinfolge',
  folgenAusTabellen(['{| class="wikitable"', "|'''Folge'''", "|'''deutscher Titel'''", "|'''Laufnummer'''", '|}'].join('\n')),
  [],
)
gleich(
  'Tabelle: Kopf mit |-Zellen ohne Laufnummer-Spalte liefert keine Scheinfolge',
  folgenAusTabellen(['{| class="wikitable"', "|'''Folge'''", "|'''deutscher Titel'''", '|}'].join('\n')),
  [],
)
gleich(
  'Tabelle: Kopf mit |-Zellen (Super-Wings-Stil) und |- danach liest nur die Datenzeilen',
  folgenAusTabellen(['{| class="wikitable"', "|'''Folge'''", "|'''deutscher Titel'''", "|'''Laufnummer'''", '|-', '|1', '|Titel A', '|7', '|}'].join('\n')),
  [{ nr: 7, st: 1, dt: 'Titel A' }],
)
gleich('Tabelle: nur !-Kopf, keine Daten, keine Folge', folgenAusTabellen(['{| class="wikitable"', '! Nr. !! Deutscher Titel', '|}'].join('\n')), [])

if (fehler.length) {
  console.error(`✖ ${fehler.length} Fehler:\n${fehler.map((f) => `  - ${f}`).join('\n')}`)
  process.exit(1)
}
console.log('✔ Wikipedia-Folgenleser: alle Grenzfälle bestanden')
