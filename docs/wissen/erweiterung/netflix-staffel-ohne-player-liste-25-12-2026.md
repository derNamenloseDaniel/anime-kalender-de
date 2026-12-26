## Netflix: Staffel ohne die Liste des Players (25.12.2026)

**Befund.** Der Player schickte je Staffel die Kennungen ihrer Folgen (`memberapi/release/metadata`, `lesMetadaten` in `leser.js`). Meldungen mit Staffel bei mehreren Staffeln enden Ende Oktober; am 25.12.2026 kamen 547 von 571 Folgen mit `staffel: null`. Eine Änderung bei Netflix ist gefolgert, nicht am Netzverkehr gemessen. Folgen: Staffel 2 überschrieb Staffel 1 (80175351, 81054853, 81397437), und 80135674 schickte 163 Folgen mit der Kennung seiner achten Staffel.

**Sichere Zeichen** (`extension/netflix-staffel-sicher.js`, `akNetflixMeldeZiel`), in dieser Reihenfolge:
1. Folgenkennung in einer Liste mit `ids` (Player oder `anbieterStaffeln`).
2. Frühere Meldung derselben Folgenkennung (`paare` von `?gemeldet=`, `staffelBekannt`). Uneinige Meldungen, eine zweite geladene Gruppe mit derselben Nummer oder eine andere Folgenzahl im Menü heben sie auf.
3. Staffelmenü: Das Auswahlfeld nennt den Eintrag, und auf der Seite stehen nur Folgentitel dieser `seasonId`, zweimal nacheinander. Die Erweiterung wählt dafür vor dem Lauf den Eintrag selbst und stellt die Auswahl danach zurück.

Folgenzahl und Ladereihenfolge bestimmen nie eine Nummer. Die Folgenzahl kann nur widersprechen.

**Netflix wechselt die Beschriftung vor der Liste** (angenommen, nicht gemessen): Die Gruppe, die vor dem Klick zu sehen war, zählt nach dem Klick nicht. War sie die gesuchte, geht es einmal über einen anderen Eintrag.

**Gleiche Folgentitel** (Rainbow High, 81397437: Staffel 2 und 3 mit je „Teil 1“ bis „Teil 5“, 26.12.2026): Neben dem Titel zählt die Beschreibung der Folge (`contextualSynopsis.text`), wenn sie nur in einer Staffel vorkommt. Je Folge zählt ein Treffer.

**Halt mit M7020** heißt bei Netflix: scheinbar in mehr als einem Browser oder Tab. Der Endkasten nennt das jetzt samt Abhilfe; vorher stand dort nur „abgebrochen“.

**Nicht erkannt** (gleiche Folgentitel und Beschreibungen, Staffel mit Namen statt Nummer, Seite zeigt keine Titel): Der Lauf startet nicht, die Leiste sagt „Staffel nicht erkannt, nicht gemeldet“, der Sammeldurchgang stellt den Titel mit diesem Grund zurück und versucht ihn nicht sofort noch einmal.

**Kennung des Titels:** nur, wenn jede Serienstaffel dieselbe trägt oder genau ein Eintrag zur Netflix-Nummer gehört und nicht kürzer ist als die Gruppe. Das gilt nur für Prüflisten in Netflix-Zählung (`laut`).

**Staffelliste:** Ist jeder Menüeintrag einer Gruppe zugeordnet, geht `staffeln` (`seq`, `name`, `folgen`, `erste`) wie früher mit. Ohne sie liest der Bau die Staffel über `data/anbieter-staffeln.json`.

**Worker:** Zwei Einträge der Titelzeile ohne Staffel sind nur bei gleicher Folgenkennung derselbe (`vorgaenger` in `worker/src/titelzeile-format.ts`). Die Id bleibt ohne Migration eindeutig: Einträge derselben Stelle tragen verschiedene Fassungen, gezählt über alle.

**Rechenzeit** (38 Staffeln, 1.140 Folgen): 0,65 ms je Folge, ein Blick auf die Seite 28 ms.

Tests: `netflix-staffel-sicher.test.cjs`, `tools/worker-titelzeile-ohne-staffel.test.ts`. Mutanten: `tools/mutationen/netflix-staffel-sicher.json`.
