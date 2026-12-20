**Entwicklungsstand ist nicht Veröffentlichungsstand — und nur der zweite verdient
Rückwärtskompatibilität:** Ändert sich ein Speicherformat, ein Schlüssel, eine Datenstruktur
oder eine Datei-Ablage, wird **vor** dem ersten Zeichen Migrationscode geprüft: **Hat dieses
alte Format je jemanden außer Daniel erreicht?**

- **Nein** → kein Migrationscode, kein Weiterlesen der alten Fassung, keine Reparaturfunktion.
  Stattdessen **Daniel bitten**, den Eintrag zu löschen, den Speicher zu leeren, hart neu zu
  laden oder die Datei wegzuwerfen. Das ist bei ihm ein Handgriff und hinterlässt keine Zeile
  Code. Der Hinweis gehört mit konkretem Weg in die Antwort, nicht als vage Bitte.
- **Ja** → Migration ist berechtigt, aber **befristet**: Sie bekommt einen Kommentar mit Datum
  und der Bedingung, wann sie wieder verschwindet. Eine Migration, die bei jedem Start für immer
  mitläuft, ist eine Leiche mit Puls.

Dasselbe gilt für Rückfall-Zweige („falls das Feld fehlt …"): Kann der Fall nach der Änderung
gar nicht mehr eintreten, ist der Zweig tot und wird nicht geschrieben.

**Schlanker Code ist kein Stilwunsch, sondern die Arbeitsgrundlage** (Daniel, 14.08.2026):
„verringert wartungsaufwand und erleichtert für dich das coding". Jede Zeile, die einen Zustand
behandelt, den es nicht mehr gibt, wird bei jeder späteren Änderung erneut gelesen, verstanden
und mitgeschleppt.

**Übergabe-Dateien werden aufgeräumt, sobald sie ihren Zweck erfüllt haben:** Was Daniel mir
unter `C:\code\ai\__assets\_shared files user to agent\` ablegt — gespeicherte Seiten,
Auszüge, Bildschirmabzüge, Protokolle — ist Material für **einen** Zweck, nicht für die
Ewigkeit. Ist der Zweck erfüllt (der Selektor steckt im Code, die Zahl steht im Bericht, der
Fehler ist behoben), gehört die Datei weg — ungefragt, in derselben Antwort.

**Beim Empfang sofort verschieben (Daniel, 13.11.2026):** Nennt Daniel eine Datei in Downloads
oder im Übergabeordner, wird sie im ersten Handgriff dorthin verschoben, wo er sie nicht sieht
(Scratchpad der Sitzung; ein Worktree nur für Material ohne Personendaten); Agenten bekommen den
neuen Pfad. Material mit Personendaten (gespeicherte Konto-Seiten, HAR) geht ausschließlich ins
Scratchpad, nie in einen Worktree oder Zweig. Anlass: gespeicherte PayPal-Seiten blieben nach der
Arbeit in Downloads liegen — Daniel: „immer alles aufräumen wenn es zu einer aufgabe gehört und
sich erledigt hat“.

**Prüffrage:** *Würde ich diese Datei noch einmal öffnen, um etwas herauszufinden, das nirgends
sonst steht?*

- **Nein** → löschen. Das ist der Normalfall. Was daraus gelernt wurde, steht längst als
  Kommentar im Code, in `status.md` oder in `ai_agent_learnings.md`.
- **Ja** → **verschieben**, nicht liegen lassen: dauerhafte Notizen nach `C:\code\ai\__assets\notes\`,
  projektbezogenes Material in den Projektordner, Werkzeuge nach `C:\code\ai\__assets\tools\`. Mit
  sprechendem Namen, damit später erkennbar ist, wofür es aufgehoben wurde.

Gemeint ist der Ordner **samt seiner Unterordner** — was Daniel dort ablegt, landet mal direkt darin, mal eine Ebene tiefer. Der Ordner ist ein Briefkasten, kein Archiv. Bleibt alles liegen, weiß beim nächsten Mal
niemand mehr, welche der zwölf Dateien noch gebraucht wird — und die Antwort darauf kostet mehr
Zeit als das Löschen gekostet hätte.

**Wissen veraltet nie — und das hat Vorrang vor allem Übrigen:** Wer etwas ändert, führt **im
selben Zug** nach, was es beschreibt. Nicht später, nicht in einer Aufräumrunde: Die findet nie
statt, und bis dahin steht die falsche Auskunft da. Betroffen ist **jeder** Bestand, auf dem
Arbeit aufbaut — `status.md`, die Learnings, der Werkzeugkasten, Skills und Regeln, `CLAUDE.md`,
das Memory, erzeugte Prüflisten, Kommentare im Code.

Zwei Griffe machen den Unterschied: **Vor jedem Vorlegen** einer Aufgabe oder Zahl an der Stelle
nachsehen, die es wissen muss — die Liste zu zitieren ist keine Prüfung, sie ist genau das, was
veraltet sein kann. Und **jede Zahl trägt ihr Datum**; ohne wird sie zur Zeitbombe. Erledigtes
wird gestrichen, nicht stehen gelassen; Widerlegtes umgeschrieben und begründet, nie gelöscht.
