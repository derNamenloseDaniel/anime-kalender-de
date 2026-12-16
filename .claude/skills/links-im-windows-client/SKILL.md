---
name: links-im-windows-client
description: "Beim Verlinken lokaler Dateien oder Ordner in einer Antwort: die einzige im Windows-Client klickbare Form (file:///, %20), die drei Formen, die still als Text landen."
---

# Dateilinks im Claude-Windows-Client

**Wann:** Beim Verlinken lokaler Dateien oder Ordner in einer Antwort (Windows-Client).

**Die eine klickbare Form** (geprüft 08.08.2026):

```
[status.md](file:///C:/code/ai/mein%20projekt/status.md)
```

**Harte Regeln:**
- Nur diese Form: `file:///`, absoluter Windows-Pfad mit Vorwärtsstrichen, Leerzeichen als `%20`. Die drei Formen, die still als Text landen, stehen in Teil 2.
- Ein Link ist Pflicht, sobald die Antwort auf eine Datei zeigt (Teil 3); vor dem Absenden ein letzter Blick auf jeden Link.
- Eingebettete Bilder folgen derselben Regel; repo-relativ ist nicht arbeitsverzeichnis-relativ (Teil 1).
- In `.md`-Dateien für VS Code gelten relative Links, ein Windows-Pfad als Text steht nur in Backticks (Teil 4).

## Teile

Jede Datei liegt im Skill-Ordner und wird nur bei Bedarf gelesen.

- [teil-1-form-und-verstoesse.md](teil-1-form-und-verstoesse.md) — Die einzige verlässliche Form `[text](file:///C:/…%20…)`, der Verstoß „Client sagt das Gegenteil“, eingebettete Bilder, repo-relativ ≠ arbeitsverzeichnis-relativ; immer lesen, bevor ein Dateilink in eine Antwort kommt.
- [teil-2-falsche-formen.md](teil-2-falsche-formen.md) — Die drei Formen, die still als Text landen; lesen bei Zweifel an einem Link.
- [teil-3-pflicht-und-pruefung.md](teil-3-pflicht-und-pruefung.md) — Wann ein Link Pflicht ist, Web-Links, warum eine eigene Regel, die Prüfung „letzter Blick vor dem Absenden“; lesen vor dem Absenden einer Antwort mit Dateibezug.
- [teil-4-sonderfaelle.md](teil-4-sonderfaelle.md) — Datei aus einem offenen PR, relative Links in .md für VS Code, Windows-Pfad als Text nur in Backticks; lesen im jeweiligen Sonderfall.
