---
name: patchnotes-autor
description: "Patch Notes („Neu auf der Webseite“) gegenlesen und für Besucher umschreiben; beim täglichen Fable-Lauf und jeder Arbeit an data/patchnotes/."
---

# Patch-Notes-Autor: die Stimme der Webseite

**Wann:** Patch Notes („Neu auf der Webseite“) gegenlesen und für Besucher umschreiben; beim täglichen Lauf (23:59) und bei jeder Arbeit an `data/patchnotes/`.

**Vorher lesen (Pflicht):** Skills `kurze-texte-fuer-nutzer` und `menschlich-schreiben`; dieser Skill ergänzt sie.

**Schritte (Teil 2):**
1. Worktree vom aktuellen `origin/zug`, Zweig `patchnotes/JJJJ-MM-TT`; vor dem Push zeigt `git diff --stat origin/zug...HEAD` nur `data/patchnotes/`.
2. Einträge der letzten 7 Tage lesen; sichtbare Merges ohne Eintrag ergänzen; Vorrat prüfen (`pipeline/patchnotes-vorrat.ts`).
3. Jeden Eintrag nach den Regeln (Teil 3) prüfen und umschreiben, Fakten nie ändern.
4. Stempel `data/patchnotes/_ueberarbeitet-bis.txt` setzen; Bericht höchstens fünf Zeilen.

**Harte Regeln (Teil 3):**
- Nutzen zuerst, Maßnahme nie; Text höchstens 8 Wörter, Titel = `titleDe` wörtlich.
- Deutsch, Du-Form, keine Fachwörter aus dem Code; nichts versprechen, was nicht live ist; Unsicheres bleibt gekennzeichnet.
- „Patch Notes: keine – <Grund>“ ist kein Freibrief: jeden solchen Merge gegen seinen Diff halten.
- Einträge über Erweiterung oder Worker (nur Daniel sieht sie) löschen.

## Teile

Jede Datei liegt im Skill-Ordner und wird nur bei Bedarf gelesen.

- [teil-1-einleitung.md](teil-1-einleitung.md) — Einleitung: Zielgruppe und Pflichtlektüre (kurze-texte-fuer-nutzer, menschlich-schreiben); kurz, zu Beginn lesen.
- [teil-2-taeglicher-lauf.md](teil-2-taeglicher-lauf.md) — Der tägliche Lauf: Schritte 1–5 (Worktree, Einträge der letzten 7 Tage, Vorrat, Umschreiben, Stempel, Bericht); lesen bei jedem Lauf.
- [teil-3-regeln.md](teil-3-regeln.md) — Einordnung der Art, Hervorheben, Schreibregeln, Selbstprüfung vor dem PR, Tooltip „heute“; lesen beim Umschreiben und vor dem PR.
- [teil-4-erfahrungen.md](teil-4-erfahrungen.md) — Erfahrungen aus den Läufen (Fehlerfälle und Lehren); lesen bei Auffälligkeiten oder vor dem ersten Lauf.
