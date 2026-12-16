# Basis-Abweichung, Schreibweisen, Datumsfilter, Mergeable

*Teil des Skills `pruef-technik` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei Bau-Vergleichen, Sammler-Abweisungen und kurz vor dem Prüferurteil.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

- **Basis-Abweichung (Lehre 119, 17.11.2026):** Im Bau-Vergleich gilt jeder geänderte Titel außerhalb des Anlasses als Wirkung des PR, bis ein Vergleich gegen die Merge-Basis das Gegenteil zeigt.
- **Wächter-Muster deckt alle Schreibweisen (Lehre 130, 17.11.2026, PR 4097):** Ein Muster gegen eine Schreibweise deckt alle Varianten derselben Klasse ab (Strichzahl, Leerraum, Verkettung), der Test hat je Variante einen Fall (`file:///` vs. `file://` war unter Windows stumm).

**Wächter über Reihenfolge oder Anwesenheit: jede geordnete Karte ist im Testfall Pflicht (Lehre 166, PR 4384, 20.11.2026):** Eine Prüfung „falls vorhanden“ (`neu < 0` geduldet) lief seit PR 4365 leer durch, weil der Fall keine Neuigkeit hatte; je Karte ein Fall, in dem sie fehlt und der Wächter rot wird.

**Neue Abweisungsregel in einem Sammler (PR 4724, 23.11.2026):** Sie braucht einen Kulissenlauf durch den echten Abrufweg (Fetch-Attrappe, Fälle mit und ohne vorhandenen Befund, über die Nachfrage, Gegenfall knapp innerhalb der Grenze) plus einen Log-Zähler mit Namen; der Unit-Test der Hilfsfunktion allein deckt die Verdrahtung nicht (Mutant `Hilfsfunktion(...)` zu `false` überlebte alle Tests), und ohne Namen im Log bleibt eine falsche Abweisung unsichtbar.

**Neuer optionaler Rückruf-Parameter in einer Warteschlange (PR 4854, 24.11.2026):** Pflichtmutant ist der Fall „Eintrag fehlt“ (`undefined`) mit mindestens zwei solchen Titeln, damit der Vergleich nach dem ersten Sortierschlüssel bis zum Rückruf kommt (Mutant `cache[id] &&` entfernt überlebte mit einem einzelnen Titel).

- **Datums- und Jahresfilter (29.11.2026, PR 5384):** Immer einen Mutanten `>`→`>=` und einen Lauf mit einem Stichtag im Folgejahr fahren; der Akane-Fix wirkte nur bis Neujahr. Mutanten nach Exit-Code lesen, nicht nach Zeichen („✖“ statt „✗“ verdeckte rote Mutanten).
- **Mutanten nie per sed auf Windows-Bash (29.11.2026, PR 5387):** MSYS schreibt ein führendes `/` im Argument zu einem Pfad um, der Mutant landet nicht und der Test bleibt „grün“. Mutanten per Node-Skript (Anker prüfen, sonst `throw`) anwenden oder `MSYS_NO_PATHCONV=1` setzen, und vor dem Lauf belegen, dass der Diff des Mutanten da ist.

**Ausnahmeregel in einer Mängel- oder Befundprüfung (Prüfer PR 5707, 02.12.2026):** Jede neue Regel, die Befunde abnimmt, bekommt den Pflichtfall „Gruppe mit echtem Befund plus Ausnahmegrund“, und der echte Befund bleibt dabei sichtbar. Der Fall läuft durch die Verdrahtung (Kontextbau), nicht nur durch die Regelfunktion. Ohne diesen Fall verschluckte die Regel liste-veraltet die Fälle 13+12+12 und 24+12+12, und drei Mutanten der Verdrahtung blieben grün.

- **`mergeable` unmittelbar vor dem Urteil (Lehre 02.12.2026, PR 5707 R2):** Der Prüfer ruft `gh pr view <PR> --json mergeable` unmittelbar vor dem Posten des Urteils erneut ab; ein Konflikt mit `zug`, der erst nach der Prüfung entstand, macht aus „freigeben“ ein „ändern“.
