<!-- Fortsetzung von „Vor dem Commit“ (Teil 2 von 3), Teil 1: vor-dem-commit.md -->
**Eine Prüfung, die `public/data` liest, gehört nicht nach `check:logic`, sondern in `tools/check-bestand-liste.txt` (`check:bestand`, läuft im Bestandsbau über `tools/commit-data.sh`) — `check:logic` lehnt sie ab (12.10.2026).** Anlass: Der Bestand liegt hinter neueren Rohdaten zurück; am 12.10. hingen fünf freigegebene PRs 1–2 h fest, weil `check-anisearch-katalog-abgleich` (aniSearch-Brücke vom Sammellauf) in der PR-Prüfkette rot war, ohne dass ein PR etwas dafür konnte. Der Wächter sitzt in `tools/check-logic-alle.mjs` (`tools/bestand-sperre.cjs` verbietet jeder Prüfung und ihren Unterprozessen den Lesezugriff auf `public/data`; Gegenprobe `tools/check-logic-ohne-bestand.test.mjs`). Altlasten stehen mit Frist in `tools/check-logic-bestand-ausnahmen.json` und müssen gestrichen werden, sobald sie nicht mehr lesen; `hoechstens` sinkt nur. Gemischte Prüfdatei: den Bestandsteil als `pipeline/check-<name>-bestand.ts` abtrennen (Muster: `check-kachel-anbieter-bestand.ts`). Stand 12.10.2026: 18 Bestandsteile und 2 ganze Prüfungen umgezogen (20 in `check-bestand-liste.txt`; Stand 12.12.2026 stehen dort 129 Einträge, gezählt ohne Kommentar- und Leerzeilen), zwei Ausnahmen (Handbeleg-Tor in `check-logic.ts`, `check-kanal-abgehakt.ts`). Prüfungen, die vom Sammellauf erneuerte Rohdaten unter `data/` lesen (z. B. `anisearch-eintraege.json`, `kennungen.json`), sind noch nicht ausgelagert (Folgeposten).

**Neuer Check = neue Zeile in `tools/check-logic-liste.txt`** (nicht in `package.json`; `tools/check-logic-alle.mjs` führt die Liste der Reihe nach aus). Die Sortierpflicht (11.10.2026) ist seit 04.12.2026 entfallen (Q7b): `merge=union` brach sie bei parallelen Zeilen, `check-logic-alle.mjs` meldet nur noch Dubletten; die Zeile gern an die passende Stelle setzen (Zweige an anderer Stelle kollidieren nicht, 10.10.2026 mit `git merge-file` gemessen). Seit 13.10.2026 führt `.gitattributes` die Liste mit `merge=union` zusammen (lokal bei Merge und Rebase, in der Probe ohne Konflikt; ob GitHubs eigener Merge das Attribut liest, ist nicht belegt): zwei Zweige mit verschiedener Zeile an derselben Stelle ergeben beide Zeilen, bei Merge in der Reihenfolge „unsere, ihre“ — die Reihenfolge ist egal (seit 04.12.2026, `tools/liste-union-merge.test.mjs`); dieselbe Zeile doppelt meldet `check:logic` als „mehrfach“ (`tools/check-logic-liste.test.mjs`). **Neuer Test `tools/<name>.test.mjs` = nur die Datei anlegen:** `tools/tests-alle.mjs` (in `check:workflows`) führt jede `tools/*.test.mjs` aus, kein Eintrag in `package.json`. Mit `node tools/tests-alle.mjs --alle` laufen alle durch und am Ende steht die Liste der roten (seit 12.10.2026). **Vergessene Prüfungen (12.10.2026):** `check:logic` wird rot, wenn eine `check-*.ts` oder `*.test.mjs|ts` in `pipeline/` oder `tools/` weder in `check-logic-liste.txt` / `check-bestand-liste.txt` noch in einem `package.json`-Skript steht und keine `tools/*.test.mjs` ist (`tools/check-logic-vollstaendig.mjs`); eine bewusste Ausnahme steht mit Grund in `tools/check-logic-liste-ausnahmen.txt` (heute: `pipeline/check-invarianten-kanal.ts`, nur Proben-Bibliothek).

**Auch ein reiner Daten-Commit läuft durch `check:logic`.** Am 15.09.2026 gingen im Durchgang
morgens mehrere Handbeleg-Commits ohne Prüfkette raus; zwei davon (FGO 1–22 bei 21 Folgen,
Shiboyugi 1–12 bei 11) hoben „Handbelege über der Folgenzahl" von 8 auf 10, und **jeder Deploy
blieb von 07:55 bis 11:30 rot**. Bemerkt wurde es erst beim nächsten Code-Commit. Eine Zeile in
`data/dub-confirmed.yaml` ist für die Zusicherungen genauso Code wie eine Zeile in `build.ts`.
Und beim Beheben: **Eine Schwelle nicht auf den Messwert des Augenblicks senken.** Ich setzte
sie danach von 8 auf 5, und der nächste Bau machte den Deploy sofort wieder rot, weil er zwei
Zuordnungsaufträge aus demselben Durchgang als Belege übernahm. Dazu kam, dass ich beim
Aufräumen einen roten Lauf gelöscht habe, ohne ihn anzusehen: **Vor `gh run delete` wird jeder
einzelne Lauf angesehen, nicht die Liste der roten von heute.**

**Ein Aufruf statt einer Liste zum Abtippen** — und der Grund ist ein Fehlschlag
vom 06.09.2026: In der Liste, die hier stand, fehlte `check:workflows`. Der
CI-Lauf fährt ihn, die Kette hier nicht, und so gingen **drei Deploys
hintereinander** rot, weil eine neue Datendatei nicht in `tools/quellen-liste.sh`
stand. Eine Kette, die man von Hand zusammensetzt, ist genau um die Glieder
kürzer, an die man gerade nicht denkt.

Was darin läuft, in dieser Reihenfolge:

```
data:validate · check:logic · check:workflows · typecheck · check:worker
check:hooks · check:extension · check:wiedervorlage · check:zugangsart · build
```
