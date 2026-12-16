# Ticket abnehmen gehört zum Merge; Nacht-Merger

*Teil des Skills `selbst-entscheiden-und-mergen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: nach dem Merge und bei rotem main.*

*Fortsetzung eines Abschnitts der früheren Gesamtdatei.*

- Merge auf `main` erst, wenn kein Bestandslauf läuft (sonst Doppelbau); Zweig-Push ist jederzeit ok.
- **Ist main an mehreren Stellen rot, gehören die Fixes in einen PR** — jeder Einzel-PR bleibt sonst an der jeweils anderen roten Stelle hängen, und die Regeln sperren den Merge (26.10.2026: Kachel-Fix #2096 und Wächter-Fix #2098 blockierten sich, #2100 bündelt beide Commits). Vor dem Start eines Fix-Bauers fragen: Welche Ketten sind auf main rot, und deckt dieser PR alle? Bei rotem main steht der Fix-PR in der Merge-Reihe vorne; andere PRs erst danach (Vorschlags-Ledger, 01.11.2026). **„Vorne“ heißt: sofort einzeln `merge-reihe.sh <PR>` neben der laufenden Reihe** (einzige Ausnahme von „keine zweite daneben“) — der Nachschub hängt hinten an; 05.11.2026 lag 2913 (Fix für roten Bestandsbau) freigegeben hinter 30 PRs, Bestand 2,5 h rot. Vor jedem Nachschub fragen: Behebt dieser PR einen roten Lauf auf main?

## Ticket abnehmen gehört zum Merge (Daniel, 11.10.2026)

Agenten erstellen nur PRs und setzen ihren Sub-Task im Board auf aktiv; die Hauptsitzung mergt und nimmt deshalb auch das Ticket ab: nach Merge und Live-Messung auf erledigt, bei Prüfer-„ändern“ oder roter Messung zurück auf offen mit Grund. Befehle stehen im README des Ticket-Boards (`C:/code/ai/ticket-board`).
- **Nacht-Merger mergt Stufe 2 ohne Sondertor (Daniel, 27.11.2026, hebt F131 auf):** Kette grün, APPROVED (auch nur das Bot-Urteil) und CLEAN genügen wie bei Stufe 0 und 1; Workflow-PRs bleiben Handarbeit (`tools/nacht-merger-wahl.mjs`). Gemergte Stufe-2-PRs mit Nutzerwirkung (`data/`, `web/`, `shared/`, `worker/`, `extension/`; seit 14.12.2026, Daniel, Antwort F-a) tragen danach das Label `nachpruefung-offen`, reine tools-/docs-PRs nicht — der volle Prüfer läuft dann als Nachprüfung, Urteil als Kommentar („Nachprüfung: ok / Mängel“), Mängel gehen als Fix-PR auf main. Ich warte also nicht mit dem Prüfer-Start auf den Merge, rechne aber damit, dass der Merger schneller ist (29.11.2026, PR 5352).
- **Prüfstufe 2 erst nach CI-Urteil in den Nachschub (09.11.2026):** Ein PR der Prüfstufe 2 kommt erst in den Nachschub der Merge-Reihe, wenn der CI-Prüfer auf demselben Kopf geurteilt hat.
- **Lehre 85 (14.11.2026, Nachtrag-Pflicht seit 27.11. hinfällig, Patch-ID-Weg bleibt):** Wer einen Stufe-2-PR auf main bringt oder eine Nachbesserung abnimmt, schreibt im selben Zug den Nachtrag zum neuen Kopf (sonst überspringt ihn der Nacht-Merger; `liegegut` meldet Signal 12). Bei reinem main-Merge belegt die gleiche Patch-ID den unveränderten Inhalt: `git diff <alt-basis> <alt-kopf> | git patch-id --stable` (`<alt-basis>` = `git merge-base <alt-kopf> <kopf>^2`) gegen `git diff <kopf>^2 <kopf> | git patch-id --stable`.
