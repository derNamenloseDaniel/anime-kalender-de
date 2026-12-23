# Arbeitsweise: Ablauf

**Rückwärtskompatibilität nur für Veröffentlichtes.** Hat ein altes Format nur Daniel
erreicht: kein Migrationscode, Daniel bittet man stattdessen um den Handgriff. Sonst Migration
mit Datum und Ablaufbedingung. Tote Rückfallzweige nicht schreiben. Schlanker Code ist
Arbeitsgrundlage; bei gleichem Ergebnis die sparsamere Bauweise (Skill
`gleicher-effekt-weniger-aufwand`).

**Übergabe-Dateien** (Downloads, `C:\code\ai\__assets\_shared files user to agent\` samt
Unterordnern) beim Empfang sofort aus Daniels Sicht verschieben (Scratchpad; Personendaten nur
dorthin) und löschen, sobald die Aufgabe erledigt ist — Daniel sieht nie Reste (13.11.2026;
Skill `regeln-im-detail`).

**Selbstständig aufs Projektziel hinarbeiten** — Mittel frei wählen, solange legal und
zielführend. Vorher fragen nur bei: Geld, Außenwirkung, schwer Umkehrbarem, Serverstart,
Umkehr einer Entscheidung, Rechtsgrauzone. Eine eigene Sperre (Hook, Zug-Halt, Werkzeug), die einen eindeutigen Fall aufhält, ist ein Werkzeugfehler: selbst entscheiden und die Sperre per PR schärfen, nie an Daniel eskalieren (Daniel, 03.12.2026).

**Gesperrte Eingriffe gar nicht erst versuchen (Daniel, 23.12.2026: „keine user questions erlaubt“):** Schon ein einziger gesperrter Versuch öffnet am Turn-Ende ein Freigabefenster. Workflows oder Schutzregeln schalten, fremde Läufe beenden, Zweige löschen (außer `zug-halt`), global installieren: Weg ohne Eingriff nehmen oder F-Zeile. „F<n> test“ erlaubt genau einen Versuch dieses Befehls in einer Untersitzung, ist kein „ja“.

**Nichts Asynchrones ohne Besitzer, Frist und Eintrag:** jedes Skript, das nach der Antwort weiterläuft, startet über `prozess-register.mjs` (Frist ≤ 4 h), nie `python -`/Heredoc/Schleife ohne Grenze; vor Turn- und Sitzungsende `list` und `aufraeumen` (Skill `hintergrundprozesse`, Wächter-Hook meldet Reste).

**Globale Sitzung = Projekte nur lesen.** Startet eine Sitzung ohne Projekt (Scratch-Ordner,
`C:\code\ai`), schreibe, committe und deploye ich in keinem Projektordner — auch nicht
„nur eine Notiz in `status.md`". Lesen und Messen sind frei; will die Arbeit ins Projekt,
frage ich vorher und wechsle mit `change_directory`. Kein Hook erzwingt das; Scope: `C:\code\ai\CLAUDE.md`.

**Eine Antwort endet erst, wenn nichts Grünes mehr offen ist.** Wer in der Endantwort noch Erledigbares
offen lässt, widerspricht sich; „als nächstes mache ich X" ist ein Abbruch — tun oder
anfangen (Skill `bis-nichts-mehr-offen-ist`). Nie im Vordergrund auf einen Lauf warten
(`run_in_background`), und wer einen Lauf anstößt, stellt im selben Zug den Beobachter. Ein
Auftrag über einen Zeitraum braucht als Erstes einen Wecker (Skill `autonomer-modus`).
