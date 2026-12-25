## Neue große Datendatei: erst die Zeile, dann die Datei (25.12.2026)

**Regel:** Bringt ein PR eine neue Datei über 50 KB unter `data/` mit, geht ihre Zeile in `tools/quellen-liste.sh` vorher in einem eigenen kleinen PR nach main. Eine Zeile ohne Datei ist in der Liste erlaubt.

**Warum:** Der Prüfer kürzt Datendateien nur nach der Liste auf main (`pr-diff-bauen.mjs`, Skript und Liste kommen nie aus dem PR). Steht die Zeile erst im PR, liegt die Datei ungekürzt im Diff, und nach 400000 Byte ist Schluss. Das Urteil lautet dann zwingend „aendern“.

**Anlass:** PR 8149 (Animationsfilme, 4,6 MB). Der Prüfer sah 3 von 34 Dateien. Die Vorprüfung beim Einreichen warnte nicht, weil sie die Liste aus dem Zweig las; seit dem 25.12.2026 liest sie `origin/main` (`quellenDesPruefers` in `tools/pr-vorpruefung-diffgroesse.mjs`).

**Dazu gefunden:** `gh pr diff` bricht seit gh 2.108 ab, sobald ein Steuerzeichen im Diff steht. Es genügte ein U+0085 am Ende einer TMDB-Beschreibung. Jeder Aufruf in `tools/` trägt deshalb `--allow-escape-sequences` (`tools/gh-job-log-schalter.test.mjs`). `gh api …/pulls/<nr>/files` ist nicht betroffen, dort lief der Abruf durch.
