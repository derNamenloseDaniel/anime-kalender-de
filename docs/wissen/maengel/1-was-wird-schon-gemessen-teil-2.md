<!-- Fortsetzung von „1. Was wird schon gemessen?“ (Teil 2 von 2), Teil 1: 1-was-wird-schon-gemessen.md -->
### D. Ausgelassen, entfernt, widerlegt, verpasst

| Datei | Inhalt | Wert 16.11. | Leser |
|---|---|---|---|
| `data/termine-ausgelassen.json` | CR-Termine, die der Bau bewusst nicht erzeugt | 276 (228 Blöcke ≠ Titel, 44 Folgenzahl geht nicht auf, 4 deutscher Termin vor japanischem) | Bau, Wachen; keine Seite |
| `data/verweise-entfernt.json` | entfernte Streaming-Verweise mit Grund | 852 (Crunchyroll 694, ADN 50, Prime 58, Netflix 26, YouTube 21) | Bau-Gedächtnis, Delta-Wache |
| `data/termine-verpasst.json` | verspätet erschienene Termine | 16 | Bau, Recherche-Workflow |
| `data/widerlegte-termine.json` | von Hand widerlegt | 1 | Bau |
| `data/beleg-fehlschlaege.json` | gescheiterte Belegabrufe | 16 Adressen | `belege-lesen.ts`, sonst niemand |
| `data/crunchyroll-offene.json` | offene/tote CR-Verweise | 67 | Bau, `check-cr-ja-deckung` |

### E. Prüflisten und Offen-Listen

| Stelle | Inhalt | Wert | je Titel | Leser |
|---|---|---|---|---|
| `public/data/pruefstand.json` | Erweiterungs-Prüfstand je Anbieter | Amazon 1.009 gesamt/31 offen/2 ohne Seite; Netflix 934/163 offen; Disney+ 340/157 offen | je Anbieter | Browser-Erweiterung, Workflow; nicht die Webseite |
| `public/data/pruefliste-stand.json` | nur Prüfsumme der Amazon-Liste | 1 Hash | nein | Erweiterung |
| `data/luecken-titel.json` | fehlende Felder (titleDe, Jahr, Cover, MAL, Beschreibung) | Hauptbestand 166 Titel (77/6/2/76/23); Katalog 14.018; aniSearch-Zeilen 2.346 | ja | **niemand** (nur Gegenprobe der Handlisten) |
| `npm run data:lueckenlisten` | je Panel-Feld eine Liste (Cover, Banner, Titel, Handlung, Studio, Jahr, Folgenzahl, Weg, Beleg; Sprecher, Trailer, FSK, Wertung) | schreibt nach `daniel-zum-abarbeiten/` (nicht im Repo), in keinem Workflow | ja | nur Daniel manuell |
| `data/cover-luecken.json` | Titel ohne Cover samt Grund | 100 (93 ohne Adresse, 6 NSFW, 1 nicht gefunden) | ja | Bau, Wache (nur Warnung bei neuen) |
| `data/folgentitel-offen.json` | Folgentitel ohne erlaubte Quelle | 67 Titel | ja | Wächter `folgentitel-luecke` |
| `data/pillen-luecken.json`, `suchadressen-offen.json` | Haken ohne Folgenzahl / Prime nur Suchadresse | 2 / 0 | ja | Erweiterungs-Prüfliste |
| `data/adn-anisearch-offen.json`, `adn-offen-seit.json` | ADN-Serien ohne aniSearch-Zuordnung | 21 | ja | Wache (warnt nur bei `titelliste-fehlt`: 0) |
| `data/anisearch-offen.json` | aniSearch ohne eindeutige Zuordnung | 3.075 (1.122 ohne MAL) | ja | Zuordnungslauf; keine Seite |
| `data/dub-pruefliste-zurueckgestellt.md` | zurückgestellte Prüfzeilen | 18 | ja | niemand (Archiv) |
| `public/data/ohne-synchro.json` (+`-namen`) | Titel ohne belegte Synchro (Katalog, Schalter) | 17.769 | ja | Webseite |
| `data/*-pruefliste.json` | Reihen 163, Dubletten 4, Cartoon-Staffeln 348, CR-Teilseiten 116, Prime-Teilseiten 16 | — | ja | je `check-*-bestand` |

### F. Lücken der Messung (belegt)

1. `ohneDeutschenNamen`, `serienOhneFolgenzahl`, `ohneSprachurteil`, `ohneVerweis` haben keinen Leser außer `check-qualitaet.ts` und dem Verlauf. `ohneVerweis` zählt nur `streams` (1.208) statt Streaming-Weg (990).
2. `luecken-titel.json` und die Panel-Feld-Listen haben keinen Leser (Handlung fehlt bei 23 Titeln ohne jede Ratsche).
3. Bau-`warn()`-Zeilen aus `pruefung.ts`/`10-termine.ts` erreichen weder `DATEN_WARNUNG` noch einen Workflow.
4. „Sprache offen" je Weg wird nirgends als Mangelzahl fortgeschrieben (`ohneUrteil` 322 nur in `bestand-historie.jsonl`).
5. Nicht verifiziert: 56 von 107 Bestandsskripten nicht gelaufen (Heuristik aus Quelltext), `check:logic` (737 Zeilen) nicht ausgewertet.
