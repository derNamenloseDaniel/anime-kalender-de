<!-- Fortsetzung von „Prüfungen, die Doku lesen (Stand 11.12.2026)“ (Teil 2 von 3), Teil 1: pruefungen-die-doku-lesen-stand-11-12-2026.md -->
| Prüfung | liest | Warum sie bei Doku-PRs laufen muss |
|---|---|---|
| `tools/wissen-pfade.mjs` | docs | prüft jeden Pfad in Doku und Wurzel-Markdown gegen `git ls-files` (Doku-PR kann einen toten Pfad einführen) |
| `tools/wissen-zeilen.mjs` | docs | prüft Zeilenbelege der Doku gegen die echte Datei |
| `tools/wissen-kopf.mjs` | docs | prüft Kurzlage und erzeugtes Inhaltsverzeichnis am Kopf der großen Wissensdateien (N-378, 14.12.2026; neu erzeugen mit `--schreiben`) |
| `tools/wissen-namen.mjs` | docs | prüft Namensbelege der Doku gegen die echte Datei |
| `tools/wissen-npm-skripte.mjs` | docs | prüft `npm run`-Namen in Doku, Wurzel-Markdown und Agenten gegen `package.json` |
| `tools/wissen-bezeichner.mjs` | docs | prüft Code-Namen in Backticks in `docs/wissen` gegen die versionierten Dateien außerhalb von `docs/` |
| `tools/wissen-hook-pfade.mjs` | docs | prüft Rechner-Hook-Pfade in Doku, Wissensbaum, Regeln, Skills und `CLAUDE.md` gegen `.claude/hooks` im Repo |
| `tools/design-kontrast.mjs` | docs | die Kontrasttabelle in der Design-Doku ist erzeugt und muss zur Quelle passen |
| `pipeline/check-tbt-drift.ts` | docs | liest die feste Lighthouse-Tabelle unter `docs/wissen` |
| `tools/zugangs-waechter.test.mjs` | docs | zählt die Befunde in dieser Datei gegen das Zugangsregister |
| `tools/pr-nur-doku-inventar.test.mjs` | docs | der Wächter dieser Weiche liest diesen Abschnitt |
| `tools/pr-kettenlog-budget.test.mjs` | skills | liest die Start-Budget-Regel des Prüfers aus dem Blatt `pruefer-klassen-1` im Wissensbaum |
| `pipeline/check-patchnotes.ts` | patchnotes | Pflichtfelder, Titel, Länge und Auslieferung der Einträge |
| `pipeline/check-patchnotes-stempel.ts` | patchnotes | Stempel „überarbeitet bis“ gegen die echten Einträge |
| `pipeline/check-patchnotes-fassung.ts` | patchnotes | Kennungen aus den Dateinamen eindeutig und an jedem ausgelieferten Eintrag |
| `pipeline/check-patchnotes-stempel-regel.ts` | patchnotes | Stempelregel der PR-Kette liest die echten Einträge |
| `pipeline/check-patchnotes-titel.ts` | patchnotes | Titel der geänderten Einträge gegen die Titel der Basis |
| `tools/wissensbaum-pruefen.mjs` | baum | Größe der Kerne, Blätter und Indizes, Verweise und Handgriffe im Wissensbaum (Pfad aus Ordnernamen zusammengesetzt, das Textnetz fing ihn nicht; Spur 16.12.2026: 85 Blätter) |
| `tools/wissensbaum-pruefen.test.mjs` | baum | fährt den Wächter auch gegen den echten Baum |
| `tools/wissensbaum-erhalt.test.mjs` | baum | Erhalt der Regeln beim Umbau des Wissensbaums (liest `.claude/baum` und `.claude/agents`) |
| `.claude/hooks/anleitungs-pfade-test.mjs` | baum | Anleitungen, Handgriffe, Skills und Blätter nennen nur Repo-Pfade, die es gibt (Spur: 85 Blätter, 16 Handgriffe) |
| `tools/wissen-namen.test.mjs` | docs | fährt die Namensbelege auch gegen die echte Doku (Spur: 39 Dateien) |
| `tools/wissen-kopf.test.mjs` | docs | liest die echten Wissensdateien (Spur: 5 Dateien) |
| `tools/mutationsanker-alle.test.mjs` | baum | kein toter Anker in Mutationslisten, die Markdown im Wissensbaum und in den Agenten anvisieren (Spur: 8 Dateien); wie beim Mod-Schnellweg |
| `tools/mutationsanker-zeilen.test.mjs` | baum | Ratsche verrutschter Anker, dieselben Markdown-Ziele |
| `tools/pr-stufe-kette.test.mjs` | baum | stat auf Dateien unter `.claude/baum`, `.claude/agents`, `.claude/skills` (kein Inhalt; billig, daher mit) |
| `tools/claude-global-privat.test.mjs` | skills | liest jede Datei unter `.claude/` (auch Skill-Texte) auf private Namen; Pfad entsteht zur Laufzeit, von Hand eingetragen |
| `pipeline/check-privatkennungen.ts` | alles | `git grep` über jede getrackte Datei: keine privaten Namen oder lokalen Pfade, auch nicht in Doku |
| `tools/prtext-im-baum.mjs` | alles | kein getrackter Pfad unter dem Übergabeordner der Cloud-Abgabe, auch nicht unter `docs/` |
| `tools/check-pfade.mjs` | alles | Pfadlänge und doppelte Ordnernamen für jede getrackte Datei (neue Doku-Dateien); steht nicht in der Liste, sondern als npm-Skript `check:pfade` im Daten-Job |

Dazu kommen, unabhängig von dieser Liste, der Umfangsjob und das Kettenurteil, und im Job `dokuschnell` der Schritt `npm run check:wachen` (liest `docs/wissen/betrieb.md` über das Zugangsregister).
