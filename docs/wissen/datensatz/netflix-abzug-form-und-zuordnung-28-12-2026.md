## Netflix-Abzug: Form und Zuordnung (28.12.2026, Issue 8582)

Die Erweiterung sammelt, der Worker legt ab, der Bau ordnet zu. Eine unklare Staffel hält nichts mehr an.

**Senden** (PR 2): `POST /pruefung` mit Token, einzeln oder im Stapel. Typ und Prüfung: `shared/netflix-abzug.ts`.

```json
{ "plattform": "netflix", "url": "https://www.netflix.com/title/80227705",
  "abzug": { "form": 1, "reihe": "80227705", "serientitel": "Pettersson und Findus", "titelId": null, "staffel": null,
    "menue": [{ "pos": 1, "text": "Pettersson und Findus, Staffel 1  (13 Folgen)", "folgen": 13 }], "menueLaenge": 2,
    "staffeln": [{ "seasonId": "80227706", "ueberschrift": "Pettersson und Findus, Staffel 1",
      "folgen": [{ "id": "80227707", "nr": 1, "titel": "…", "text": "Beschreibung", "sek": 660, "vorhanden": "ja",
        "sprachen": ["de|Deutsch"], "ton": "gemessen", "felder": {} }] }],
    "version": "4.40.0" } }
```

- Pflicht: `form` 1, `menue` (leer erlaubt), je Staffel `seasonId` (nie doppelt) und mindestens eine Folge, je Folge `id` (`videoId`). Alles andere darf `null` sein; ein Mangel gibt 400 mit Grund.
- `menueLaenge`: Einträge im Menü, 0 ohne Menü. `ton`: `gemessen`, `angenommen` oder `null` (dann auch `sprachen` `null`). `vorhanden: "nein"` = gesperrt.
- `titelId` nur aus dem Auftrag: sagt die Reihe, nie die Staffel. Filme melden weiter wie bisher.
- Große Titel dürfen in mehreren Abzügen kommen (je einige `staffeln`, immer das ganze Menü). Der Worker legt je `seasonId` zusammen; eine kürzere Ladung löscht keine Folge und keinen Ton.
- Antwort `{ ok, abzug }`, bei gleichem Inhalt `unveraendert`. 503 = wiederholen.

**Ablage ohne Migration** (`worker/src/netflix-abzug.ts`): eine Zeile in `titel_zeile`, Schlüssel `netflix-abzug:<Kennung>`, Feld `a`. Die Sicht liest nur `f`, darum ändert sich an den alten Meldungen nichts. Über 1,9 MB entfallen `text` und `felder` (`gekuerzt`). `prime_folge` taugt nicht: Netflix liegt seit 14.10.2026 in `titel_zeile`, und die verwirft `roh`.

**D1, geschriebene Zeilen** (26 Folgen, workerd, `SZENARIO=netflix-abzug tools/worker-schreibzeilen-messen.ts`, mit Tageszähler): einzelne Meldungen 7, unverändert 3; Abzug 3, geändert 2, unverändert 1.

**Prüfliste:** Ein vollständiger Abzug samt Ton deckt sein Ziel (`pruefung-gedeckt.ts`), auch bei offener Staffel. „Auf Deutsch“ wird der Titel erst durch die Zuordnung. `?gemeldet=` kennt den Abzug nicht.

**Bau** (`pipeline/fetch-netflix-abzug.ts`): holt `?abzug=1&seit=…`, hält alle Abzüge ohne Beschreibung in `data/netflix-abzug.json` (noch nicht angelegt, der erste Lauf tut es), rechnet jedes Mal alle neu. Ergebnis: Einträge `…/title/<Kennung>#abzug-<Titel>` in `data/prime-zugeordnet.json`, jedes Urteil mit Grund in `data/netflix-abzug-zuordnung.json` (noch nicht angelegt; liest `check-netflix-abzug-bestand.ts`).

**Zeichen** (`netflix-abzug-zuordnen.ts`), bei Widerspruch offen:
1. Folgentitel: mindestens zwei eindeutige Treffer, 80 % in derselben Staffel.
2. Beschriftung: Nummer aus Überschrift oder Menü, nur wenn jede Nummer des Menüs bei uns dieselbe Folgenzahl hat; Teile zählen zusammen.
3. Position mit Folgenzahl: nur, wenn das ganze Menü unseren Serien nach Erstausstrahlung gleicht.

2 und 3 wählen nur Titel an dieser Adresse: „Four Knights of the Apocalypse“ (81562396) hätte sonst Staffel 1 der „Seven Deadly Sins“ bekommen (beide 24 Folgen).

**Aufteilung** (31.12.2026, `teileAuf`): Eine Netflix-Staffel über mehrere unserer Titel („War of Underworld“ 81110939: 23 = 12 + 11) bekommt je Titel ein Urteil, wenn die Folgenzahlen genau die Summe ergeben, jeder Titel mindestens zwei Folgentitel-Treffer hat und jeder Treffer an seiner Stelle sitzt. Sonst bleibt sie offen.

**Offen bleibt:** Titel, deren Adresse ein Handbeleg nur einem anderen Titel der Reihe gibt (`zuordnung-riegel.ts`, am 28.12.2026 elf Titel auf sieben Seiten).

Tests: `check-netflix-abzug-zuordnen.ts`, `check-netflix-abzug-lauf.ts`, `tools/worker-netflix-abzug.test.ts`. Mutanten: `tools/mutationen/netflix-abzug.json`.
