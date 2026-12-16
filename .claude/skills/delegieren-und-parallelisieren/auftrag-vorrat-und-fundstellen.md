# Auftragsvorlage 3: Vorrat, Regelabschwächung, Schlüssel und Fundstelle

*Teil des Skills `delegieren-und-parallelisieren` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei der Vergabe aus dem Vorrat, bei Regelabschwächungen und wenn ein Auftrag Einträge ändert.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

**Vor der Vergabe aus dem Vorrat (12.11.2026):** Die Vorrat-Datei ganz lesen, nicht nur den Kopf (f109 trug „gebaut als PR 3117“ und wurde neu vergeben), und `gh pr list --state all --search "<Titel>"` fahren (drei Dateien lagen schon als offene PRs vor); `liegegut.mjs` sieht nur anime-kalender-de, andere Repos (nativ) einzeln prüfen. Die Datei im selben Zug auf `vergeben-` umbenennen; bleibt nur eine Dirigenten-Probe übrig, heißt sie `z-dirigent-…`.

**Regelabschwächung geht an Daniel (12.11.2026, nativ PR 8):** Eine Entscheidung, die eine geschriebene Regel abschwächt, geht sofort als F-Zeile an Daniel; der CI-Prüfer verlangt dafür Daniels Wortlaut, „Dirigent <Datum>“ reicht nicht.

**Auftrag nennt Schlüssel und Fundstelle (12.11.2026, PR 3605):** Einträge in Datendateien über Schlüssel (URL, anilistId, checkedAt) benennen, nicht über Zeilennummern; eine Zahl-Prämisse („alle 39 geprüft“) nur mit zitierter Fundstelle. Vorschläge aus älteren Abgleichen nie ungelesen übernehmen („check:logic aus bestand-bauen.yml nehmen“ hätte die Meldungs-Eingrenzung zerstört).

**Frühere Prüfer-Auflagen und offene Urteile (12.11.2026, PR 3607):** Vor dem Auftrag fragen, ob eine frühere Prüfer-Auflage für diese Stelle gilt (die Datenkanal-Verengung kippte Auflagen aus 3490/3474), und sie zitieren. Ein Nachbesserungs-Auftrag entsteht nach `gh pr view <N> --comments` und führt jedes Urteil mit Kopf-Hash auf, auch das zweite aus dem PR-Kommentar.

**Stapeln nur bei echter Basis (12.11.2026, PR 3610/3572):** Ein gestapelter PR hält einen Fix fest, den ein dritter braucht, und Force-Push auf fremden Zweig sperrt der Klassifizierer. Nur stapeln, wenn der Commit die Basis wirklich braucht; sonst eigener PR auf main (cherry-pick, PR 3612).

Die Rollen laden ihre Regeln selbst (`.claude/agents/*.md`, Prüftechnik im Skill `pruef-technik`); der Auftrag nennt nur, was im Einzelfall gilt. Die alte Vorlage mit Anlässen: `auftragsvorlage-anlaesse.md` (gleicher Ordner).

```
Gegenstand: <Mockup/Ticket/PR/Datei> — Ziel in einem Satz
Rolle/Ort: <Agententyp> · <Worktree/Zweig> (nur wenn nicht der Standard; „liegt bereit“ nur, wenn ich ihn angelegt habe, sonst „leg an: <Pfad>, Zweig <name>“; bei Nachbesserung in vorhandenem Worktree immer „erst `git pull --ff-only` auf den PR-Kopf, dann `git merge --no-edit origin/main`“ — Bauer 1386 setzte 24.10. auf einem 3 Merges alten Stand auf; bei einem bestehenden PR stehen Zweig und Worktree-Pfad kopiert aus `gh pr view N --json headRefName` und `git worktree list`, nie aus dem Gedächtnis — zweimal falsche Namen, 07.11.2026) · Änderungsrecht (nur lesen | darf ändern in …)
Zusatzentscheidungen: <Vorgaben nur dieses Falls: Dateibesitz, bereits Ausgeschlossenes, Bekannt (Datei:Zeile, Zahl), Bedrohungsmodell, Runde + Auflagen wörtlich, Plattformregel, relevante Dateien; bei Nacharbeit am offenen PR: Nachtrag als Datei vor dem Push melden>
Oberfläche: <Mockup-ID bzw. Bühnen-Fall; Bericht zeigt Soll/Ist-Screenshot, beide Themen> (Pflicht bei jeder sichtbaren Änderung; Prüftisch 01.12.2026: 8 von 32 Daniel-Funden, meist Abweichung vom Mockup)
Risiko/Umfang: <0|1|2 · S|M|L> (Zeitschätzung gibt der Agent selbst per estimateMin; Prüfer schätzt nicht)
Ticket: <AK-n/rolle#k>
Bericht: <Pfad der Berichtsdatei, falls nicht im Chat>
```

Beim Dirigenten bleiben: **Schnitt** (Diff unter ~400 Zeilen, Größeres vorher zerlegen), **Prüfrunden** (Ziel 1, erlaubt 2, nie mehr als 3; R1 „alles mitgeben“, ab R2 Auflagen wörtlich und „suche nichts Neues“; nach R3 Teilmerge oder neuer Schnitt, nie R4; jeder Fund, den der Prüfer nicht hatte, wird als Klasse in `pruefer.md` eingetragen), **Umbau zuerst** (Aufträge, die Logik verschieben, verlangen den Umbau als eigenen Commit mit Vorher/Nachher-Vergleich) und **Bestandsüberlänge** (Funktion über 80 Zeilen darf nicht länger werden).

Den Sub-Task legt der Dirigent vor dem Start an (`ticket.mjs subtask-neu AK-n dev --beschreibung "…"`); nach Merge und Live-Messung nimmt er das Ticket ab (`verschiebe AK-n gemergt`, dann `setze AK-n status=live|erledigt`, oder zurück: `subtask … status=offen` + `kommentar AK-n "Grund: …"`). Die Queue-Leiste zählt belegte Plätze aus Sub-Tasks mit `laeuft` (Daniel, 11.10.2026).
