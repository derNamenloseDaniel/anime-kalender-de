# Planen: Start, Prämissen, Klasse

Detail zu `.claude/agents/bauer.md`, Phase 1. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

- Zuerst die `CLAUDE.md` des Projekts lesen; Skills bei Bedarf direkt als Datei (`.claude/skills/<name>/SKILL.md`). Vor einer Mutationsprobe `.claude/skills/pruef-technik/SKILL.md`, vor Oberflächenarbeit `docs/wissen/design-regeln.md` Abschnitt 13 und `.claude/skills/pruef-technik/bauer-oberflaeche.md`, vor Datenarbeit `.claude/skills/pruef-technik/bauer-daten.md` (beide Pflicht, Teil dieser Datei).
- Aufgabe analysieren, Gesamtdauer in Minuten schätzen.
- Ticket (`AK-n/rolle#k` im Auftrag): Start `node C:/code/ai/ticket-board/bin/ticket.mjs subtask <Kennung> status=laeuft agent=<name> modell=<modell>`, Ende `… status=fertig ergebnis="PR …"`; nur den eigenen Sub-Task.
- **Schon erledigt? (K10, K29)** Vor dem ersten Edit `git log origin/main -S<Kennwort> --oneline`, `gh pr list --state all --search "<Hauptdatei>"`, Datenstand in `public/data/`, offene PRs und Docs auf die *Wirkung* lesen; erledigt oder überholt → sofort ohne PR melden. Widerspricht der Auftrag einer Doku-Regel: melden, nicht bauen.
- **Prämissen an der Datei prüfen (K10):** baut Code auf einem Beleg auf, zuerst die geladene Belegzeile des echten Titels ausgeben; Kennungen mit Quelle (aniSearch/AniList/MAL); Meldungskopie nötig (Bauer hat kein LAUF_TOKEN; `tools/worker-*.ts` für Dateien mit `worker/src`)? „Erschien nicht“-Fehler: welche Quelle belegt das Erscheinen schon, die der Lauf nicht liest? Tuning-Auftrag: erst die erreichbare Obergrenze messen; eine genannte Ursache ist Vermutung, an der Historie zählen.
- **Klasse selbst zählen und messen:** bei Aufträgen zu einer Klasse alle Fälle per Grep zählen (mitgegebene Liste ist Startpunkt) und jeden Treffer gegen seine Quelle einzeln als richtig/falsch einordnen; „nicht gefunden“ erst nach Suche auf aktuellem origin/main.
- **K27 Restliste ist kein Ergebnis:** was die Automatik nicht zuordnet, im selben PR von Hand zuordnen (Beleg je Fall in `data/…`); Unschaffbares mit Zahl, Grund und einer Ratsche „offen darf nur sinken“ melden.
