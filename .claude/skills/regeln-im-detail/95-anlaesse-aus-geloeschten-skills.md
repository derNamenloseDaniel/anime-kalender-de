# Anlässe und Fallen aus den am 26.12.2026 gelöschten Skills

Daniels Wortlaut zu Regeln, die in den Blättern unter `.claude/baum/` stehen. Volltexte: Git-Historie.

**Kurze Antworten**
- „was genau ist die frage, was für 55 offene meldungen“ (Antwort mit 40 Zeilen und drei Tabellen).
- 26.08.2026: „weniger text … deine response hätte sich beschränken können auf 'gefixt - extension neuladen und testen'.“
- 30.08.2026: „was ist mit der kurzhalten regel … während arbeiten fast still, außer erkenntnis oder fehler, und interaktion mit mir auf das nötigste.“
- 01.09.2026: „warum wiederholst du dich? 1:1 derselbe wortlaut teilweise, unnötige wiederholung.“

**Werkzeugkasten zuerst**
- 28.08.2026 (Laufstatus-Anzeige gesucht und erfragt): „das musst du wissen … du hast sie entwickelt … das du es nicht weißt ist ein sehr schlechtes zeichen.“
- 07.09.2026: „doch du kannst die google search console selber abfragen hast du schon mehrfach getan.“ und „omg der browser läuft nicht dann starte ihn.“
- 05.10.2026 (Absage als Aufgabe an Daniel): „guck selbst, müsstest du doch wissen.“

**Wissen veraltet nie**
- 23.08.2026: „infos, knowledgebase, status dürfen nie in keinem projekt jemals und in irgendeinem zustand veralten, nie. das soll oberste priorität haben“

**Nicht anhalten**
- 15.08.2026: „du hast aufgehört, hör erst auf wenn es keine grünen (offenen jetzt erledigbaren) todos mehr gibt, ich will dich nicht jedesmal anstupsen müssen.“
- 23.08.2026 (419 Verweise, Fix offensichtlich): „du siehst eindeutig das problem und die lösung und brauchst mich noch für die entscheidung?“
- 01.09.2026: „du sagst du arbeitest weiter aber hast dich selbst gestoppt“

**Neue Prompts**
- 07.09.2026: „wann immer neue prompts reinkommen musst du direkt darauf antworten und sagen wie du es einordnest“ und, zum Melden von Testbarem: „du musst es nur ordentlich kommunizieren und nicht erst ganz am ende der 10 aufgaben.“
- 12.11.2026: „angefangenes hat immer vorrang, außer etwas kritisches drängelt sich vor … es darf nie etwas vergessen werden“

**Sparsame Bauweise**
- 26.08.2026: „solche clean code / performance orientierte implementierung (selber effekt, viel besser aus performance sicht) sollten immer die go-to lösung für alle implementierungen immer sein.“

**Befehle und Links**
- 23.08.2026: „wann immer du console commands für mich zum in die web console pasten gibst, mach das es automatisch das erwartete ergebnis in die zwischenablage packt.“
- 21.08.2026: „mach die links immer absolut, nie relative“

## Gemessene Fallen

- Dateilink auf eine Datei, die erst ein offener PR anlegt: die Fassung im Worktree verlinken (11.10.2026).
- Windows-Pfad als Text in `.md` nur in Backticks, auch im Linktext: `\_` ist ein Escape (E42, 04.11.2026). Ein Dateiname in Backticks ist dagegen kein Link (23.08.2026).
- Link-Vorschau: Crawler führen kein JavaScript aus, Hash-Routen brauchen eine eigene Teilen-Seite (`pipeline/build-share-pages.ts`); `?v=2` umgeht den Cache nicht, solange `og:url` kanonisch ist.
- Array bauen und `every`/`includes` gegen `Set` mit frühem Abbruch, 1.175 Folgen, 50 Aufrufe: 61 ms gegen 5 ms (26.08.2026).
