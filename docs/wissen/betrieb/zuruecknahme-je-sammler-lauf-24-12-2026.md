## Rücknahme trifft nur den Sammler-Lauf, der `main` rot macht (24.12.2026)

**Anlass 17.12.2026** (Bestandsbau 49976074928): Der aniSearch-Fund `420c9936` war im eigenen Probebau grün. Während er lief, kam der Stundenlauf `accf7dee` (Sendezeiten, ohne Probebau) auf `main`; zusammen widersprachen sie sich (Titel 213752: Crunchyroll deutsch, aniSearch „Geplant“). Eine Viertelstunde später reichte der Tageslauf `9dd4dcb5` ein, sein Probebau war aus demselben Grund rot wie `main`, der Fund ging als „geerbt“ durch. Der Schritt „Sammler-Stand seit dem letzten grünen Bau zurücknehmen“ nahm danach beide Läufe zurück, 30 Dateien, samt Lesestand der Sammelartikel. Am 18.12. dasselbe mit vier Läufen (`514a3c91` war die Ursache).

**Warum alle:** Die enge Auswahl nach Titeln (`tools/sammler-herkunft.mjs`) braucht die Schuldigenliste, und die schreibt nur `tools/commit-data.sh`. Bricht schon `data:build` ab, gibt es keine.

**Jetzt** (`einzelneLaeufe` in `tools/sammler-zuruecknehmen.mjs`): Ohne enge Auswahl geht jeder Lauf für sich zurück, bis einer als Ursache belegt ist. Beleg heißt: mit allen Läufen bricht der Bau ab, ohne diesen ist er grün und ausgeliefert.

- Ein Lauf geht als Ganzes zurück, dazu jeder spätere, der auf einer seiner Dateien aufbaut. Nur `data/source-health.json` verbindet keine Läufe und bleibt stehen.
- Reihenfolge: kleinste Menge zuerst, unter gleichen der älteste. Läufe vor einer früheren Rücknahme in der Spanne zählen nicht.
- Alle zusammen wie bisher, wenn kein einzelner genügt, der Datensatz auch mit allen baut (rot ist dann erst eine Prüfung danach) oder weniger als 32 Minuten Jobfrist bleiben; 20 davon sind für „alle“ reserviert (gemessen an 60 roten Läufen vom 12. bis 22.12.2026: höchstens 19:16 min).
- Log: Zeile „Sammler-Zurücknahme einzeln: …“ mit jedem Versuch, dazu eine Warnung mit Zahl, Grund und den erhaltenen Läufen.

**Nicht abgedeckt:** Rot erst in den Prüfungen nach dem Bau, 58 der 60 gemessenen Fälle. Dort greift die Schuldigenliste oder „alle“; für Einzelversuche fehlt meist die Zeit.

Tests: `tools/sammler-einzeln.test.mjs`, Mutanten `tools/mutationen/sammler-einzeln.json`.
