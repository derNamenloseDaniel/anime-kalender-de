# Ablage daniel-zum-abarbeiten: Ordnerkarte und Namensregel

Gilt für jede neue Datei in diesem Ordner, von Daniel, Dirigent, Agenten und Werkzeugen. Grundsatz: ein Ort je Lebensphase; eine Datei zieht höchstens einmal um, von aktiv ins Archiv. Herkunft: Ablage-Umbau 06./07.12.2026 (Plan in `C:/code/ai/__assets/notes/ablage-umbau/schritt-1-plan.md`).

## Ordnerkarte

| Ort | Inhalt |
|---|---|
| `stand.md`, `liesmich.md` | Stand für Daniel; diese Karte |
| `00-START-HIER.md`, `00-wache*.md` | Ausgabe der Bots, Namen fest |
| `uebersicht.*` | Ausgabe der Mod |
| `jetzt/` | nur offene F/E-Dateien, flach; erledigt → sofort `archiv/jetzt/JJJJ-MM/` |
| `ziele/<n>-<slug>/` | Ziele, `<n>` = Rang |
| `vorrat/` | offene Aufträge; `erledigt-…` höchstens 7 Tage, dann Archiv |
| `berichte/` | Wurzel: nur die fortlaufenden Register (feste Liste) |
| `berichte/JJJJ-MM/` | alle datierten Berichte, ab Entstehung; Bilder in `JJJJ-MM/bilder/` oder `<berichtsstamm>-bilder/` |
| `listen/` | nur erzeugte Listen (ein Erzeuger im Code) |
| `mockups/` | Mockups, eigenes `archiv/` |
| `archiv/<bereich>/JJJJ-MM/` | Erledigtes; Bereich: jetzt, vorrat, entscheidungen, agenten, auftraege, listen, stand, sonstiges |

**Nie hier:** Sicherungen und Kopien („.bak“, „vor X“), Temporäres (Rohmessungen, HAR, Zwischen-JSON) → Scratchpad oder `C:/code/ai/__assets/notes/<thema>/` mit Löschbedingung; Werkzeuge → `tools/` bzw. `__assets/tools/`; Maschinenzustand ohne Leser bei Daniel.

## Namensregel

1. Nur `a-z 0-9 -`, Umlaute umschreiben (ä → ae, ß → ss), kein Leerzeichen, kein `_`, Endung klein.
2. Berichte: `thema-in-kebab-JJJJ-MM-TT.md`, Datum hinten, Serien mit festem Präfix (`prueftisch-daten-2026-12-05.md`, `tagesbericht-2026-12-05.md`). Kein Kurzdatum (`-2811`), keine Uhrzeit.
3. Jetzt-Dateien: `<kennung>-thema.md`, Kennung klein und zuerst (`e151-…`, `f174-…`). Der Status steht im Ort, nie im Namen.
4. Vorrat: Präfixe sind Maschinensprache und bleiben (`z-…`, `z-wartet-merge-<pr>-…`, `vergeben-…`, `erledigt-…`); im Archiv entfallen sie.
5. Nummernpräfixe nur, wenn die Nummer eine Kennung ist (`listen/NN-…`, `ziele/<n>-…`, `00-…` der Bots); sonst keine Zähler.
6. Begleitdateien (Bilder, JSON) tragen den Namensstamm ihres Berichts oder liegen in `<berichtsstamm>-bilder/` daneben.
