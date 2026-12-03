---
name: regeln-im-detail
description: Volltext der Regeln aus .claude/rules mit Anlässen, Zitaten und Beispielen. Laden, wenn eine Regel unklar ist, ein Grenzfall entschieden werden muss oder eine Regel geschärft wird.
---

# Regeln im Detail

Die Dateien unter `.claude/rules/ (Projekt)` sind seit dem 26.09.2026 **Kurzfassungen**: je Regel der
Kern in ein bis drei Sätzen. Der vollständige Text vom Stand 26.09.2026 — mit Anlass, Daniels
Zitaten, Beispielen und Begründung — liegt hier, je Regeldatei eine Datei gleichen Namens:

- `00-so-funktioniert-das-hier.md`
- `10-sprache-und-ausgabe.md`
- `20-arbeitsweise.md`
- `30-system-und-sicherheit.md`
- `40-wissen-und-werkzeuge.md`
- `50-git-und-projekte.md`
- `90-slash-commands.md`

Seit dem Wissensbaum-Umbau S4 (02.12.2026) liegen die Kurzfassungen als Blätter unter
`.claude/baum/`; die Wurzel `.claude/rules/00-wurzel.md` trägt nur den Kern und die
Blätter-Zeilen. Die Dateinamen oben sind die alten Regeldateien; wo ihr Inhalt jetzt steht:

| Alte Datei bzw. Abschnitt | Blatt unter `.claude/baum/` |
|---|---|
| `00-so-funktioniert-das-hier` | `lernen/regeln-laden.md` |
| `10-sprache-und-ausgabe` | `kommunikation/sprache-und-ausgabe.md`, `kommunikation/texte-und-links.md` |
| `20-arbeitsweise` | `dirigent/prompt-eingang.md`, `dirigent/arbeitsablauf.md`, `dirigent/delegieren.md`, `dirigent/fragen.md`, `lernen/belegen.md`, `lernen/regeln-pflegen.md` |
| `30-system-und-sicherheit` | `betrieb/system-und-sicherheit.md` |
| `40-wissen-und-werkzeuge` | `werkzeuge/wissen-und-werkzeuge.md` |
| `50-git-und-projekte` | `bauen/regeln/git-und-projekte.md` |
| `60-codegestalt` | `bauen/regeln/codegestalt-allgemein.md` |
| `90-slash-commands` | `dirigent/slash-commands.md` |
| `CLAUDE.md` „Harte Grundsätze“ | `daten/grundsaetze.md` |
| `CLAUDE.md` „Daten, Läufe, Architektur“ | `betrieb/daten-laeufe-architektur.md` |
| `CLAUDE.md` „Codegestalt und Oberfläche“ | `bauen/regeln/codegestalt-und-oberflaeche.md` |
| `CLAUDE.md` „Vor dem Commit“ | `bauen/regeln/vor-dem-commit.md` |

`60-codegestalt.md` (seit 26.09.2026) hat keinen Volltext hier: Er steht im Skill
`sauberer-code`, beide verwaltet aus `anime-kalender-de/.claude/`
— dort ändern.

**Warum geteilt** (Daniel, 26.09.2026: „you reach token limit too quickly"): Die Regeln waren
auf 57,6 KB gewachsen, rund 15.000 Token in jeder Sitzung, und Anthropic empfiehlt für
immer geladene Anweisungen unter 200 Zeilen. Die Anlässe sind wertvoll, aber sie müssen nicht
bei jeder Nachricht mitlaufen.

**Die Kurzfassung gilt.** Widersprechen sich Kurzfassung und Volltext, gilt die Kurzfassung;
der Volltext erklärt, er ergänzt keine Pflichten.

**Beim Schärfen einer Regel** (nach einer Korrektur von Daniel): Der neue Anlass kommt in die
Datei hier, in die Kurzfassung höchstens ein Halbsatz. So bleibt die immer geladene Menge klein.
