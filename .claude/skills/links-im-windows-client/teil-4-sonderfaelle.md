# Dateilinks im Claude-Windows-Client — Sonderfälle: PR-Datei, .md für VS Code, Windows-Pfad

Teil 4 von 4 des Skills `links-im-windows-client`; Einstieg: [SKILL.md](SKILL.md).

## Datei aus einem offenen PR (11.10.2026)

Eine Datei, die erst ein offener PR anlegt, gibt es im Hauptordner nicht — der Klick zeigt
„Diese Datei konnte nicht gefunden werden“. Solange der PR offen ist, auf die Fassung im
Worktree verlinken (`git worktree list`, z. B. `file:///C:/code/ai/_wtcover/…`); vor dem Senden
mit `ls` prüfen, dass der Pfad existiert. Eine Einstellung „Links immer in VS Code öffnen“
bietet der Client nicht (geprüft über die Einstellungs-Werkzeuge, 11.10.2026).

## In .md-Dateien für VS Code: relativ (03.11.2026)

Die Markdown-Vorschau von VS Code (markdown-it) verwirft das Schema `file:` als unsicher und zeigt `[x](file:///…)` als rohen Text. In Dateien unter `daniel-zum-abarbeiten/` (außer `stand.md`, die liest die Mod) daher relativ, mit `#L<zeile>` für die Stelle. Der Hook `md-links-relativ.js` (PostToolUse Write|Edit|Bash) schreibt vergessene `file:///`-Links automatisch um; im Chat bleibt `file:///`.

## Windows-Pfad als Text in Markdown nur in Backticks (04.11.2026)

`\_`, `\*`, `\[` und `\#` sind in Markdown Escapes: Der Linktext `[C:\code\ai\__assets\updates](…)` erscheint in der Vorschau als „C:\code\ai__assets\updates“. Daniel kopierte genau diesen Text, und der Explorer meldete „nicht gefunden“ (E42). Deshalb steht jeder Windows-Pfad, der als Text in einer `.md` für Daniel vorkommt, in Backticks (Code-Span). Das gilt auch für den Linktext.
