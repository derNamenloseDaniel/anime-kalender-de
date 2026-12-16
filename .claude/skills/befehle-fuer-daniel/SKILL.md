---
name: befehle-fuer-daniel
description: "Wenn ein Shell-Befehl für Daniel in eine Antwort soll: erst prüfen, ob ich ihn selbst ausführe; sonst Bash, absolute Pfade mit /, Ort angeben, ein Block je Handlung."
---

# Befehle, die Daniel ausführen soll

**Wann:** Wenn ein Shell-Befehl für Daniel in eine Antwort soll.

**Schritte:**
1. Erst prüfen, ob ich ihn selbst ausführen kann (§ 0); der beste Block ist der, den es nicht gibt.
2. Sonst Bash als Zielschale (§ 1), absolute Pfade mit `/` (§ 2), Option des Werkzeugs statt `cd` (§ 3).
3. Ort angeben; ein Block je abgeschlossene Handlung (§ 4).
4. Abschlussprüfung (§ 5).

**Harte Regeln:**
- Kein Block an Daniel, den ich selbst ausführen kann.
- Läufe, die Dateien schreiben, nie im Hauptordner (§ 4c); Skripte, die Daniel startet, zeigen Fortschritt (Teil 3).

## Teile

Jede Datei liegt im Skill-Ordner und wird nur bei Bedarf gelesen.

- [teil-1-selbst-bash-pfade.md](teil-1-selbst-bash-pfade.md) — § 0 (muss er das überhaupt selbst tun?), § 1 (Zielschale ist Bash), § 2 (absolute Pfade), § 3 (Option statt `cd`); lesen vor jedem Befehl für Daniel.
- [teil-2-block-und-konsole.md](teil-2-block-und-konsole.md) — § 4 (ein Block, eine Handlung), § 4b (Browser-Konsole), § 4c (Läufe, die Dateien schreiben, nie im Hauptordner), § 5 (Abschlussprüfung); lesen beim Formulieren des Blocks.
- [teil-3-fortschritt.md](teil-3-fortschritt.md) — Skripte, die Daniel startet, zeigen Fortschritt; kurz, lesen beim Schreiben eines Skripts für ihn.
