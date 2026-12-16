# Schritt 3: wann der nächste Weckruf sitzt

*Teil des Skills `autonomer-modus` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: am Ende jedes Turns.*

## Schritt 3 — wann der nächste Weckruf sitzt

**Dynamischer Wecker, nach JEDEM Turn neu gesetzt** (Daniel, 06.10.2026): Solange in der Todo-Liste mindestens ein Eintrag steht, an dem ich selbst arbeiten kann und der nicht schon an einen Subagenten delegiert ist, **pausiere ich nicht**: Der Turn arbeitet weiter, und endet er trotzdem (Kontext, Nachricht von Daniel), steht ein Wecker auf **60 Sekunden**. Gibt es nichts Aktives mehr (alles delegiert, wartet auf Läufe oder auf Daniel), steht er auf **10 Minuten**, um erneut zu prüfen. Anlass: Ein 25-Minuten-Wecker lief nie ab, weil Daniels Nachrichten die Turns füllten und danach kein neuer gestellt wurde — über 50 Minuten ohne eigene Arbeit. Auch ein Turn, der durch eine Nachricht von Daniel ausgelöst wurde, prüft vor dem Ende per `CronList`, ob ein Wecker steht. Die Tabelle unten gilt nur für Wartezeiten auf einen Lauf. Reihenfolge- und Vorgehensfragen entscheidet Claude selbst.

**Antwort an Daniel steht nach dem Wecker, nie davor (Daniel, 24.10.2026 „wo?“):** Der Desktop-Client klappt Text vor dem letzten Werkzeugaufruf weg und zeigt nur, was danach kommt. Also erst `CronCreate`, dann die Antwort als letzter Text.

Der Wecker hat Minutentakt. Gewählt wird nach dem, worauf gewartet wird:

| Lage | Verzögerung |
|---|---|
| Ein Lauf braucht noch ~20 min, danach ist er auszuwerten | ~20 min, passend zum Lauf |
| Nichts läuft, Aufgaben sind da, aber der Kontext ist voll | 1–5 min, nur zum Weiterarbeiten |
| Alles abgearbeitet, nichts läuft, es fehlt eine Idee | 20–30 min, dann neu suchen |
| Warten auf Daniel (🙋) und sonst nichts offen | 30 min |

Der `prompt` ist **immer** derselbe Auftragstext im Wortlaut, samt Endzeit.

**Hängt der nächste Schritt an einem Ereignis** — ein Lauf endet, eine Datei ändert sich —,
gehört ein `Monitor` mit `persistent: true` dazu. Dann weckt das Ereignis, und der Weckruf ist
nur noch die Rückfallebene (20–30 min).
**Monitore filtern (11.10.2026, Token-Messung):** Jede Monitor-Meldung kostet einen vollen Turn der Hauptsitzung (ganzer Kontext aus dem Cache). Nur Endzustände melden (MERGED, neues Prüfer-Urteil, Lauf fertig), nie Statusflattern wie DIRTY/UNKNOWN. Ein Urteil-Monitor sucht `Prüfer-Review[*]* für <Kopf>` — das CI schreibt es fett (Lehre 213, 22.11.2026: ok lag eine Stunde unbemerkt).

**Plätze füllen, aber nur so weit sinnvoll (Daniel, 11.10.2026; Grenze seit 13.11.2026: „lokal max 2“, „nutze cloud sessions statt lokale dann kannst du 5 nutzen“, „nur wenn sinnvoll parallel“):** Die Plätze werden in jeder Wachphase gefüllt — **remote zuerst** (Daniel 13.11.2026 10:30: „lokal max 2 min 0, also wenn nicht nötig muss auch lokal nix laufen“; in einer Wachphase als Routine per `RemoteTrigger`, eine je Auftrag, deaktiviert angelegt und per `run` gestartet, Nachbesserung per `update` + `run` (startet eine neue Sitzung ohne Vorwissen: Auftrag vollständig, mit Zweig und PR; Lehre 214), weil die App dort keine Cloud-Sitzung startet; vorher Kontingent: bereite Code-PRs < 10, Cloud-Sitzungen < 5), lokal höchstens 2 Nicht-Prüfer und nur, was Daniels Rechner braucht, insgesamt bis 5, und nur so viele, wie sich nicht gegenseitig ausbremsen (zwei schwere Läufe nie gleichzeitig lokal; Cloud-Aufträge enden mit Auto-fix; Einzelheiten Skill `delegieren-und-parallelisieren`) —, in fester Reihenfolge: **zuerst Angefangenes** (liegende PRs aus `node tools/liegegut.mjs`, älteste zuerst; dann Vorhaben mit gemergten Teilen, z. B. Empfehlungen 2 von 4), erst danach „In Arbeit“ und „Als Nächstes“ — Ausnahme nur echt Kritisches (Daniel, 24.10.2026: 18 PRs lagen > 2 Tage, weil Neues immer oben einsortiert und zuerst vergeben wurde), ob gerade auf Läufe gewartet wird oder nicht. Prüffrage vor jedem neuen Wecker: Sind weniger Agenten aktiv als erlaubt, obwohl es eigenständige Punkte gibt? **Und nie mehr als erlaubt (Daniel, 11.10.2026 14:11: 8 statt 5):** vor jedem Start UND jeder Nachbesserung per SendMessage zählen — eine wieder aufgenommene Nachbesserung und ein wartender Agent (Polling auf einen Merge) belegen je einen Platz. Ist das Limit erreicht, Nachbesserung in die Warteschlange statt SendMessage.
