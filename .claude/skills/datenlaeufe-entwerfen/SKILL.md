---
name: datenlaeufe-entwerfen
description: "Beim Entwerfen, Ändern oder Prüfen von CI-Datenläufen (GitHub Actions, Cron, PR-Abgabe) und vor jedem Push nach .github/workflows/."
---

# Datenläufe entwerfen und ändern

**Wann:** Beim Entwerfen, Ändern oder Prüfen von CI-Datenläufen (GitHub Actions, Cron, PR-Abgabe) und vor jedem Push nach `.github/workflows/`. Entstanden am 05.10.2026 aus einer Vollprüfung der Läufe (Messwerte: `docs/wissen/betrieb/datenlaeufe-neu-geschnitten-05-10-2026.md`, Abschnitt „Datenläufe neu geschnitten“).

**Zielbild (Teil 1):**
1. Sammeln und Liefern trennen; der Sammler schreibt nie auf `main`, er reicht ein.
2. Jede Tatsache hat einen Schreiber.
3. Nur zurücklegen, was man selbst geändert hat.
4. Gruppiert wird nach Server und nach Abhängigkeit.
5. Der Zeitplan kommt von einer pünktlichen Uhr (Wache holt Überfälliges nach).

**Harte Regeln:**
- Die Lieferung ist der gefährlichste Schritt: Sicherung, Wiederholung und ein Weg, Gesichertes nachzuliefern, bevor ein Sammler sich für fertig hält; Einreichen mit `if: always()` am Ende jedes Jobs.
- Sichtbarkeit und Messen vor dem Umbauen (Teil 1); vor jedem Push nach `.github/workflows/` der dortige Abschnitt.
- Sonderfälle (Auslöser streichen oder hinzufügen, Takt erhöhen, Handbelege, Beleglauf vom Zweig): Teil 2.

## Teile

Jede Datei liegt im Skill-Ordner und wird nur bei Bedarf gelesen.

- [teil-1-zielbild-und-lieferung.md](teil-1-zielbild-und-lieferung.md) — Einleitung, Zielbild, „Die Lieferung ist der gefährlichste Schritt“, Sichtbarkeit, „Vor jedem Push nach `.github/workflows/`“, „Messen vor dem Umbauen“; lesen bei jedem Entwurf oder jeder Änderung eines Datenlaufs.
- [teil-2-ausloeser-und-takt.md](teil-2-ausloeser-und-takt.md) — Auslöser streichen oder hinzufügen (Kontingent rechnen), Takt eines Sammlers erhöhen, Handbelege aus „Meldungen einarbeiten“, Beleglauf vom Zweig (`--ref`); lesen, wenn genau dieser Fall ansteht.
