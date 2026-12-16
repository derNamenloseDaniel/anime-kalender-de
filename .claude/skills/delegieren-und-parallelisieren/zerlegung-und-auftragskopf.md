# Zerlegungsregel und Auftrags-Vorflug

*Teil des Skills `delegieren-und-parallelisieren` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: beim Aufteilen in parallele oder aufeinanderfolgende Aufträge und vor dem Versand eines Auftrags.*

## Zerlegungsregel für den Leitagenten

- **Parallel** nur bei getrennten Dateien/Modulen (kein gemeinsamer Schreibpfad, keine Abhängigkeit der Ergebnisse). Jeder Teilbauer bekommt einen eigenen Worktree. Teilen sich zwei parallele Aufträge eine Ansicht oder Datenquelle, nennt jeder Auftrag den anderen PR samt gemeinsamer Quelle und verlangt den Zusammenspiel-Testfall von Anfang an (2297/2298, 28.10.2026).
- **Nacheinander**, wenn ein Teil die Ausgabe des anderen braucht oder beide dieselbe Datei, dieselbe generierte Datei (`public/data/*`) oder dieselbe Funktion berühren. Im Zweifel nacheinander.
- **Cloud-Aufträge (16.11.2026):** Jeder Auftrag sagt wörtlich „Auto-Merge nie einschalten, du mergst nie“; nach jedem neuen PR einer Cloud-Sitzung `auto_merge` lesen (PR 4052 ging ohne Abnahme auf main). Cloud-Sitzungen haben keinen Browser: Aufträge mit Bildern oder Browser-Messung gehen an einen lokalen Bauer; kurz nach dem Start den Lauf lesen.
- **Hängt ein Auftrag an einem PR, prüfe ich vor dem Start `state == MERGED`** (`gh pr view N --json state`), nicht „Merge gesetzt“: Auto-Merge kann am CI-Prüfer hängen bleiben (14.10.2026: Bauer wartete 30 min auf einen offenen PR und endete ohne Arbeit). Sonst bleibt der Auftrag im Vorrat. Vor jedem Start aus einer Vorratsdatei zusätzlich `gh pr list --state merged --search '<stichwort>'` — 30.10.2026 lief ein Bauer auf einen Auftrag, den PR 2386 zwölf Stunden vorher erledigt hatte.
- **Worktrees** legt der Leitagent an (über `isolation: worktree` seiner Bauer) und räumt sie nach der Zusammenführung auf; ungenutzte Reste meldet er.
- **Ordnernamen eindeutig, Löschen nur nach `git worktree list` (Lehre 161, 20.11.2026):** Jeder Auftrag nennt einen Worktree- oder Klon-Ordner, den kein paralleler Auftrag verwenden kann (Rolle + Thema + Runde, z. B. `github-name-bauer`, `mod-schnellweg-r2`). Kein Agent löscht einen Ordner unter `C:/code/_worktrees/`, ohne ihn vorher in `git worktree list` als seinen eigenen erkannt zu haben. Anlass: der Umbenennungs-Agent löschte den gleichnamigen Worktree `github-name` des Bauers samt 84 uncommitteter Änderungen.
- **Konflikt:** Er löst keinen Inhaltskonflikt still. Er meldet Dateien, beide Seiten und seinen Vorschlag; entscheiden tue ich.
- Er meldet **einen** Bericht: Diff-Überblick (Dateien, Zeilen), Prüfergebnis je Teil, offene Punkte. Zusammengeführt wird in einen Ergebniszweig/PR, nie auf main.

## Auftragsvorlage (schlank, seit 20.10.2026; die festen Regeln stehen in den Agent-Definitionen)

Meldet Daniel einen falschen oder fehlenden Eintrag, steht im Auftrag zuerst die Datenkorrektur allein als eigener kleiner PR, Wächter und Klasse als zweiter (09.11.2026, Yaiba PR 3298: 47 min bis live). Der Auftrag nennt die Einreichhürden: vor `pr-einreichen.sh` committen, bei `data/curated/`-Änderungen eine Patch Note mit Nutzen-Titel und Untertitel (03.12.2026, PR 5798).

**Auftrags-Vorflug (05.12.2026, Prüftisch Delegation: 8 von 38 Lehren aus falschen Vorbedingungen):** Vor jedem Agenten- oder Routinenauftrag den Auftragstext in eine Datei schreiben und `node tools/auftrag-vorflug.mjs <datei>` fahren; jeden Befund (nicht versionierter Pfad, gemergter oder geschlossener PR, mögliche Doppelarbeit, fehlendes npm-Skript) klären, bevor der Agent startet.

Liegt ein Plan nur lokal (daniel-zum-abarbeiten/berichte/, nicht auf main), stehen die nötigen Planabschnitte wörtlich im Auftrag — Cloud-Bauer sehen nur main (PR 5363, 29.11.2026).
