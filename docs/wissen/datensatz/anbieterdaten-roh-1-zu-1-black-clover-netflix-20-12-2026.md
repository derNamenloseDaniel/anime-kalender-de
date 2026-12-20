## Anbieterdaten roh 1:1 speichern, danach umwandeln (Black Clover, Netflix 80238012, 20.12.2026)

**Daniels Vorgabe (20.12.2026):** Was der Anbieter meldet, steht unverändert in unserem Datenbestand — auch eine falsche Zählung, auch die eigene Einteilung in Staffeln und Folgen. Wie wir es danach in unser Format umwandeln, ist ein eigener Schritt. So sieht man je Anbieter, welche Lücken fehlen, und kann sie algorithmisch ausrechnen.

**Anlass:** Netflix zählt Black Clover 1–171 ohne 103: Staffel 2 endet bei 102, Staffel 3 beginnt bei 104 „Befreiung aus dem Unglück". Wir zählen 1–170 (103 „Befreiung aus dem Unglück", 154 ↔ Netflix 155, 170 ↔ Netflix 171). Im Repo kam von der Meldung nur `data/anbieter-staffeln.json` an (je Adresse Staffelliste); Netflix-Nummer und Titel je Folge blieben in der Meldungskopie, der Titel nur im Freitext `notiz`. Den Sprung rechnete `data/dub-confirmed.yaml` von Hand um. Die Meldungskopie (`data/cache/meldungskopie/`, verschlüsseltes Artefakt) hatte 168 Zeilen vom 31.08.2026: Es fehlten 51 und 102 (je letzte Folge von Staffel 1 und 2; Ursache offen, siehe unten) und 103 (die gibt es bei Netflix nicht).

**Die drei Schritte:**
1. **Roh** (`data/anbieter-roh.json` noch nicht angelegt, der erste Lauf erzeugt sie, `pipeline/lib/anbieter-roh.ts`): Plattform → Seitenkennung → Staffelliste des Anbieters (`seq`, `name`, `folgen`, `erste`) und je Folge `t` Titel, `sl` Staffelbeschriftung, `s` gemeldete Staffel, `ton` (gemessen/angenommen), `b` Befund, `sp` Tonspuren, `am` Meldedatum, `v` Erweiterungsversion. Gefüllt in `fetch-pruefungen.ts` (jede Gruppe, auch bei gescheiterter Zuordnung) und nachgeholt mit `npm run data:anbieter-roh` (nur Netflix: `?alle=1` führt keine `seiten_kennung`, `sprachen`, `folge`, `ext_version`; Eintrag mit Tonspuren bleibt erhalten; braucht nur `LAUF_TOKEN`, nicht die Meldungskopie; der Bau-Lauf `bestand-bauen.yml` hat das Token). Eine Nummer eine Folge, die jüngere Meldung gewinnt; eine Annahme verdrängt keine Messung desselben Tages.
2. **Umwandeln** (`lib/anbieter-umwandeln.ts`, rein): Titel, der auf beiden Seiten genau einmal steht, verbindet; zwischen zwei Ankern passt die Reihenfolge nur bei gleich vielen Folgen auf beiden Seiten; sonst bleibt es offen. Nie Nummern verrechnen.
3. **Lücken** (`lib/anbieter-luecken.ts`, `npm run data:anbieter-luecken` → `data/anbieter-luecken.json`, noch nicht angelegt): **a** Nummernsprung beim Anbieter ohne fehlende Folge (Black Clover: „Nummernsprung bei 103 (Art a)"), **b** beim Anbieter fehlt eine Folge gegenüber unserer Liste (Eyeshield 21: 36 von 145), **c** beim Anbieter da, aber nicht gemeldet oder nur angenommen (Black Clover: „51, 102 nicht gemeldet (Art c)").

**Offen:** (1) Warum die Erweiterung die letzte Folge je Netflix-Staffel nicht meldete (Version von 31.08.2026; neu messen mit einem Lauf, dann zeigt Art c, ob es weg ist). (2) Der Worker gibt `ext_version` und die Titelspalte bei `?alle=1` nicht heraus; die Version fehlt im Rohbestand, der Titel kommt aus der Notiz. (3) Prime (`prime_folge`), Disney+, ADN, Crunchyroll: Rohfolgen liegen in D1 vor, der Rohbestand nimmt sie über `seiten_kennung` auf, sobald ihre Meldungen `folge_nr` tragen; Prime meldet über `prime_folge`, nicht über `pruefung`, und kommt noch nicht an. (4) Die Anzeige („Fg. 1–154" bei Netflix) ist nicht Teil davon, F175.

**Inventur der Leser (20.12.2026, aus dem Code der Erweiterung gelesen, nicht an den Seiten gemessen):**

| Anbieter | Rohfolge der Erweiterung | Titel | Anbieter-Staffel | Im Rohbestand |
|---|---|---|---|---|
| Netflix | gti, nummer, titel, sprachen, staffelNr, staffelText, Beobachtung, roh | eigenes Feld `titel`; `folge` trägt die videoId | Liste {seq, name, folgen, erste} je Seite | ja |
| Disney+ | gti, nummer, titel, sprachen, staffelNr | `folge` und `titel` | nur Nummer, kein Name, keine Folgenzahl | ja (Titel aus `folge`) |
| ADN | wie Disney+, dazu erschienen, dauerSek, untertitel, staffelText | `folge` und `titel` | Nummer und Text; zählt über Staffeln durch | ja |
| Prime | Meldung in `prime_folge` (nummer, titel, erschienen, dauer_sek, sprachen, untertitel, staffel_text, staffel_nr, roh) | `titel` | Text und Nummer | nein: keine `folge_nr` in `pruefung`; offen |
| Crunchyroll | kein Leser in `extension/` (Sammler, nicht Erweiterung) | – | – | nein |
