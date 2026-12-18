<!-- Fortsetzung von „Wie der Stand geprüft wird, ohne Daniels Rechner“ (Teil 2 von 4), Teil 1: wie-der-stand-geprueft-wird-ohne-daniels-rechner.md -->
### Die Wache läuft, Claude wertet aus — und beim nächsten Sitzungsstart lese ich beides

Seit dem 03.09.2026 gibt es dafür drei Stufen, und keine ersetzt die andere:

| Stufe | Wer | Wo das Ergebnis liegt |
|---|---|---|
| **finden** | `delta-wache.yml`, täglich 09:20 | `daniel-zum-abarbeiten/00-wache.md` |
| **auswerten** | `claude-reparatur.yml`, bei jedem Befund | `daniel-zum-abarbeiten/00-wache-auswertung.md`; Aufgabe nur im offenen Issue, keine `status.md`-Zeile (18.12.2026) |
| **durchsehen** | ich, **bei jedem Start des Clients** | im Gespräch, mit den nötigen Aufgaben |

Daniel am 03.09.2026: „die wache soll files ablegen, cloud claude soll sie prüfen
und auswerten, und du guckst am nächsten tag durch was korrekt läuft, wo es
verbesserungspotential gibt, wo es echte risiken und lücken gibt, und was
komplett falsch läuft." Auf die Rückfrage, was „nächster Tag" heißt: „meine ich
nächstes mal wenn ich auf meinem pc claude client starte."

**Also bei jedem Sitzungsstart, nicht kalendarisch.** Läuft der Client eine Woche
nicht, warten sieben Auswertungen — und die werden dann gelesen, nicht
übersprungen.

**Der Cloud-Lauf trägt seinen Befund nur als offenes Issue ein** (seit 18.12.2026, `status.md` liegt
über der Größengrenze). **Lücke:** Belegt ist
nicht, welcher Start offene Issues von selbst liest.

Ein Vorsatz, der bei jedem Sitzungsstart neu eingehalten werden muss, wird
übersehen — eine Zeile im Footer nicht. Dieselbe Überlegung wie beim Werkzeug
zum Aufräumen der roten Läufe (25.08.2026).

**Und der Dauerauftrag oben in `status.md` trägt einen Zeitstempel, keine
Häkchen** — Daniels Vorschlag, und er ist besser als der Weg darüber: „oder du
machst dir selbst ein tägliches todo, wo drin steht wann du letztes mal geprüft
hast, und wenn seitdem >24h vergangen sind prüfst du erneut und erneuerst den
timestamp."

Der Unterschied ist nicht die Bequemlichkeit, sondern die Abdeckung: Ein Eintrag,
den der Cloud-Lauf schreibt, entsteht nur bei einem **Befund**. War die Wache
grün, steht nichts da — und dass sie täglich grün ist, will man auch wissen.
Der Zeitstempel fragt unabhängig davon: Wann wurde zuletzt hingesehen?

Gerechnet wird er wie jede Zeitangabe in diesem Projekt aus zwei echten
Zeitpunkten, nie aus dem Gefühl. **Erneuert wird er nur, wenn wirklich gelesen
wurde** — sonst ist er eine Zahl, die Händewaschen behauptet, und die wäre
schlimmer als gar keine.

**Warum es die dritte Stufe überhaupt braucht.** Am 03.09.2026 hat die Wache
gemeldet „5 Urteile verloren", und ausgewertet wurde es erst, als Daniel danach
fragte. Ein Befund, den niemand liest, ist keine Wache, sondern ein Protokoll.
Und die Auswertung eines Laufs ist nicht dasselbe wie ihre Beurteilung: Der
Cloud-Lauf sieht **einen** Vorfall, ich sehe die Reihe — ob dieselbe Lücke zum
dritten Mal auftaucht, steht in keinem einzelnen Befund.

Durchgesehen wird entlang derselben vier Fragen, die auch die Auswertung
beantwortet: Was läuft korrekt, wo ist Verbesserungspotenzial, wo sind echte
Risiken und Lücken, was läuft komplett falsch.

**Zu Beginn jeder Sitzung wird deshalb der Stand abgefragt, nicht vermutet:**

```bash
gh run list --limit 8 --repo derNamenloseDaniel/anime-kalender-de
```

Dazu die beiden Dateien, die den Stand dauerhaft festhalten und im Repo liegen — sie sind auch
dann lesbar, wenn gerade kein Lauf sichtbar ist:

- **`data/source-health.json`** — je Quelle der Zeitpunkt des letzten erfolgreichen Abrufs.
  `npm run data:check` misst ihn gegen die Frist aus `pipeline/check-sources.ts` und macht den
  Lauf rot, wenn eine Quelle stumm geworden ist. **Das ist der Alarm**, und er kommt als
  Fehlermail von GitHub.
- **`public/data/meta.json`** — `generatedAt`, `titleCount`, `releaseCount`, `eventCount` des
  zuletzt ausgelieferten Datensatzes. Dieselben Zahlen stehen im Seitenfuß.
- **`public/data/eingabe-stand.json`** (seit 07.11.2026, A2a) — Abrufzeitpunkt je Sammler-Eingabe des Baus
  (19 Dateien mit eigenem Zeitstempel, Liste `EINGABEN` in `pipeline/lib/eingabe-stand.ts`) und die
  Rückschritte dieses Baus gegenüber dem vorigen. Bewusst nicht in `meta.json` (die lädt jeder Besucher);
  das Web lädt die Datei nicht, `sw.js` führt sie nicht. Ein Rückschritt druckt im Bau
  `⚠ WARNUNG Eingabestand zurück: <Eingabe> alt → neu` und erscheint über
  `check-eingabe-stand-bestand.ts` als `::warning::` des Laufs (`bestand_warnungen`). Warnung statt Abbruch,
  weil ein zurückgenommener Sammler-Stand legitim vorkommt. Nicht aufgenommen: `stand` in `anisearch-*.json`
  (Tag des Baus), `verweise-entfernt.json` (Gedächtnis des Baus), `sammelartikel-stand.json` (Sammler-Zustand, vom Bau ungelesen).
