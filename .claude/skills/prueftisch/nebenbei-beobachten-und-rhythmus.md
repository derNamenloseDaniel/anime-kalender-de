# Nebenbei beobachten und Rhythmus

*Teil des Skills `prueftisch` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei jeder Arbeit (Beobachten) und beim Festlegen des nächsten Termins.*

## Nebenbei beobachten — bei jeder Arbeit, nicht nur am Termin

Daniel, 19.10.2026: „sowas selbst beobachten und selbst solche vorschläge machen, ohne dass ich das
anmerken muss … performance, stabilität, effizienz, ideen“. Anlass: Er sah im Task-Manager 2 GB
Node-Last der Bauer auf seinem PC, bevor ich es tat. Die Termine unten fangen Trends; das hier fängt
das, was gerade vor Augen liegt.

**Wer:** ich und jeder Agent (Bauer, Prüfer, Analyst). Agenten bringen ihre Funde als „Vorschlag“
im Rückblick mit, **auch außerhalb des Auftrags**.

**Wann:** in jeder Wachphase, bei jedem Bericht, bei jeder Ausgabe, die ich ohnehin lese
(Laufzeiten, Logs, `gh pr checks`, Prozesse), und bei jeder Nachricht von Daniel. Daniels
Nachricht verrät oft, was ihn stört, auch wenn er nicht fragt.

**Liegegut (Daniel, 21.10.2026: „top prio punkte stehen gefühlt seit tagen auf queue“):** In jeder
Wachphase zwei Fragen: Hat eine Top-Prio-Zeile in `stand.md` einen Stand älter als 24 h? Liegt ein
offener PR mit Prüfer-Urteil „ändern“ oder Konflikt länger als 24 h ohne Besitzer? Beides bekommt
in derselben Wachphase einen Besitzer oder einen neuen Stand mit Datum. Anlass: PR 1454, 1403, 1394
lagen 4–5 Tage, während die Merge-Reihe nur „ok“-PRs sah.

**Linsen.** An jeder Stelle stelle ich kurz die fünf Fragen:

| Linse | Frage | Typische Signale |
|---|---|---|
| Performance | Was ist langsam oder schwer, und für wen? | Laufzeit über der Erwartung, Warten auf CI/Deploy, Last auf Daniels Rechner (CPU, RAM, Lüfter), Tokens je Ergebnis, Seitengewicht/Ladezeit live |
| Stabilität | Was bricht zufällig oder ganz? | Flakes, uhrzeit- oder reihenfolgeabhängige Tests, main rot, wiederholte Neustarts, Sperren und Kontingente |
| Effizienz | Was wird doppelt oder von Hand getan? | gleicher Fehler 2×, gleicher Handgriff 3×, Agenten warten aufeinander, Prüfung ohne neue Aussage (z. B. lokal, was die CI ohnehin fährt) |
| Last-Ort | Läuft es dort, wo es am wenigsten stört? | Schweres auf Daniels PC statt in Actions/Cloudflare, Abrufe von Daniels IP, Arbeit im Vordergrund |
| Ideen | Was brächte dem Projektziel oder Daniel mehr? | Lücke im Bestand, Nutzerwunsch zwischen den Zeilen, Werkzeug, das es anderswo schon gibt |

**Ein Signal wird zum Vorschlag**, wenn es messbar ist oder sich wiederholt. Der Vorschlag hat eine
Zeile: Befund mit Zahl, Vorschlag samt Untergrenze, Nutzen und Kosten.

**Entscheiden statt sammeln.** Jeder Vorschlag, von mir oder einem Agenten, bekommt im selben Zug
eine von drei Entscheidungen:
- **umsetzen:** sofort, wenn klein, sonst als Auftrag an einen Bauer;
- **„Als Nächstes“** in `stand.md`, mit Priorität;
- **verworfen**, mit Grund als Zeile in `lehren.md`.

Nur Geld, Außenwirkung, schwer Umkehrbares und die Umkehr einer Daniel-Entscheidung werden eine
F-Zeile. Ein Vorschlag ohne Entscheidung ist ein Fehler wie ein Bericht ohne Nachprüfung.

**Gegenprobe wöchentlich (montags, mit den Daniel-Funden):** Ich zähle die eigenen Vorschläge
(umgesetzt, verworfen) und die Daniel-Funde, die eine Linse hätte fangen müssen. Ziel: Die eigenen
Vorschläge steigen, die Daniel-Funde sinken.

## Rhythmus (fest, nicht nach Gefühl)

- **Täglich, erste Wachphase des autonomen Modus:** ein Bereich aus der Rotation unten an einen
  Analysten (Sonnet, Bericht nach `daniel-zum-abarbeiten/berichte/JJJJ-MM/prueftisch-<bereich>-<datum>.md`).
  Welcher Bereich dran ist, steht im Protokoll unten (ältester zuerst).
- **Täglich, Testlauf (seit 10.11.2026):** `node C:/code/ai/__assets/tools/alle-tests.mjs` fährt alle Tests unter
  `__assets/tools`; Rot bekommt einen Besitzer (Bauer-Auftrag oder Eintrag in `stand.md`).
- **Bei jedem Daniel-Fund sofort:** der zuständige Bereich außer der Reihe.
- **Wöchentlich (montags):** die Daniel-Funde der Woche zählen (Transkripte/`lehren.md`). Ziel ist
  null; steigt die Zahl, ist der Rhythmus zu dünn.
