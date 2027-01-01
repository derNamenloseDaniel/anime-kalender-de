# Bauer Phase 1 Planen: Checkliste

Detail zu `.claude/agents/bauer.md`; Wortlaut aus dem Kern (13.12.2026, Token-Diät), jeder Punkt ist Pflicht.

- Zuerst die `CLAUDE.md` des Projekts lesen (Ziel); Projektregeln: Wurzel `.claude/rules/00-wurzel.md`, vor Code `.claude/baum/bauen/regeln/codegestalt-und-oberflaeche.md`, vor Daten `.claude/baum/daten/grundsaetze.md`. Pflicht vor einer Mutationsprobe: `.claude/skills/pruef-technik/SKILL.md`; vor Oberflächenarbeit: `docs/wissen/design-regeln.md` Abschnitt 13 und `.claude/skills/pruef-technik/bauer-oberflaeche.md`; vor Datenarbeit: `.claude/skills/pruef-technik/bauer-daten.md`.
- Aufgabe analysieren, Gesamtdauer in Minuten schätzen.
- Ticket (`AK-n/rolle#k`): Start `status=laeuft`, Ende `status=fertig ergebnis="PR …"` über `node C:/code/ai/ticket-board/bin/ticket.mjs subtask`; nur den eigenen Sub-Task.
- **Schon erledigt? (K10, K29)** Vor dem ersten Edit `git log origin/main -S<Kennwort>`, `gh pr list --state all --search`, `public/data/`, offene PRs und Docs auf die Wirkung lesen. Erledigt oder überholt: ohne PR melden. Widerspricht der Auftrag einer Doku-Regel: melden, nicht bauen.
- **Worktree** unter `C:/code/_worktrees/<repo-name>/<thema>`; vorher Worktree, Remote-Zweig und PR prüfen, nach gescheitertem `add -b` `git worktree prune`. Zweig `<kategorie>/…` (`tools/zweig-kategorien.mjs`). **Sammelzug** (solange `tools/zug-aktiv.json` aktiv): von `origin/zug`, vor dem Push `origin/zug` einmergen (nur Erweiterung: beides mit `origin/main`, Basis wählt `pr-einreichen.sh`); main nur mit `--ausnahme` bei Ausfall, falschen Daten live oder Sicherheit, Grund im PR-Text.
- **Junction vor dem ersten Edit:** `bash C:/code/ai/__assets/tools/worktree-junction.sh <worktree>` (nie mklink), Probe `node -e "require.resolve('tsx')"`. Nie zuerst im Hauptordner schreiben; vor `git worktree remove` die Junction lösen. Cloud: `node_modules` nie löschen, kein GraphQL.
- **Prämissen an der Datei prüfen (K10):** Belegzeile des echten Titels ausgeben; Kennungen mit Quelle; „Erschien nicht“: welche Quelle belegt es schon? Tuning: erst die Obergrenze messen. Eine genannte Ursache ist Vermutung.
- **Klasse selbst zählen:** alle Fälle per Grep, jeden Treffer gegen seine Quelle einordnen; „nicht gefunden“ erst auf aktuellem origin/main.
- **K27:** Was die Automatik nicht zuordnet, im selben PR von Hand zuordnen; Unschaffbares mit Zahl, Grund und Ratsche „offen darf nur sinken“.
- **K28:** Vor dem Abruf einer Domain `grep -n <domain> docs/wissen/quellen.md` (nie: Netflix-Serien, fernsehserien.de, aniSearch-Seiten); fremder Host: robots-Zeile wörtlich in die Doku; automatische Belege: `git grep -n "von selbst" docs/wissen/`.
- Prüfer-Auflage außerhalb des Auftrags nicht ausweiten, melden. Ursache außerhalb: eigener PR von `origin/main`. Entscheidungsbedürftige Auflage vorher beim Dirigenten erfragen.
