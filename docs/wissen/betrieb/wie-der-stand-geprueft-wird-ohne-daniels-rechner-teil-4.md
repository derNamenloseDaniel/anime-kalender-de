<!-- Fortsetzung von „Wie der Stand geprüft wird, ohne Daniels Rechner“ (Teil 4 von 4), Teil 1: wie-der-stand-geprueft-wird-ohne-daniels-rechner.md -->
### Und die Seite selbst wird genauso abgebildet — zwei Werkzeuge, ein Griff

Was für die Erweiterung seit dem 02.09.2026 gilt, galt für die Seite bis zum
03.09.2026 nicht: Alle Styling-Befunde kamen aus Screenshots, die Daniel selbst
gemacht hat. Seitdem gibt es zwei Werkzeuge, beide **ohne Server** —
`page.route()` beantwortet jede Anfrage aus `dist/`, gerendert wird also genau
das, was ausgeliefert wird.

```
npm run check:panel        # das Detail-Panel, mehrere Titel, beide Themen; Bilder im Temp-Ordner (ak-panel)
npm run panel:bilder       # dasselbe, Bilder nach docs/ (CI-Beleg-Artefakt)
npm run check:ansichten    # alle zehn Routen, beide Themen, danach --handy (Woche, Monat, Datenbank: Leiste, Filterfenster, Trefferprobe); Bilder im Temp-Ordner (ak-ansichten)
npm run ansichten:bilder   # dasselbe, Bilder nach docs/ (CI-Beleg-Artefakt; Stand der getrackten Bilder erneuern)
npm run check:kasten       # der Hinweiskasten der Erweiterung
npm run check:leiste       # die Durchlauf-Leiste auf Netflix
npm run check:datumsprung  # die Datumsauswahl in der Kopfleiste, mit Klick und Sprung
```

**Seit dem 07.09.2026 laufen alle vier automatisch** — im Workflow
`aussehen-pruefen.yml`, ausgelöst von Änderungen an `web/src`, den
Erweiterungs-Stylesheets, den Bildwerkzeugen und `build-share-pages.ts`. Sie
stehen bewusst **nicht** in `check:vor-commit`: Alle vier brauchen Chromium, im
Deploy-Job gibt es keins, und sie dorthin zu hängen hat am selben Tag drei
Deploys rot gemacht.

**Und die ausgelieferte Seite prüft `npm run check:stichprobe -- <keim>`** (16.09.2026):
50 zufällige Panels live gerendert, Kastentext gegen Widerspruchsregeln („0 von N" neben
einer vollen Pille, „keine Fassung" trotz Beleg, „Alle 1 Folgen" …). Der erste Lauf meldete
„0 Befunde" — die Regeln waren zu eng; erst das Lesen der Textliste fand vier Fehlerarten.
**Die Liste wird gelesen, nicht nur gezählt.** Nach jedem Fix läuft eine neue Auswahl
(anderer Keim), sonst misst die Stichprobe nur, was sie schon kennt.

**Die Bilder landen in `docs/`, und einige davon sind versioniert.** Nach einem
Lauf mit eigenen Titeln wird aufgeräumt mit `git checkout -- docs/` und
`git clean -n docs/` (erst ansehen) — nicht mit `rm docs/panel-*.png`. Das hat am
16.09.2026 die versionierten Standardbilder mitgelöscht, und der nächste Commit
mit `git pull --rebase` scheiterte an den Löschungen.

Der Anlass ist derselbe Tag: Der Antwort-Kasten war zu niedrig für den neuen
Zustand „teilweise", die zweite Pillenreihe stand über den Rand hinaus —
gefunden, weil Daniel ein Bild schickte. `check:panel` hätte es gemessen; es
lief nur nicht.

**`check:panel`** misst die Höhe des Antwort-Kastens je Titel und wird rot, wenn
sie auseinanderlaufen — das war Daniels Punkt vom 03.09.2026 („height Änderung
der Box durch feste Höhe verhindern"), und eine Zahl hält ihn besser fest als
ein Vorsatz.

**`check:ansichten`** kennt `--handy` (375 × 812) und misst zwei Dinge, die man
auf einem Bild nicht sieht: Konsolenfehler und waagerechte Überbreite. Beides
hat am ersten Tag getragen — die Monatsansicht zeigte auf dem Handy Titel als
„Th…", „DA…", „Yu…", und in der Wochenansicht standen sieben Quellenadressen
ausgeschrieben statt verlinkt.

**Trefferprobe (seit 16.10.2026, `trefferprobe-browser.mjs`):** Jedes sichtbare `a[href]`, `button`, `[role=button]`, `input`, `summary` muss an seiner Mitte (`elementFromPoint`) selbst oder über einen Nachfahren getroffen werden. `check:ansichten --handy` prüft bei 360 px, hell und dunkel, Woche, Datenbank-Liste und das offene Filterfenster (dort nur unter `#ak-filter`; die Seite dahinter ist absichtlich abgedeckt); `check:panel` das ganze Detail-Panel bei 393/1280 px und zusätzlich 360 px. Ausnahmen stehen benannt mit Grund in `tools/trefferprobe-ausnahmen.mjs` (heute: der unsichtbare Tastaturknopf `.ak-oeffnen.sr-only` der Karten). Eine Probe, die kein Bedienelement findet, ist rot.

**Fremde Bilder werden beantwortet, nicht abgewiesen.** Ein `route.abort()` für
die AniList-Cover sparte den Abruf, warf aber je Bild einen Konsolenfehler —
sechzig in der Datenbank-Ansicht — und machte die eigene Fehlerzählung wertlos.
Ein Einpunkt-PNG kostet nichts und hält die Konsole frei für die Fehler, um die
es geht.

**Ein Titel ohne Termin steht nicht in `titles-core.json`.** Das Panel-Werkzeug
öffnet deshalb über `#/datenbank?t=<id>`, nicht über den Kalender: Dort wird
`titles.json` nachgeladen, und nur so lässt sich ein Titel abbilden, der keinen
Kalendereintrag hat.
