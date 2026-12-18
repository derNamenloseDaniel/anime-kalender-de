<!-- Fortsetzung von „Wer einen Fehlalarm abstellt, muss sagen, was der Wächter noch fangen soll“ (Teil 4 von 10), Teil 1: wer-einen-fehlalarm-abstellt-muss-sagen-was-der-waechter.md -->
### Die Ladereihenfolge ist keine Staffelnummer — auch nicht in der Meldung

Am Abend desselben Tages, mit Diagnosebericht: Daniel klickte bei Haikyu!! S1,
dann S3, dann S2 an. Der Leser sammelt alle und nummeriert nach Eintreffen — die
11-Folgen-Staffel (Netflix' S3) hieß bei ihm „2". Zwei Folgen:

- **Der Knopf rechnete über alle geladenen Staffeln** und zeigte bei S3 „✓
  E1-26 erledigt". Seit 4.19.5 arbeiten Knopf und Durchlauf nur mit der
  **angezeigten** Staffel (`angezeigteFolgenSetzen()`): Welche das ist, sagen
  die Folgentitel auf der Seite; sonst gilt die zuletzt geladene.
- **Die Meldung zu „Haikyu! Season 3 OVA" ging als S2 E11 raus.** Der Code
  sagte ausdrücklich „Die Staffel der Folge schlägt die des Players" — und die
  Staffel der Folge war die Ladereihenfolge. Jetzt bestimmt `staffelFuerFolge()`
  sie aus der Zuordnung der ganzen geladenen Staffel (Kennungen, Folgenzahl),
  dann aus dem Player, wenn er genau diese Folge zeigt, sonst gar nicht. Die
  falsche Meldung (Id 4396) ist im Briefkasten berichtigt, bevor ein Lauf sie
  einarbeitete.

Und ein Riegel gegen Folgeschäden: Eine Meldung verrät die Staffel ihrer Gruppe
nur, wenn deren Folgenzahl passt. Sonst hätte die eine falsche Meldung die
Gruppe auf Dauer zu Staffel 2 gemacht.

**Die allgemeine Form steht schon weiter oben** („Eine geratene Staffelnummer
ist schlechter als keine", 31.08.2026) — sie galt dem Leser, nicht der Stelle,
die seinen Wert in die Meldung schreibt. Ein Wert, der als unzuverlässig erkannt
ist, wird an **jeder** Stelle entwertet, die ihn liest; `grep` nach dem Feldnamen
findet sie alle.

### Eine Auflösefunktion ist kein Test — sie sagt nie nein

Am 10.09.2026 stand über „Heroes", Staffel 3, Folge 17 der Kasten „Folge 17:
kein Deutsch gefunden". Kein Anime, nicht auf der Prüfliste; Daniel wollte
fernsehen: „wieso ist die extension hier??? fail."

Der Riegel war gebaut und griff nie. `playerAuftragOffen()` fragte
`Boolean(gemeinteReihe())` — und `gemeinteReihe()` **löst auf**, welche Reihe
gemeint ist. Sie hat einen Rückfall (`return stand.reihe`), und ein Rückfall
liefert immer etwas, sonst wäre er keiner. Auf jeder Player-Seite war der Test
damit wahr. Zwanzig Zeilen darüber stand `istGesucht()` und stellte genau die
richtige Frage: Steht die Reihe in `offeneTitel`?

**Die allgemeine Form:** `Boolean(x())` über einer Funktion mit Rückfall ist
fast immer `true`. Prüffrage vor jedem solchen Test: **Unter welcher Bedingung
gibt diese Funktion etwas Falsches zurück?** Fällt keine ein, ist es kein Test,
sondern eine Zeile, die aussieht wie einer.

Und die zweite Lehre ist eine Wiederholung: Es war **derselbe Titel** wie am
30.08.2026 („i am just watching something, there should be no elements from the
extension on screen") — dieselbe Regel, eine zweite Anzeigestelle, die es damals
noch nicht gab. Wer eine Regel aufschreibt, prüft im selben Zug, wo dasselbe
Problem noch existiert; wer eine **neue Anzeige** baut, sucht die Regeln, die für
die alten gelten. `extension/player-nur-mit-auftrag.test.cjs` führt den Fall
jetzt aus, statt ihn zu lesen — eine Textprüfung hätte `Boolean(gemeinteReihe())`
für richtig gehalten, so wie sie am selben Tag einen doppelt vergebenen Feldnamen
für richtig hielt. Die Gegenprobe fällt: mit dem alten Ausdruck reißen drei der
acht Zusicherungen.
