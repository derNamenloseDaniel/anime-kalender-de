## Vor dem Merge nach zug laufen die Prüfungen, die am PR und an zug hängen (22.12.2026)

**Anlass.** PR 7788 brachte `tools/daten-detektiv-regeln-rundgang.test.ts` mit, PR 7795 änderte eine Datei, die dieser Test mittelbar importiert. Beide Ketten waren grün, beide PRs hatten keine gemeinsame Datei; zusammen war `zug` rot. Die Regel „gleiche Datei auf beiden Seiten“ (F176) sieht Import und Importiertes nicht.

**Regel.** Liegt der Kopf hinter der zug-Spitze, rechnet `tools/zug-tests.mjs` den Stand „zug + PR“ in einem Wegwerf-Repo und fährt die Prüfungen der Kette, die an einer Datei des PR **und** an einer seit der Merge-Basis auf zug geänderten Datei hängen. Hängt eine Prüfung nur an einer Seite, hat zug bzw. die Kette sie schon in diesem Zustand gesehen. F176 bleibt: Der Kopf muss die Spitze nicht enthalten.

| Ergebnis | `pr-nachrechnen` / `pr-mergen` | Nacht-Merger |
|---|---|---|
| alle grün oder nichts betroffen | Exit 0 | merget |
| zweimal rot, auf zug allein nicht rot | Exit 10, nennt die Prüfung | `NICHT GEMERGT … ZUG-TESTS ROT`, zieht zug nach: die Prüfung wird in der Kette am PR rot |
| auf zug allein schon rot | zählt nicht, Warnzeile | ebenso (sonst käme auch die Reparatur nicht durch) |
| Frist (240 s) reicht nicht, git, Pakete, Graph oder Trennung scheitern, keine Prüfung läuft grün | Exit 6 | zieht zug nach, die Kette fährt dann alles |
| dasselbe, aber der Kopf ist selbst ein Nachzug, höchstens 6 h alt | Exit 0 mit `⚠ WARNUNG` | merget mit Warnzeile; sonst käme der PR nie an |

**Welche Prüfung hängt woran.** `tools/abhaengigkeits-graph.mjs` liest Importe (auch `@shared/`, ohne reine Typ-Importe); in Prüfdateien und Shell-Skripten dazu genannte Repo-Pfade. Nicht gesehen: `data/`, `docs/`, `public/`, Prüfungen über ganze Ordner (Zähl-Ratschen), Union-Listen und der Typcheck. Eine Datei, deren Änderung für andere nichts ändert (nur Kommentar, Typ oder `export` dazu), verbindet nicht; was dadurch entfällt, steht im Protokoll ([Tempo und Auswahl](zug-tor-startet-wie-check-logic-24-12-2026.md)). Dort zeigt sich ein Bruch weiter erst nach dem Merge.

**Gemessen** (30 zuletzt gemergte PRs, echte Köpfe gegen die zug-Spitze vor ihrem Merge): 7 enthielten die Spitze, 10 hatten keine betroffene Prüfung (rund 1 s), 12 passen in die Frist, 1 (PR 7770, 550 Prüfungen) bekäme einen Nachzug. PR 7795 nachgestellt: 61 Prüfungen, 85 s auf 4 Kernen, genau die eine rot.

**Nacht-Merger.** Er läuft ohne `npm ci`; Auswahl und Merge brauchen keine Pakete, erst vor dem ersten echten Prüflauf installiert das Tor sie im Wegwerf-Repo, je Fassung von `package-lock.json` einmal. Code aus dem PR läuft nur in einer Kapsel unter einem fremden Benutzer, der weder an den Merger noch an seinen Checkout kommt ([eigener Abschnitt](nacht-merger-pr-code-nur-in-der-kapsel-23-12-2026.md)); hält die Trennung nicht, läuft keiner. Aus einem Fork läuft er gar nicht. Reicht die Zeit bis zum Job-Ende nicht (510 s Obergrenze je PR), kommt der PR im nächsten Lauf dran.

Tests: `tools/zug-tests.test.mjs` (Fall 7788/7795 in beiden Reihenfolgen, echtes git), dazu je ein Test neben jedem Modul (`tools/zug-tests-wahl.test.mjs`, `tools/zug-tests-lauf.test.mjs`, `tools/zug-tests-buehne.test.mjs`, `tools/abhaengigkeits-graph.test.mjs`, `tools/ohne-wirkung.test.mjs`, `tools/nacht-merger-zugtests.test.mjs`); Mutanten `tools/mutationen/zug-tests.json`, `zug-tests-tempo.json`, `ohne-wirkung.json`.
