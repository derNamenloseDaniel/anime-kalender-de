<!-- Fortsetzung von „13. Teil 2: Aufbau und Bedienung (16.11.2026)“ (Teil 2 von 2), Teil 1: 13-teil-2-aufbau-und-bedienung-16-11-2026.md -->
### E6 Zustände
**Regel:** Jede Ansicht gestaltet laden, leer, Fehler und „Daten unvollständig“; ein Filter ohne Treffer nennt den Filter, der sie nimmt. **Standard:** Besuchertext statt Entwicklertext, mit Weg weiter (Wiederholen). **Maß:** 4 Zustände je Ansicht. **Messweg:** `tools/ladefehler-messen.mjs` (Fehlerzustand beim Laden, Aussetzer und Dauerstörung, Job „PR-Aussehen – Ansichten“); sonst nur `check:suchhinweis` für den Suchhinweis. **Ausnahme:** keine. **Beispiel:** richtig: leere Suche in der Datenbank mit Knopf „Auch Anime ohne deutsche Synchro zeigen“. Falsch (behoben 16.11.2026, PR 4045): Fehlerseite mit „npm run data:all“ (`App.tsx`).

### E7 Lesbarkeit
**Regel:** Beschriftungen mindestens 11 px (kleinste Stufe im Repo, `panel-messen.mjs`), Fließtext am Handy mindestens 14 px; 10 px ist ein Verstoß. Kontrast AA in beiden Themen (Abschnitt 3), Fokus sichtbar, alles per Tastatur erreichbar, `prefers-reduced-motion` gilt. **Standard:** größer vor dichter. **Maß:** 11 px / 14 px; Text 4,5 : 1, Zeichen 3 : 1. **Messweg:** `design-kontrast.mjs`, `design-fokus.test.mjs`, Kontrast in `buehne-messen.mjs`; Mindestschrift und `prefers-reduced-motion`: noch keine. **Ausnahme:** Marken- und Flaggenschrift, Eintrag mit Grund. **Beispiel:** falsch: „Premiere“ weiß auf `bg-orange-500`, 2,89 : 1 (`PremiereMarke.tsx`). WCAG fordert keine Mindestschrift; 11 px ist die Stufe des Repos.

### E8 Ruhe
**Regel:** Nichts springt beim Laden, Tippen oder Scrollen; Hinweise der Seite bleiben leise; ein Fenster schließt mit Escape, Zurück-Taste (Handy) und Tippen daneben, und das Tippen daneben löst dahinter nichts aus (Konvention des Projekts, keine WCAG-Pflicht). **Standard:** Platz im Startgerüst reservieren. **Maß:** CLS ≤ 0,1 (`ZIELE.md`), auch am Desktop. **Messweg:** `cls-wechsel.mjs` (Woche ↔ Monat), `cls-erstladen.mjs` (`check:cls-erstladen`: Erstladen von 9 Routen an Desktop 1600 und Handy mit 400 ms Datenverzögerung, dazu Ladezustände je Teil: Platzhalter, Hinweis, Fuß verborgen, Aufgeben nach 8 s; seit 16.11.2026), `ansicht-escape-*.mjs`; Klick außerhalb: noch keine. **Ausnahme:** keine. **Beispiel:** falsch: Fuß steht neben dem Platzhalter und springt weg (Datenbank und News 0,195, Saison 0,315; behoben mit `Ladeplatz`); Desktop-Filterfenster schließt durch Tippen daneben nicht und öffnet dahinter ein Detail-Panel.

### E9 Ein Muster je Aufgabe
**Regel:** Ein Chip-Muster, ein Schalter-Muster, ein Kästchen-Muster, `ak-*`-Tokens; eine neue Komponente nur, wenn keine passt, und dann in der Bühne. **Standard:** vorhandenes Muster nehmen. **Maß:** 1 Muster je Aufgabe (**Eigenmaß**). **Messweg:** noch keine (`design-klassen.mjs` zählt nur alte Farbklassen). **Ausnahme:** Eintrag in der Bühne mit Grund. **Beispiel:** falsch: dieselben zwei Schalter am Desktop als Schiebeschalter, am Handy als 20-px-Kästchen.

### E10 Beleg vor Abnahme
**Regel:** Jede sichtbare Änderung liefert Bilder vorher und nachher, die der Dirigent vor dem Merge ansieht. **Standard:** Desktop 1600 px und Handy 390 px, hell und dunkel, jeder geänderte Zustand. **Maß:** 4 Bilder je Zustand. **Messweg:** `node tools/pr-bilder.mjs`, Bühne. **Ausnahme:** reine Doku. **Beispiel:** PR 4031 mit Filterfenster in beiden Breiten.

### Stand 16.11.2026
Zahlen aus der Bestandsaufnahme (App auf d9e398fc8, lokaler Bau). Die Vorschläge sind Folge-PRs, nicht Teil dieses Teils.

| Regel | Verstöße 16.11.2026 | Fehlende Prüfung (Vorschlag) |
|---|---|---|
| E2 | Handy 68 wirksam zu klein (Woche 31, Abo 13, Newsletter 11), Desktop 54 | `tippzieleImRahmen` auf Trefferfläche statt Elementbox; Seiten und Desktop-24 in die Bühne |
| E3 | 7 Absätze über 75 Zeichen (Maß jetzt 80; Quellen 98–105) | Zeichen je Zeile je Textblock |
| E4 | 3 Listen über 12 (Jahr, Genre 57, Keywords) | Listenlänge in `ansicht-filterfenster.mjs` |
| E5 | 0 bestätigt | Leer-Kasten-Heuristik als Hinweis |
| E6 | 0 (Fehlertext behoben 16.11.2026, PR 4045) | Messweg für Fehlerzustand: `ladefehler-messen.mjs`; leer, unvollständig je Ansicht offen |
| E7 | unter 11 px: Datenbank 90, News 22, Woche 6; Kontrast 8 Paare | Mindestschrift und Seitenkontrast als Bühnen-Messung; `prefers-reduced-motion` |
| E8 | Klick außerhalb 1 (CLS beim Erstladen seit 16.11.2026 durch `check:cls-erstladen` gedeckt) | Klick außerhalb des Desktop-Filters |
| E9 | 3 Doppelmuster | Zählung `type="checkbox"` und Chip-Höhen |
