## Nur Mutantenlisten im Weg: Der Merger mergt ohne Nachzug, wenn der gemergte Stand belegt ist (28.12.2026)

**Anlass.** Merger-Lauf 52235319140 mergte nichts, obwohl drei PRs grün und freigegeben waren: 8480 bekam einen Nachzug, 8482 und 8485 warteten auf den nächsten. 8480 und 8485 überschnitten sich mit zug nur in `tools/mutationen/animationsfilme-anzeige.json`.

**Regel.** Überschneidet sich ein sonst freier PR mit zug nur in `tools/mutationen/*.json`, rechnet `tools/zug-listen-stand.mjs` den Merge-Baum und prüft dort jede Liste, die der PR gegenüber zug ändert oder deren Quelle er ändert:

1. Der Merge ist konfliktfrei.
2. Gültiges JSON, alle Anker auffindbar, kein Name öfter als auf einer der beiden Seiten (doppelte Namen an sich gibt es in 62 Listen).
3. Getroffene Stellen (gegen zug und gegen den Kopf des PR, seit dem Abend des 28.12.: [mutantenlisten-ohne-zeilenrauschen](mutantenlisten-ohne-zeilenrauschen-28-12-2026.md)), Zeilen in Mutantennamen (`datei:zeile` und `Regel:Zeile`) und fehlende `tests` nach den Ratschen der Kette, Grenze ist der Stand auf zug.
4. Befund, Konflikt oder etwas nicht feststellbar: Nachzug wie vorher.

Der Beleg gilt für genau diesen Kopf und diese zug-Spitze. Rückt zug vor, wird neu gerechnet. Alle anderen Tore bleiben: Kette, Urteil, Mergestatus CLEAN, Prüfungen auf zug + PR. Im Protokoll steht `MUTANTENLISTEN #n: 4 Listen am gemergten Stand in Ordnung` oder der Befund, in der Zeitzeile der Schritt `listen`. Der Handweg (`pr-mergen`) ist unverändert.

**Gerechnet an 182 Läufen aus 72 Stunden** (25.12. 06:00 bis 28.12. 06:19 UTC, echte Köpfe gegen die damalige zug-Spitze):

| Weg | Ketten gespart | Wirkung | falsch gemergt |
|---|---|---|---|
| Beleg statt Nachzug (gebaut) | 13 von 25 Nachzügen | 12 PRs wären bis zu 1706 min früher auf zug gewesen, Median 73 min | 0 |
| bis zu drei Nachzüge je Lauf (verworfen) | 0 | mit dem Beleg bleiben 3 Fälle, in denen der eine Platz belegt war | 0 |

Mehr Nachzüge je Lauf sparen keine Kette, sie starten nur mehrere zugleich. Gewartet wird meist nicht am Platz: 75 der 115 Zeilen `NACHZUG WARTET` nannten die laufende Fahrt, 40 einen Kandidaten unterwegs.

Von den 13 Ketten nach dem Nachzug waren zwei rot: eine wurde von einem neuen Push abgebrochen (8426), eine riss das Größenbudget der Startseite (8447), das ein späterer Stand von zug behob. Keine wegen einer Liste.

**Verzeichnisse der Wissensdateien** (`verzeichnis-<n>.md`) sind nicht dabei. Beide Seiten hängen unten an: In allen 6 Fällen, in denen nur ein Verzeichnis im Weg stand, war das für GitHub ein Konflikt. Den löst nur der Union-Nachzug, also ein Push mit neuer Kette.

**Zeit.** Der Beleg rechnet im flachen Klon 1,3 bis 2,8 s, ohne REST-Abruf. Den Kopf holt er für das Tor „zug + PR“ mit: Ein flacher Klon lädt schon vorhandene Commits sonst jedes Mal neu (hier 12 bis 13 s), darum holt `prPfadeSeit` nur, was fehlt.

**Lücke, die bleibt.** Ohne gemeinsame Datei rechnet niemand: Schiebt ein PR eine Quelle, auf die eine neue Liste von zug zeigt, wird zug nach dem Merge rot. Das war vorher so.

Tests: `tools/zug-listen-stand.test.mjs` (je Bedingung ein Fall, in dem jede Seite für sich in Ordnung ist), `tools/nacht-merger-listen.test.mjs` (die drei PRs durch den ganzen Lauf); Mutanten `tools/mutationen/zug-listen-stand.json`.
