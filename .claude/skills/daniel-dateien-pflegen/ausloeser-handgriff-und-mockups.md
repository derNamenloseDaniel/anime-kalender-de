# Auslöser → Handgriff und Mockups

*Teil des Skills `daniel-dateien-pflegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei jedem Ereignis, das stand.md oder mockups/index.html betrifft.*

## Auslöser → Handgriff (im selben Zug wie das Ereignis)

| Ereignis | stand.md | mockups/index.html |
|---|---|---|
| PR gemergt / Lauf fertig / Live gemessen | „In Arbeit“-Zeile **streichen** oder auf den einzigen offenen Rest (mit Datum) kürzen — nicht nur fortschreiben (20.10.2026: 145 Zeilen „In Arbeit“, 269 „Als Nächstes“); Vorschläge aus Agentenberichten in die bestehende Themen-Sammelzeile (eigene Zeile nur, wenn kein Thema passt; Zeile darunter), keine neue Zeile je Vorschlag; Release-Notes-Zeile; „Daniel-Todo“-Zeile streichen, wenn damit erledigt | — |
| Bericht gemergt, der offene Vorschläge nennt | Jeder offene Vorschlag bekommt im selben Zug einen Eintrag in der passenden Themen-Sammelzeile von „Als Nächstes“ (eigene Zeile nur, wenn kein Thema passt) oder einen begründeten Verwurf im Vorrat; erst dann ist der Vorrat „erledigt-“ (15.11.2026, Lehre 95: Vorschlag 3 der ≈-Bestandsaufnahme lag zwei Tage ohne Auftrag, Daniel fand das ≈ selbst) | — |
| PR gemergt, der in einer Vorrat-Datei steht | Die Datei, die den PR nennt, im selben Zug von `vergeben-` in `erledigt-` umbenennen (12.11.2026: vier `vergeben-`-Dateien standen nach dem Merge weiter als laufend; seit dem Hook `vorrat-erledigt.js` geschieht das von selbst; von Hand nur, wenn der Hook nicht lief) | — |
| Daniel entscheidet (Frage, Mockup, Idee) | Zeile aus „Daniel-Todo“ streichen; Entscheidung + ggf. Wiedervorlage mit Datum | Eintrag OFFEN → VERLAUF mit Urteil, Datei nach `archiv/` |
| Daniel erledigt einen Auftrag / meldet Ergebnis | Zeile streichen, Ergebnis notieren | — |
| Jetzt-Punkt (F/E) erledigt | Zeile streichen; die Jetzt-Datei ohne Präfix `erledigt-` nach `daniel-zum-abarbeiten/archiv/jetzt/JJJJ-MM/` verschieben (Monat der Erledigung) und Links darauf im selben Zug nachziehen. In `jetzt/` liegen nur offene Dateien (Ablage-Umbau 06.12.2026; vorher füllte `erledigt-` den Ordner auf 116 Dateien) | — |
| Selbst Entschiedenes und Umgesetztes (Ablauf: erst machen, berichten, dann korrigieren; Daniel 13.12.2026) | Bericht als eigene Datei `daniel-zum-abarbeiten/berichte/zum-lesen/JJJJ-MM-TT-<thema>.md`, nicht als F-Zeile und nicht im Jetzt-Format. Aufbau frei: Kurzfassung oben, Was los war, Was umgesetzt, Bewusst nicht geändert, Woran man die Wirkung sieht; kein Abschnitt „Permanent“ oder „Kurzantwort“. Die erste `# `-Überschrift ist der Knopftext im Bereich „Berichte“ der Mod-Leiste. Gelesenes nach 7 Tagen in den Monatsordner `berichte/JJJJ-MM/` verschieben. Die Hooks `stand-waechter.js` und `stand-jetzt-luecken.js` prüfen nur `jetzt/`, nicht diesen Ordner. |
| Bild oder Bericht von Daniel (zu welchem Anlass auch immer) | Gegen alle offenen E-/F-Zeilen halten: eine sichtbare Erweiterungsversion schließt jede „neu laden“-Zeile mit gleicher oder niedrigerer Mindestversion im selben Zug (Lehre 139, 17.11.2026: v4.32.150 im Bild, E91 verlangte 4.32.148 und blieb offen, bis Daniel fragte) | — |
| Neues Mockup / neue Frage an Daniel | Zeile unter „Daniel-Todo“ mit Link, Zeile „In Arbeit“ | Eintrag in OFFEN (jede Mockup-Datei steht im Navigator, nie lose); fragt die Zeile nach Varianten, vorher per Grep belegen, dass die verlinkte Datei sie zeigt — Varianten nur im Spezifikationstext sind kein Mockup, erst Bilder erzeugen (10.10.2026). **Jede Frage zum Aussehen trägt Bilder in der Jetzt-Datei** (Screenshot vorher/nachher oder Mockup, 375 px, hell und dunkel; Daniel 12.11.2026 zu F130: „bei visuellen entscheidungen brauch ich immer ein mockup, oder screenshot“) |
| Agent meldet Ende | Ergebnis eintragen; Aufgabe für Daniel nur falls echt | — |
| Abgleichsbericht (Als Nächstes gegen main) | Zeile nur streichen, wenn **alle** Teile erledigt sind; ein Rest „offen“ bleibt als eigene Zeile mit Verweis auf den Bericht (01.11.2026: „Folgentitel: Lücke füllen — offen“ fiel am 27.10. heraus, Daniel fand die Lücke bei Beyblade X selbst) | — |

**Vorrat-Dateien tragen `**Vergeben:** <PR-Link>` (12.11.2026, PR 3584):** Der Hook erledigt `vergeben-`-Dateien nur über diese Zeile; ohne sie bleibt die Datei nach dem Merge liegen.

## Mockups

Neue Mockups entstehen seit 11.10.2026 als Ausschnitt der Bühne (echte App, eingefrorene Fälle), Vorgehen im Skill `mockups`. `mockups/basis/` gilt nur noch für Altbestand; das Design-Menü (Palette) des Navigators ist mit Bühne Schritt 4 entfernt.
