# Nachträge zum PR-Kopf; Regel: Gestaltungsfragen

*Teil des Skills `selbst-entscheiden-und-mergen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: wenn ein PR nachträglich Kommentare oder neue Prüferläufe braucht; bei Gestaltungsfragen.*

*Fortsetzung eines Abschnitts der früheren Gesamtdatei.*

- **Nachtrag vor dem Push (15.10.2026):** Der CI-Prüfer sagt „aendern“, sobald die Beschreibung den Diff
  nicht mehr deckt (1282/1285/1286/1287 je eine Runde). Nach jeder Nacharbeit, auch meinem eigenen Push (Lehre 171, 20.11.2026: 4392/4391), hänge ich den Nachtrag
  (ohne das Wort „Freigabe“) **vor** dem Push des Bauers an. Eine reine Beschreibungsänderung stößt den Prüfer
  nicht an; nachträglich hilft ein neuer Prüfer-Lauf zu diesem Kopf (seit 21.11.2026 `gh workflow run pr-pruefer.yml --ref main -f pr=<N>`, der Prüfer startet nur noch per Dispatch) — er liest die Kommentare neu, der Kopf bleibt, die Agent-Freigabe gilt weiter (18.10.2026, 1442: CHANGES_REQUESTED → APPROVED in 3 min) — **nicht `pr-pruefung.yml`**, das ist die Kette und urteilt nicht (27.10.2026, 2170/2166: 75 min ohne Urteil); ein leerer Commit nur, wenn das nicht greift (Schließen/Öffnen sperrt der Klassifizierer). **Ausnahme Zeile „Patch Notes: keine – …“:** `check-patchnotes-pflicht` in der Kette liest die Beschreibung aus dem Ereignis des Laufs, ein Rerun sieht die alte — gleich nach der Beschreibungsänderung einen leeren Commit pushen (29.10.2026, 2332: Kette rot, 30 min verloren). **Sammler-Prüfung vor einem Merge mit `.github/`-Dateien als eigener Aufruf, Ausgabe lesen, dann mergen** — nie `gh run list … ; gh pr merge` in einer Kette (18.10.2026, 1442: „Stündlich — Sendezeiten“ lief noch, ging zufällig gut).
  **Format:** Jeder Nachtrag, auch der des Dirigenten, beginnt mit der Überschrift `## Nachtrag` (oder `## Nachbesserung`) in der ersten Zeile. Nur so startet der Job `neustart` in `pr-pruefer-nachtrag.yml` den Prüfer neu (`startsWith`, seit 10.12.2026). `**Nachtrag**` liest der Prüfer zwar beim nächsten Lauf mit (`tools/pr-nachtraege.mjs` erkennt `Nachtrag`/`Nachbesserung` mit oder ohne `**`/`#`), aber es startet keinen Lauf: Am 16.12.2026 lagen zwei Dirigenten-Nachträge (7038, 7042) bis zu einer Stunde ohne Prüfer, weil sie mit `**Nachtrag (Dirigent …)**` begannen. Seit 18.12.2026 lehnt das Nachtrag-Format-Tor (`.claude/hooks/nachtrag-format-tor.js`) einen `gh pr comment` ab, dessen erste Zeile Nachtrag oder Nachbesserung nennt, aber nicht so beginnt (Anlass PR 7250: Dirigent schrieb `**Nachtrag`, kein Neustart).
- **Gepusht heißt: `headRefOid` des PR = lokaler Kopf (15.10.2026).** Heißt der lokale Zweig anders als der PR-Zweig
  (Worktree eines Bauers), pusht ein bloßes `git push` nicht in den PR — 1288 stand 15 min als „gepusht, Auto-Merge“
  in `stand.md`, der Kopf war nie oben. Immer `git push origin <lokal>:<PR-Zweig>` und danach
  `gh pr view <N> --json headRefOid` gegen `git rev-parse HEAD` halten, bevor „gepusht“ irgendwo steht.
