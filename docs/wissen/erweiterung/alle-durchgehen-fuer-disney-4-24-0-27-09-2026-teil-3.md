<!-- Fortsetzung von „„▶ alle durchgehen" für Disney+ (4.24.0, 27.09.2026)“ (Teil 3 von 3), Teil 1: alle-durchgehen-fuer-disney-4-24-0-27-09-2026.md -->
### Nachtrag 4.24.7 (29.09.2026): Fertig heißt „nicht mehr auf der Prüfliste"

Daniels zweiter Netflix-Bericht: Der Durchgang lief über Chihiro, My Hero Academia und The Dangers
in My Heart, meldete MHA „25" und Dangers „12" — den **lokalen Abhakstand**, nicht das Ergebnis —
und hakte alle drei ab. Danach stand `durchgang.laeuft: false`, obwohl zwei Titel offen blieben.

Zwei Riegel:
- **Eine Wiedervorlage wird abgearbeitet.** `gruppeOffen()` verglich je Folge mit
  `MELDUNGEN`/`DURCHLAUF.gemeldet` und hielt MHA/Dangers damit für erledigt; jetzt gilt eine
  Wiedervorlage (`zustand: 'erneut'`) als offen und läuft.
- **Fertig kommt aus der Prüfliste.** Vor dem Abhaken holt der Durchgang `?stand` (`standHolen()`)
  und prüft `fertig()`. Bleibt der Titel offen, bekommt er einen zweiten Anlauf; danach wird er
  übersprungen und der Versuch mitgezählt (`selbstVersuche`, `SELBST_VERSUCHE`). So gibt es weder
  ein vorzeitiges „fertig" noch eine Schleife. `netflix-durchgang-fertig.test.cjs`.

**Weiter offen:** Chihiros Film-Lauf startet (4.24.6) und meldet trotzdem **0** —
`durchlaufStarten` kommt auf der Filmseite zu keiner Meldung. Dafür braucht es einen Bericht, der
**auf der Chihiro-Seite** gezogen wird (die `leser`-Felder des vorliegenden Berichts gehören zur
Dangers-Seite).

### Nachtrag 4.24.9 (30.09.2026): Eine Staffel läuft nicht zweimal

Daniels Durchgangsbericht zeigte jede Staffel **zweimal**: erst meldend, dann leer. Ursache war der
Riegel „Ein Lauf ohne neue Meldung macht die Staffel fertig" — eine Staffel, die etwas meldete, galt
damit **nicht** als geprüft und lief im nächsten Takt noch einmal. Das kostete eine doppelte
Wiedergabe und ließ den Zähler überlaufen („18/14": 14 Prüfungen geplant, die Wiederholungen kamen
dazu). Jetzt ist jede Staffel nach einem Lauf durch; bleibt der **Titel** laut Prüfliste offen,
greift der zweite Anlauf über `selbstVersuche` (4.24.7). `netflix-durchgang-fertig.test.cjs`.

### Nachtrag 4.24.8 (29.09.2026): Bericht und Ruhemodus stehen immer im Kasten

Daniel: „wo ist bericht laden button?" — Auf einem Titel, den die Erweiterung als „✓ fertig" führt,
fehlte die Debug-Leiste. `netflixDebugZeile()` hing an der Melde-Leiste des Durchlaufs, und die
entsteht nur, wenn es etwas zu melden gibt. Beim Film-Lauf (Chihiro) brauchte er den Bericht aber
gerade auf dieser Seite. Die Zeile wird jetzt mit dem Übersichtsknopf gezeichnet (`netflixKasten()`)
und ist damit immer da.
