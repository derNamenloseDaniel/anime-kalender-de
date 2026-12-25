## Netflix: Eine Tonspur zählt nur für ihre eigene Folge (25.12.2026)

**Befund.** Seit dem 18.12.2026 (4.32.275, ruhende Takte) schwieg `leser.js` im verdeckten Tab, sobald kein Sammeldurchgang lief. „N Folgen prüfen“ von Hand lief trotzdem weiter und nahm den letzten Stand, ohne zu fragen, zu welcher Folge er gehört. Nachgestellt mit den echten Skripten (sechs Folgen, 1 bis 3 deutsch): Tabwechsel in der letzten Folge meldete alle sechs als „kein Deutsch“, Tabwechsel in der ersten Folge 1 bis 5 als deutsch. Am echten Player nicht gemessen.

**Regel** (`extension/netflix-nachricht.js`):
- Der Leser schickt zu den Spuren `spurenFuer`, die Kennung aus `/watch/<Kennung>`. `akNetflixSpurenZu(stand, folge)` gibt sie nur für diese Folge heraus, sonst `null`: „ohne Tonspur“, die Folge bleibt offen. Die Grenzsuche bricht dann ab und fällt auf den alten Weg zurück.
- Vor jeder Folge verwirft `akNetflixSpurenLeeren` die alten Spuren.
- Ein Film trägt die Kennung der Titelseite; Netflix darf sie umleiten, deshalb zählt dort jede nach dem Öffnen gelesene Spur.

**Falle:** `stand.folge` taugt nicht zum Vergleich. `folgeUndStaffel()` überschreibt das Feld in der Nachricht mit `null`, solange der Player keine Titelzeile zeigt.

**Handlauf verdeckt.** `akHandlauf(lauf)` (`sichtbarer-takt.js`) setzt `data-ak-handlauf` an `<html>`, solange der Lauf dauert, vom Klick bis zum Ende aller Staffeln. Leser und Adresswache fragen `akHandlaufDa()` und ruhen so lange nicht. Der Merker `ak-netflix-lauf` ist absichtlich nicht dabei: Er schaltet den Player stumm, gilt sechs Stunden, und `melder.js` startet nach einem Neuladen daraus den Sammeldurchgang. Die Marke an `<html>` verschwindet mit der Seite.

**Nicht belegt:**
- Chromes Drosselung verdeckter Tabs macht den Lauf langsamer; wie viel, ist nicht gemessen.
- Ob Netflix die Player-Sitzung der vorigen Folge im verdeckten Tab rechtzeitig schließt. `netflixSpuren()` liest die erste Sitzung; bliebe die alte stehen, trüge sie die neue Adresse. Prüfbar wäre das an der Sitzungskennung.

**Andere Anbieter:** nicht betroffen. ADN liest Sprache und Folge aus demselben Video-Eintrag (`adn-leser.js`, `zeile`), Disney+ fragt je `playbackId` und ordnet die Antwort über `antwortFuer` zu (`disney-leser.js`, `disney.js`), Prime bindet Folgen an die Adresse (`amazon-leser.js`, `gleicheSeite`; `amazon.js`, `standAnAntwortBinden`).

Test: `extension/netflix-verdeckter-tab.test.cjs`; `extension/test-netflix-zwei-welten.cjs` stellt Seitenwelt und Isolated World samt falscher Uhr und verdecktem Tab nach. Mutanten: `tools/mutationen/netflix-tonspur-folge.json`.
