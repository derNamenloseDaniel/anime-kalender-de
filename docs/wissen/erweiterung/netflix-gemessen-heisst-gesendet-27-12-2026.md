## Netflix-Durchgang: „gemessen“ heißt gesendet, fehlende Staffel ist ein Urteil (27.12.2026)

Anlass: Ein Lauf endete mit „4 besucht, 4 gemessen, 0 warten auf Übernahme“, beim Worker kam nur SpongeBob (70155547) an. Lukas, die Spinne (81691739), Miraculous (80164216) und Pettersson und Findus (80227705) hatten nichts geschickt.

**Ursache der Zahl:** `selbstStartenSchritt` trug jeden abgearbeiteten Titel in `fertigeTitel` ein, auch einen weiter offenen. Der Endbericht zählte diese Menge als „gemessen“ und strich ihre Titel samt Grund aus „übersprungen“.

**Zählung seitdem** (`akNetflixBilanz`, `netflix-uebernahme.js`):
- „gemessen“ sind nur Titel in `gesendeteTitel` (`ak-netflix-gesendet` im `sessionStorage`): Der Worker hat in diesem Lauf eine Meldung angenommen. Eintragen darf nur eine Stelle, die seine Bestätigung gelesen hat.
- Jeder besuchte Titel steht genau einmal da: gemessen, nicht bei Netflix oder ein Grund. Ohne vermerkten Grund heißt er „ohne Ergebnis“.
- „NICHTS GEMESSEN“ bleibt aus, wenn mindestens ein Titel eine Antwort hat (`AUSKUNFT`: Erinnern-Knopf, schon gemessen, fehlende Staffel, nicht bei Netflix).
- Vorfall `durchgang-zaehlung`: dieselben Zahlen, dazu `titel` mit den Kennungen je Grund, solange der Text unter 500 Zeichen bleibt (der Worker kürzt dort).

**Beleg je Titel:** `akNetflixAusgangMerken` hält fest, was die Staffelläufe ergaben (Läufe, nicht gestartet, gelesen, ohne Ton, abgelehnt, gesendet, Grund). Es steht in der Spur „Titel fertig“ und im Diagnosebericht unter `durchgang.ausgaenge`. Warum Miraculous und Pettersson und Findus nichts schickten, ist nicht belegt; möglich sind „Staffel nicht erkannt“ und „Ton nicht lesbar“. Der nächste Lauf zeigt es.

**„Staffel gibt es bei Netflix nicht“:** Teilen sich zwei Titel eine Adresse, hängt die Prüfliste den zweiten mit `ausserhalb: true` hinter Netflix' Staffeln an. Führt die Seite diese Nummer nicht, kann der Durchgang ihn nie messen und kam jeden Tag wieder.
- `akNetflixStaffelFehlt` urteilt nur, wenn alle offenen Staffeln `ausserhalb` sind und die Seite mindestens so viele Staffeln zeigt, wie die Prüfliste von Netflix kennt.
- Das Urteil läuft über die Zurückstellungen (`?zurueck=1`, eine Zeile je Anbieter). Es gilt, bis sich `zurueckMerkmal` ändert (Zahl der Netflix-Staffeln, alle offenen Staffeln, Wiedervorlage), und verlängert sich alle 30 Tage ohne Besuch. Liste, Knopf, Endkasten und Worker (`GRUND_STAFFEL_FEHLT`) zählen den Titel nirgends mit.
- **Nicht `staffelWegMelden`:** Diese Meldung nimmt dem Titel den Netflix-Weg. Die fehlende Nummer sagt aber nur etwas über die Staffelliste: Auf der Seite von „Lukas“ lief gerade die Serie des angehängten Titels (PR 8446).

Tests: `netflix-durchgang-bilanz.test.cjs`, `tools/worker-netflix-zurueck.test.ts`; Mutanten `tools/mutationen/netflix-gemessen-heisst-gesendet.json`.
