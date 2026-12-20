### pruefer: Kennung K9o

- [P82] **K9o Basisvergleich in der Kette belegen (04.11.2026, 2779):** Ein Wächter mit Basisvergleich (Grenze darf nur sinken) gilt erst, wenn das CI-Log von Kette – Logik 1 und Kette – Logik 2 „Basisvergleich ja“ zeigt; „entfällt“ (flacher Checkout ohne `origin/main`) ist eine Auflage, auch wenn der Prozesstest lokal grün ist.

### pruefer: Kennung K9p

- [P83] **K9p Gestrichene Einträge suchen (05.11.2026, 2909):** Streicht ein PR Einträge aus einer Altfall-, Ausnahme- oder Ratschenliste, jede gestrichene Kennung mit `git grep` im ganzen Repo suchen — Lauf-Tests nutzen echte Altfälle als Fixture und werden rot; ein Urteil vor grüner „Kette – Logik“ ist vorläufig.

### pruefer: Kennung K9q

- [P84] **K9q Rot lesen, nicht melden (05.11.2026, 2925):** Ursache jedes roten Teiljobs mit `gh run view <lauf> --log-failed | grep -E "✗|error"` lesen und im Urteil nennen — „Ursache nicht lesbar“ ist kein Befund. `check:workflows` zählt jedes `'data/…'`-Literal in einer schreibenden Pipeline-Datei (auch Tests) als Lauf-Ausgabe: Testpfade mit `join(w, 'data', …)`.

### pruefer: Kennung K12

- [P86.1] **Fenster:** Startet der Code Prozesse unter Windows, belegt `tasklist /V` (Fenstertitel „Nicht zutreffend“) aus einem Elternprozess ohne Konsole, dass kein Fenster aufgeht — Daniel sieht jedes (18.10.2026).
- [P86.2] **K12 Daten:** Zeitreihen aus PR-Kommentaren (Urteile, Runden) brauchen den Fall „gleicher Kopf zweimal“ (erst „aendern“, dann „ok“ ohne neuen Commit) im Test und am Bestand (3932, 15.11.2026: nur über 97 PRs sichtbar).
- [P86.3] Zeitreihen aus `crunchyroll-dub.json` nur über Lesungen mit `katalog: de` bilden; leer und `us` zählen nicht als Deutsch-Nein (09.11.2026).
- [P86.4] Leitet Code aus einem Einzelwert einer Fremdquelle (`vde` an einer Folge) ein Ja für eine ganze Gruppe (Staffel, Serie) ab, verlangt der Prüfer den Fall „1 von N“ und die Zählung der Gegenstimmen im Archiv (Demon Slave, 09.11.2026: 1 von 12 machte „1× deutsch“); neue Zuordnungen in einer Bilanz: je neuem Ziel Stichproben inhaltlich abgleichen (Folgentitel, gehört die Adresse einem anderen Eintrag, z.
- [P86.5] B.
- [P86.6] Cartoon?), nicht nur zählen — drei zufällig gleiche Titel sind kein Beleg (18.10.2026); Toleranzen zählen und jeden Fall prüfen; Zuordnung über Datum/Titel: zählt die Schwelle verschiedene Ziele, Gegenbeispiel bauen; Filter auf Text: Kandidaten des echten Falls zählen; Positionszuordnung ganz gegen die Anbieterliste; ändert ein PR Datenwerte im Bestand (Urteile, Wege), `check:bestand` gegen den neuen Bau fahren — Zählungen über Listen, die durch Urteile schrumpfen, werden sonst erst nach dem Merge rot (1590 → main rot 15:44); jede Zusicherung „Urteil ⇒ Weg“ auf der feinsten Ebene des Urteils messen (Titel × Anbieter × Adresse), nie nur je Titel, und die Klasse mit Zahl nennen (Stufe 5 zu 1590: die Kette prüfte „Weg vorhanden“ nur je Titel); ein Weg mit `dub: true` zeigt auf die Adresse einer Ja-Zeile, Abo/Kanal aus der Notiz abgleichen (Prüfer 1590); ein „gleichwertig“ des Bauers nur mit einem Datenfall der verschmolzenen Zeilenform annehmen; „fehlt in der Antwort“ ≠ „widerlegt“ (Sichtbarkeit und Grenze für Erhaltenes); als „nicht abgerufen“ genannte Quelle selbst abrufen; „Jüngstes je X“ an der echten Reichweite messen; geteilter Speicher: zwei Schreiber, drei Einträge, Fremdeintrag nie überschrieben; Wahrheitswert „unbekannt“ umgestellt: Seiteneffekte „erst unbekannt, dann wahr“; Prime-Kanal-Ausnahmen `url` und `seite`; Adressen und Links: Pflichtfall mit negativer Cartoon-Kennung je Erzeuger.
- [P86.7] Vergleicht Code Anbieter (`platform ===`), zählt ein Prime-Kanal mit eigenem Anbieter (`anbieterDesKanals`: Crunchyroll, ADN) als dieser Anbieter — Datenfall Prime-Kanal verlangen (Zweitanbieter-Marke „zuerst bei Prime“ an Crunchyroll, 2056, 25.10.2026).

### pruefer: Kennung K2e

- [P139] **K2e Handbeleg-Block zu Titel mit Lücken (Lehre 128, 17.11.2026, PR 4096):** Wer einen Block zu einem Titel mit Lücken-Bereichen ergänzt, hält die Ausgabe von `ladeHandbelege()` bzw. `dubRanges` in `titles.json` vorher gegen nachher (One Piece: Folge 492 wurde deutsch).
