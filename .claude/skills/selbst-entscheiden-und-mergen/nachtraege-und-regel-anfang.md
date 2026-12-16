# Nachträge zum PR-Kopf; Regel: Gestaltungsfragen

*Teil des Skills `selbst-entscheiden-und-mergen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: wenn ein PR nachträglich Kommentare oder neue Prüferläufe braucht; bei Gestaltungsfragen.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

  nicht an; nachträglich hilft ein neuer Prüfer-Lauf zu diesem Kopf (seit 21.11.2026 `gh workflow run pr-pruefer.yml --ref main -f pr=<N>`, der Prüfer startet nur noch per Dispatch) — er liest die Kommentare neu, der Kopf bleibt, die Agent-Freigabe gilt weiter (18.10.2026, 1442: CHANGES_REQUESTED → APPROVED in 3 min) — **nicht `pr-pruefung.yml`**, das ist die Kette und urteilt nicht (27.10.2026, 2170/2166: 75 min ohne Urteil); ein leerer Commit nur, wenn das nicht greift (Schließen/Öffnen sperrt der Klassifizierer). **Ausnahme Zeile „Patch Notes: keine – …“:** `check-patchnotes-pflicht` in der Kette liest die Beschreibung aus dem Ereignis des Laufs, ein Rerun sieht die alte — gleich nach der Beschreibungsänderung einen leeren Commit pushen (29.10.2026, 2332: Kette rot, 30 min verloren). **Sammler-Prüfung vor einem Merge mit `.github/`-Dateien als eigener Aufruf, Ausgabe lesen, dann mergen** — nie `gh run list … ; gh pr merge` in einer Kette (18.10.2026, 1442: „Stündlich — Sendezeiten“ lief noch, ging zufällig gut).
  **Format:** Der CI-Prüfer liest Kommentare des PR-Autors, die mit `Nachtrag` oder `Nachbesserung` beginnen,
  mit oder ohne `**`/`#` (`tools/pr-nachtraege.mjs`, Stand 17.10.2026; bis 16.10. fielen `## Nachtrag` still weg).
- **Gepusht heißt: `headRefOid` des PR = lokaler Kopf (15.10.2026).** Heißt der lokale Zweig anders als der PR-Zweig
  (Worktree eines Bauers), pusht ein bloßes `git push` nicht in den PR — 1288 stand 15 min als „gepusht, Auto-Merge“
  in `stand.md`, der Kopf war nie oben. Immer `git push origin <lokal>:<PR-Zweig>` und danach
  `gh pr view <N> --json headRefOid` gegen `git rev-parse HEAD` halten, bevor „gepusht“ irgendwo steht.

## Regel

- **Gestaltungsfragen entscheide ich nach `docs/wissen/design-regeln.md` Abschnitt 13 (E0; Daniel 16.11.2026 14:05 und 14:07: „mach du diese ui/ux entscheidung, wie es für nutzer am besten wäre“; Regeln statt Fragen).** Zu Daniel gehen nur neue Hauptansicht oder Navigation, Markenbild (Logo, Akzentfarbe, Schrift), Wegfall einer Funktion und Texte mit rechtlicher Wirkung; sonst entscheiden, bauen, als Bild zeigen.
