# Berichtsvorlage und Nachprüfung

*Teil des Skills `delegieren-und-parallelisieren` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: beim Formulieren oder Abnehmen eines Agentenberichts.*

## Berichtsvorlage

```
Ergebnis: <1–3 Zeilen, was jetzt gilt/gebaut ist>
Beleg: <Pfad:Zeile, Zahl mit Datum, Diff-Überblick, Prüfausgabe>
Offen/Risiko: <Frage, Unsicheres, was ich entscheiden muss>
Rückblick (Pflicht, je Punkt ein Satz oder „—“):
  Gut gelaufen: <was wiederholbar gemacht werden sollte>
  Schlecht gelaufen: <was Zeit kostete oder schiefging, mit Ursache>
  Unerwartet: <was anders war als im Auftrag angenommen>
  Vorschlag: <konkrete Änderung an Werkzeug, Skill, Regel, Auftragsvorlage — auch außerhalb des Auftrags: Performance, Stabilität, Effizienz, Last-Ort, Ideen (Skill `prueftisch`, „Nebenbei beobachten“); mit Zahl, Untergrenze, Nutzen>
  Veraltet gefunden: <Datei:Stelle in Doku/Skill/Regel/Kommentar, die nicht mehr stimmt, und was jetzt gilt>
```

Höchstens zehn Zeilen plus Rückblick, sonst wandert der Platz nur von der Arbeit in die Berichte. Der Rückblick gilt auch für Prüfer (was am PR auffiel, das künftige Bauer vermeiden sollten).

## Nachprüfung (Pflicht, Skill `pruefen-und-belegen`)

Ein Bericht ist Modellausgabe, kein Beleg. Zahlen und Behauptungen stichprobenartig am Original nachsehen, Diff lesen, Prüfung selbst oder per Prüfer wiederholen — erst dann Commit/Push oder Antwort an Daniel. Bauer-Ergebnis nie blind übernehmen. **Analysten-Fehlerbeispiele (16.10.2026):** Bevor ein Beispiel aus einem Analystenbericht an Daniel geht oder einen Auftrag auslöst, verfolge ich es an einem Fall bis zur Quellzeile (Anbieter, Adresse, Feld). Angesehen hatte ich nur die Website-Anzeige, nicht die Grundwahrheit, und so habe ich „PJ Masks: Prime-Seite ohne Deutsch“ weitergegeben. Tatsächlich war die Seite von Netflix.

**Prüfung nach Risiko gestaffelt (Daniel, 10.10.2026):** `node tools/pr-stufe.mjs <PR>` stuft mechanisch ein (Pfade, Zeilenzahl; im Zweifel 2). **Stufe 0** (Text, gescopte CSS, Doku): kein Prüfer-Agent, nach grüner PR-Prüfkette selbst mergen. **Stufe 1** (UI-Logik, einzelne Handbelege, Daten-Konstanten): schlanker Prüfer liest Diff und `gh pr checks`, baut nicht nach, kein Playwright. **Stufe 2** (pipeline, shared/logic/time, Workflows, worker, globale Hooks/Mods, Sicherheit, Schemata, Bau-Logik, > ~300 Zeilen): voller Prüfer wie bisher, seriell. Tatsachenzahlen nie Stufe 0; nach jedem Merge Livemessung. Der Absatz „Prüfer im selben Zug“ unten gilt für Stufe 1 und 2. Details: Skill `selbst-entscheiden-und-mergen`.
