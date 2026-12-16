# Prüfstufen-Tabelle

*Teil des Skills `selbst-entscheiden-und-mergen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: vor jedem Merge, um die Stufe zu bestimmen.*

## Prüfstufe zuerst (Daniel, 10.10.2026: „keine Prüfer-Agenten bei Kleinigkeiten“)

Vor jedem Merge: `node tools/pr-stufe.mjs <PR>`. Die Stufe ergibt sich **mechanisch** aus Pfaden
und Zeilenzahl, nicht aus Bauchgefühl; im Zweifel 2; herabgestuft wird nur, wo die Tabelle in der
Datei es erlaubt. Tatsachenzahlen (IDs, Termine, Uhrzeiten, Folgenzahlen, Synchro-Status) sind nie Stufe 0.

- **Stufe 0** (Text/Patchnotes/i18n ohne Rechtstexte, gescopte CSS ≤ 30 Zeilen in einer Datei, Doku,
  Kommentare): **kein eigener Prüfer-Agent**; der CI-Prüfer prüft schlank (nur Diff) und gibt frei (seit 12.10.2026); nach grüner PR-Prüfkette und CI-Freigabe mergen (nach `pr-nachrechnen.mjs`, kein Auto-Merge, 19.10.2026), danach Livemessung.
  **Sonderweg Nur-Mod (Daniel, 20.11.2026, F147):** ändert ein PR nur `.claude/mods/arbeitsliste/**` (dazu höchstens Skill-Markdown, mindestens eine Mod-Datei), ist er Stufe 0 ohne Größengrenze; die Kette fährt nur `Kette – Mod-Schnellweg` (`claude plugin test`/`validate` und die Leser der Mod), der CI-Prüfer gibt ohne Modellaufruf frei. Ein PR nur mit Skill-Markdown oder mit einer weiteren Datei bleibt auf dem alten Weg (Regel: `tools/pr-nur-mod.mjs`).
- **Stufe 1** (UI-Logik, einzelne Handbelege, Konstanten/Zahlen in Daten): ein **schlanker Prüfer**
  liest den Diff und `gh pr checks`, baut nicht nach, kein Playwright (außer Screenshot einer Ansicht).
  Handbeleg: Beleg im Wortlaut und Titelzuordnung gegenlesen.
- **Stufe 2** (`pipeline/`, `shared/logic.ts`/`time.ts`, Workflows, `worker/`, Hooks/Mods mit globaler
  Wirkung, Sicherheit, Schemata, Zählungs-/Bau-Logik, über ~300 Zeilen): **voller Prüfer** mit
  Gegenproben und eigener Messung, seriell (Lastgrenze).
- Nach **jedem** Merge Livemessung. Der GitHub-Prüfer (`pr-pruefer.yml`) nutzt dieselbe Stufe und
  prüft bei 0 schlank (kleines Zugbudget, nur Diff) und gibt bei Ok frei; die Stufe steht als PR-Kommentar.
- **Auto-Merge wartet auf die PR-Prüfkette (11.10.2026):** Seit 18:58 ist `PR-Prüfkette` Pflicht-Check im
  Ruleset `main-pruefweg` (vorher mergte `--auto` allein auf die Prüfer-Freigabe, PR 820/821 machten main rot).
  **Seit 19.10.2026 (PR 1597) nicht mehr sicher:** Die Kette rechnet nicht nach, wenn main weiterkommt — ein grüner
  Kopf kann gegen den neuen main rot sein. Vor **jedem** Merge `node tools/pr-nachrechnen.mjs <PR>`: Exit 0 mergen,
  Exit 1 Kette abwarten und erneut aufrufen, Exit 2 Meldung lesen (UNKNOWN: kurz warten, erneut), Exit 4 „PRÜFER VERLANGT ÄNDERUNG“
  (letzter Prüfer-Kommentar „ändern“, danach kein Commit, seit 12.11.2026, `tools/pr-nachrechnen-pruefer.mjs`): nicht mergen, Nachbesserung abwarten
  (PR 3393 und 3398 gingen am 10.11. so ungeprüft durch); ein späteres „ok“ für den jetzigen Kopf hebt die Sperre auf. Nach „Dirigent entscheidet“ schreibt dieses „ok“ nie der, der mergt: E-Zeile je Kopf, Daniel gibt „E<n> ja“ (Lehre 194/197). Ausnahme (Daniel, „E170 ja - permanent lösen“, 16.12.2026): Blieb nur offen, dass der Prüfer ein CI-Log nicht abrufen konnte, lese ich die Ergebniszeilen selbst aus dem Job-Log und schreibe ohne neue E-Zeile dieselben zwei Kommentare: das „ok“ mit Lauf-ID und Zitat, dann `## Nachtrag (Abnahme Dirigent, E170 dauerhaft) für <kopf>`; jede andere offene Auflage braucht eine E-Zeile; `prueferSperre` wird dafür nicht aufgeweicht. Nach „E<n> ja“ braucht es **zwei** Kommentare auf denselben Kopf: das Prüfer-„ok“ (hebt die Sperre) und den Abnahme-Nachtrag `## Nachtrag (Abnahme Dirigent, E<n>) für <kopf>` (setzt das APPROVE, Job `abnahme` in `pr-pruefer-nachtrag.yml`); mit dem ok allein endet der Merge mit „base branch policy prohibits the merge“ (01.12.2026, 5628). Darum kein
  `--auto` für Code-PR (Stufe 0 eingeschlossen); auch `tools/pr-einreichen.sh` setzt keinen mehr (PR 1609), Sammler mergen per App-Token. Die Auto-Merge-Absätze (hier oben und in `merge-vorbedingungen-ci-pruefer.md`) gelten nur noch für ältere PR, an denen er noch gesetzt ist. Nach jeder Konfliktauflösung `check:vor-commit` (tsx prüft keine Typen),
  und gepusht wird erst, nachdem `ENDE 0` gelesen ist, nie in derselben Befehlskette. Nie `git checkout --ours/--theirs`
  auf eine Datei mit Konflikt: Das verwirft auch die konfliktfreien Stellen der Gegenseite (15.10.2026, Manifest
  verlor `netflix-zurueckgestellt.js`). Nur den Konfliktblock auflösen.
  Der Merge-Commit enthält nur die Konfliktauflösung; eine Prüfer-Auflage kommt als eigener Commit danach (kein Evil Merge, 13.10.2026).
  Nach einem Auto-Merge prüfen, ob für den Merge-Commit ein Push-Workflow lief (`gh run list --limit 3`);
  sonst `gh workflow run deploy.yml` (PR 824, 11.10.2026: kein Deploy ausgelöst).
