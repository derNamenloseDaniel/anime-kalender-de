# Merge-Vorbedingungen und CI-Prüfer

*Teil des Skills `selbst-entscheiden-und-mergen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bevor ich einen PR mergen will.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

- **Kein Merge auf main, solange ein Deploy einen erwarteten Live-Fix trägt (26.10.2026):** Ein push-Deploy bricht den laufenden ab (Gruppe `pages`); der Merge von PR 2108 warf den Appraisal-Deploy nach 10 min weg. Vorher `gh run list --workflow deploy.yml -L 1` — läuft er und wartet Daniel auf seinen Inhalt, Merge danach.
- **Erste Zeile des CI-Prüfers (seit 18.10.2026):** „ok“ allein heißt Pflicht-Checks des Kopfes grün; „ok, Checks rot/laufen noch/Stand unbekannt“ ist keine Merge-Freigabe — erst den Check-Stand klären.
- **Check-Stand maschinell lesen (Lehre 62, 14.11.2026):** `gh pr checks N --json name,bucket` statt `awk` auf die Textausgabe — Check-Namen enthalten Leerzeichen, die Spalten verrutschen. Mergebereit heißt `bucket` nirgends `fail`/`pending` und `mergeStateStatus == CLEAN`. Kette grün, aber `REVIEW_REQUIRED BLOCKED`: Der CI-Prüfer sah die Kette noch laufen und urteilte nicht; `pr-pruefer-nachtrag.yml` startet ihn nach Kettenende selbst neu — auf dessen Ende warten, nicht mergen (Lehre 153, 18.11.2026, PR 4210).
- **Gesetzter Auto-Merge ist kein Merge (13.10.2026):** Der CI-Prüfer läuft nach jedem Push neu und kann
  „aendern“ sagen; dann hängt der PR still auf BLOCKED (1069 und 1074 je 20 min). In der nächsten Wachphase
  `reviewDecision` lesen; bei CHANGES_REQUESTED den letzten Prüfprotokoll-Kommentar holen
  (`gh api repos/<repo>/issues/<N>/comments -q '.[-1].body'`). Bei DIRTY löst ein Merge von main den Konflikt, kein Rebase; danach vor dem Push `node tools/pr-vorpruefung.test.mjs` — ein konfliktfreier Merge kann `tools/check-*-liste.txt` unsortiert hinterlassen (2289, 28.10.2026: Kette rot, eine Prüfrunde verloren).
  Ein PR, der eine Prüfung über das ganze Repo neu rot schaltet, wird nur gemergt, wenn seine Kette gegen den aktuellen main-Kopf lief, sonst erst main einmergen (09.11.2026: #2950 schaltete `mutationsanker --alle` rot, main nach #3196 war rot, Fix #3260).
  Der Check „Prüfer-Review“ steht auch bei „aendern“ auf **pass** — `gh pr checks` sagt darüber nichts (1133: 13 min
  für grün gehalten, 13.10.2026). Darum in jeder Wachphase statt `gh pr list` einmal:
  `gh pr list --json number,reviewDecision,mergeStateStatus -q '.[]|"\(.number) \(.reviewDecision) \(.mergeStateStatus)"'`.
- **Nachrechnen und Mergen in einem Hintergrund-Wächter (20.10.2026, 1612: drei Wiederöffnungen):** main bekommt alle
  ~10 min einen Daten-Commit, die Kette braucht ~6 min. Darum wartet ein Wächter (`for i in $(seq …)`) auf das Kettenende,
  ruft `pr-nachrechnen` und mergt bei Exit 0 plus `APPROVED CLEAN` sofort — fertig als
