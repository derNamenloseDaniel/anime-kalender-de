# Auftragsvorlage 2: Wortlaut, Anfragebudget, Vorrat

*Teil des Skills `delegieren-und-parallelisieren` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: wenn Daniels Wortlaut, ein Anfragebudget oder ein Vorrat-Auftrag im Spiel ist.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

**Daniels Wortlaut im Auftrag (22.11.2026, Lehre 212):** Geht ein Auftrag auf eine Meldung oder einen Wunsch von Daniel zurück, steht sein Satz wörtlich im Auftrag, und die Abnahme hält das Ergebnis dagegen, nicht gegen meine Zusammenfassung. Verwirft ein Bauer einen Weg, den der Wortlaut verlangt, geht das als F-Zeile an Daniel statt in den Merge (Horizonte: PR 4403 baute Staffelreiter statt eigener Einträge, Daniel meldete es zwei Tage später erneut). **Nachträge aus dem Chat zählen genauso (Lehre 271, 24.11.2026):** jeder Satz, den Daniel nach dem Start nachschiebt, kommt mit Uhrzeit wörtlich in den laufenden Auftrag (Routine: `update`), in die PR-Beschreibung bzw. den Nachtrag, und die Abnahme hakt ihn Satz für Satz ab (der Tooltip-Wunsch 20:25 fehlte im Auftrag zu PR 4907).

**Anfragebudget (16.11.2026, Lehre 110):** Aufträge, die über Läufe oder Logs zählen, nennen ein Anfragebudget (Richtwert 500) und laufen nacheinander; das GitHub-Stundenkontingent (5000) teilen sich alle Werkzeuge; bei `RemoteTrigger` create/update erzwingt `.claude/hooks/routine-budget-sperre.js` die Zeile „Anfragebudget: höchstens <n> GitHub-REST-Abrufe.“ und seit 10.12.2026 (Lehre 290) den Satz „Keine Fragen im Chat …“ (selbst entscheiden, Offenes als Kommentar an PR oder Issue, Befehle mit Freigabe-Abfrage weglassen) im Auftragstext (05.12.2026).

**Vorrat-Aufträge vor der Vergabe gegen main lesen (15.11.2026, Lehre 91):** Vor jeder Vergabe aus `daniel-zum-abarbeiten/vorrat/*.md` greppe ich die genannten Bezeichner auf main und lese `daniel-zum-abarbeiten/cloud-register.json` gegen die Auftrags-ID — ein Auftrag von 01:25 war um 10:59 schon gemergt (PR 3909), trotzdem lief ein Bauer los.

**Vorgabe zu einer geteilten Funktion (16.11.2026, PR 4045):** Schreibt der Auftrag das Verhalten einer Funktion vor, die mehrere Stellen aufrufen, lese ich vorher ihre Aufrufer (`git grep` auf den Funktionsnamen); „bei 404 ein Neuversuch“ hätte die Abrufe getroffen, für die 404 die normale Antwort ist. **Weiche in einem Skript (03.12.2026, PR 5805):** Schreibt der Auftrag eine Weiche in einem Skript vor, belege ich vorher mit `grep -l <skript> .github/workflows/*.yml`, wer es im Betrieb aufruft, und mache den Auftrag dort fest; der Auftrag nannte `commit-data.sh` (nur Bestandsbau) statt `quellen-pr.sh` (12 Sammler-Workflows).

**Zielzahl vor Auftrag an der Untergrenze messen (27.10.2026, 2166):** Steht eine Grenze im Auftrag („Index < 150 kB“), messe ich vorher mit einem Befehl, was der kleinste mögliche Inhalt wiegt — die Suchnamen allein lagen bei 250 kB gzip, das Ziel war unerreichbar und kostete eine Runde.

**Fund vor Auftrag nachmessen (25.10.2026):** Ein Fund aus einer Liste (Detektiv, Analyst, Agenten-Nebenbefund) mit Behauptung wie „Dublette“ oder „fehlt“ wird vor dem Bauer-Auftrag mit einem Befehl gegen `titles.json` bzw. die Quelle geprüft — die Dr.-Stone-„Dublette“ war eine zurückgezogene News und kostete einen Bauer-Lauf. Gilt auch für Zahlen und Ursachen vom Vortag (Lehre 155, 19.11.2026): im Auftrag als „zu prüfen“ markieren und vor dem Auftrag an der Quelle nachmessen.

**Textanker statt Zeilennummer (01.11.2026, Prime-PoC):** Stellen in Dateien nennt der Auftrag mit einem zitierten Satzanfang, nicht mit „Zeile 318“ — main verschiebt Zeilen zwischen Auftrag und Start.

**Anlass-Titel: Bau-Effekt messen (11.11.2026, PR 3484):** Nennt ein Auftrag einen Anlass-Titel, misst die Abnahme dessen Bau-Effekt (`bau-vergleich`), nicht nur die Funktion — von 139 Folgestaffel-Einträgen wirkten im Bau nur 18.

**Widerspruch zweier Anzeigen: Frage statt Richtung (30.10.2026, 2427):** Zeigen Kachel und Panel Gegensätzliches, nennt der Auftrag nicht die Seite, die „recht hat“, sondern verlangt zuerst den Beleg, welche Aussage die Quelle stützt (widerlegter Termin ≠ widerlegte Ankündigung).

**Abrufe bei einem Anbieter: erst `docs/wissen/quellen.md` auf Verbote lesen (12.11.2026, PR 3557):** Joyn: kein eigener Abruf, TDM-Vorbehalt; Amazon: keine Agenten-Abrufe. Der Akira-Auftrag erlaubte einen Joyn-Abruf, der Beleg musste korrigiert werden.
