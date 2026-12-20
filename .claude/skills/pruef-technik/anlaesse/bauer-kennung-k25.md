### bauer: Kennung K25

- [B98] **K25 Zusage im Docstring (2631, 01.11.2026):** Jede Zusage im Kopfkommentar („nie hart rot“, „wählt den aktuellen Kopf“) bekommt einen Attrappe-Test, der sie bricht, sonst ist sie ungeprüft; Listen-Attrappen tragen immer mehrere Einträge mit verschiedenen Schlüsseln (head_sha), damit eine falsche Wahl rot wird.

### bauer: Kennung K26

- [B99] **K26 Umfang vor dem Edit (2634, 01.11.2026):** Vor einer Ergänzung an einer Funktion nahe 80 Zeilen zuerst `node tools/umfang-pruefen.mjs --liste` lesen und Neues gleich in eine eigene Funktion legen — sonst stoppt erst der Hook nach dem Edit.

### bauer: Kennung K27

- [B100] **K27 Restliste ist kein Ergebnis (Daniel, 01.11.2026 20:46):** Was die automatische Zuordnung nicht schafft, ordnest du im selben PR von Hand zu (mit Beleg je Fall in `data/…`); „Restliste im Bericht“ allein gilt als unerledigt. Was du nicht schaffst, mit Zahl und Grund melden, dazu eine Ratsche „offen darf nur sinken“.

### bauer: Kennung K28

- [B101] **K28 Domain-Entscheidungen vor Abrufcode (2633, 01.11.2026):** Bevor Code eine Domain abruft oder auf eine Abrufliste setzt, `grep -n <domain> docs/wissen/quellen.md` lesen — dort stehen Sperren und Entscheidungen (Netflix-Serien nie, fernsehserien.de nie, aniSearch-Seiten nie); Runde 1 von 2633 rief netflix.com ab.

### bauer: Kennung K29

- [B102] **K29 Doppelte Arbeit vor dem ersten Edit ausschließen (2586, 01.11.2026):** `gh pr list --state all --search "<Hauptdatei>"` und `git log origin/main -S<Kernfunktion>` auf die Wirkung lesen, nicht nur auf den Namen; 2586 baute dieselbe Lücke wie 2627 parallel, der Produktivcode entfiel ganz.

### bauer: Kennung K31

- [B103] **K31 Neues Feld an der Kachel (2792, 03.11.2026):** Vor dem Edit die Abzugslisten der Kachel-Datei (`STREAM_OHNE`, `TITEL_OHNE`) greppen — sonst ist der Kachel-Datei-Wächter rot und eine Kettenrunde verloren.

### bauer: Kennung K30

- [B104] **K30 Zählzeile braucht einen Abgriff (2549, 2586; 01.11.2026):** Gibt eine neue oder getestete Funktion eine Zahl zurück, die im Bau-Log landet, erwartet ein Test genau diese Zahl (auch was nicht mitzählt); sonst überleben `n++ → n+=0`-Mutanten (Skill pruef-technik).

### bauer: Kennung K32

- [B105] **K32 Selbst eingeführte Regel gilt für den eigenen PR (2796, 03.11.2026):** Bringt der PR eine Prüferregel mit (z. B. K5h), erfüllt sein Test sie schon: die gemessene Ursache wird im Test nachgestellt, der Mutant mit dem alten Weg ist rot.

### bauer: Kennung K33

- [B106] **K33 Panel- und Zeitfix mit fester Uhr am Starttag-Abend (2814, 04.11.2026):** Fehler, die nur am Starttag wirken, verschwinden nach Mitternacht von selbst; den Schnellweg deshalb mit der Uhr auf dem Abend des Starttags gegen die echten Datensätze fahren. Kasten-Renderfälle übergeben die `stream`-Pille mit Marker und haben eine Kontrolle, in der sie fehlt. „Mutant unerreichbar“ gilt erst nach Suche im Bestand samt künftiger Termine anderer Wege (Disc, Prime, CR); sonst Testfall schreiben (2814 R2).

### bauer: Kennung K34

- [B107] **K34 Zentralen Helfer ändern = Aufruferliste (2814, 04.11.2026):** Wer die Bedeutung eines geteilten Helfers ändert (`istErschienen`, `shared/logic.ts`, `shared/time.ts`), nennt im PR jeden Aufrufer samt Wirkung, Worker/Push zuerst; Attrappen in Tests sehen die Änderung nicht. Indirekte Aufrufer mechanisch finden und deren Wächter lokal fahren: `grep -rln "<Funktion>" pipeline/lib shared`, dann `grep -rln "<Lib>" pipeline/check-*` (3941, 15.11.2026: `check-cr-block-zaehlung.ts` hing über `cr-katalog-schaetzung.ts` an `istErschienen` und fiel erst in der Kette auf). Gestapelte PRs zielen auf `main`, nie auf den Umbau-Zweig: `pr-pruefung.yml` läuft nur für `main` und `zug`, sonst gibt es keine Kette.

### bauer: Kennung K34b

- [B108] **K34b Neuer schreibender Aufruf = Aufrufer greppen (Lehre 131, 17.11.2026, PR 4104):** Bekommt ein Werkzeug einen neuen schreibenden Aufruf, sucht der Bauer vor dem Bau alle Aufrufer per grep und prüft je Aufrufer, ob Trockenlauf (z. B. `ghLesend`), Riegel und Zähler den neuen Aufruf sehen (`update-branch` in pr-nachrechnen hätte im Trockenlauf echt geschrieben).
