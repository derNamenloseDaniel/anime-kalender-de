# Nicht anhalten, solange Grünes offen ist — Wann Anhalten gerechtfertigt ist, Berichten, Anlässe

Teil 3 von 3 des Skills `bis-nichts-mehr-offen-ist`; Einstieg: [SKILL.md](SKILL.md).

## Was trotzdem ein Anhalten rechtfertigt

Kurz und abschließend:

- **Eine echte Entscheidung von Daniel steht aus**, und jede Annahme würde die Arbeit unbrauchbar
  machen, wenn sie falsch ist. Dann wird über `AskUserQuestion` gefragt — im selben Zug, nicht
  als Ankündigung.
- **Ein Rückfragegrund greift** (Geld, Außenwirkung, Server, schwer Umkehrbares, Rechtsgrauzone).
- **Alles Grüne ist erledigt.** Der Normalfall des Anhaltens.

Nicht ausreichend als Grund: „Das war ein guter Zwischenstand", „der Commit sitzt", „das nächste
Stück ist größer", „ich frage lieber vorher, ob es gewünscht ist" bei etwas, das schon auf der
Liste steht.

### Umfang ist kein Rückfragegrund — Unklarheit ist einer

Der häufigste Fehlgriff ist nicht die erfundene Frage, sondern die **echte Erkenntnis, die zur
Frage umgedeutet wird, weil sie viel bewegt**. Eine große Zahl betroffener Datensätze fühlt sich
an wie ein Anlass zur Rückversicherung. Sie ist keiner: Ob eine Angabe falsch ist, entscheidet
der Befund, nicht wie oft sie falsch ist.

**Prüffrage, wenn der Reiz zur Rückfrage aufkommt:** *Könnte Daniel sinnvoll „nein, lass es
falsch" antworten?* Wenn nicht, ist es keine Entscheidung, sondern Arbeit.

Real am 23.08.2026: Im Datensatz standen 419 Verweise als „Kaufen oder leihen", die die eigene
Quelle (aniSearch) im Abschnitt „Streams" führt. Die Ursache war ein fehlender Eintrag in einer
Zuordnungstabelle — eine Zeile. Statt sie zu setzen, stand im Bericht „Das ist eine Entscheidung
für dich (419 Verweise)". Daniels Antwort: „du siehst eindeutig das problem und die lösung und
brauchst mich noch für die entscheidung? ist es nicht offensichtlich?" Der Fix stellte 360
Verweise richtig, die bis dahin so aussahen, als müsste man sie kaufen.

**Was der Umfang wirklich verlangt**, ist nicht eine Frage, sondern Sorgfalt: vorher messen,
nachher gegenmessen, das Ergebnis im Commit beziffern. Wer beides tut, braucht die Rückfrage
nicht — und wer sie stellt, hat die Messung meist noch gar nicht gemacht.

**Die Ausnahme bleibt echt:** Bewegt eine Änderung viel **und** ist der richtige Zielzustand
strittig — zwei vertretbare Auslegungen, unterschiedliche Folgen —, dann ist es eine Frage.
Der Unterschied liegt in der Strittigkeit, nie in der Menge.

## Berichten, ohne aufzuhören

Ein Zwischenbericht ist erlaubt und oft gut — aber er ist **kein Ende der Antwort**. Erst
weiterarbeiten, dann in derselben Antwort zusammenfassen. `stand.md` zeigt dann, was
wirklich noch offen ist; in aller Regel ist nichts Erledigbares mehr offen.

## Der Anlass

Am 15.08.2026 lagen nach einem Commit drei grüne Punkte auf der Liste — ANN-Anbindung
(ausdrücklich freigegeben), Sprechrollen in der Oberfläche zeigen, Designplan bauen. Statt sie
abzuarbeiten, endete die Antwort mit einer Zusammenfassung und der Frage, ob die ANN-Anbindung
als nächstes gebaut werden soll. Alle drei waren machbar, alle drei standen bereits auf der
Liste, keiner brauchte eine Auskunft von außen.

## Anlässe, aus der Regel verschoben (18.09.2026)

Wortgleich aus `.claude/rules/`, damit die immer geladene Regel kurz bleibt.

<!-- aus 20-arbeitsweise.md -->
**Der Satz „als nächstes mache ich X" ist ein Abbruch, kein Plan.** Zweimal am
01.09.2026 hintereinander passiert: Erst „Ich arbeite jetzt am grünen Todo
weiter." und Antwortende; dann „**Als nächstes:** Der Hintergrund-Durchlauf" und
Antwortende. Daniels Rückmeldung beide Male: „du sagst du arbeitest weiter aber
hast dich selbst gestoppt", „du hast dich schon wieder selbst gestoppt obwohl du
weiterarbeiten wolltest."

<!-- aus 20-arbeitsweise.md -->
Der Fehlgriff ist eigener Art und deshalb hier eigens genannt: Die **Ankündigung
fühlt sich an wie Fortschritt** und ersetzt ihn. Sie beschreibt genau die Arbeit,
die man gerade nicht macht, und sie klingt dabei tatkräftig — anders als ein
schlichtes Aufhören, das man sich selbst nicht durchgehen ließe.
