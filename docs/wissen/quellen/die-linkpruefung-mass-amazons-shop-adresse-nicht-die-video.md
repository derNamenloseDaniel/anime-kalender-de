## Die Linkprüfung maß Amazons Shop-Adresse, nicht die Video-Seite

Am 18.09.2026 stand der Bau rot: `check:tote-adressen` fand Horimiya und Mob Psycho 100 mit
Adressen, die als tot belegt waren — eine Stunde, nachdem Daniel beide Seiten besucht und
gemeldet hatte. `/dp/B0CH8YTK4T` antwortet mit 404 „Seite wurde nicht gefunden",
`/gp/video/detail/B0CH8YTK4T` mit „Mob Psycho 100 – Staffel 1 ansehen". Amazon führt viele
Prime-Titel **nur** als Video-Seite.

Gemessen an einer Zufallsstichprobe der 403 als tot geführten `/dp/`-Adressen: **11 von 11**
erreichbaren lebten unter der Video-Adresse. Der Bau hatte die zugehörigen Verweise über Wochen
entfernt — lokal nachgemessen kamen danach 39 Prime-Verweise und rund 218 Kaufwege zurück.

Seitdem prüft `check-links.ts` einen `/dp/`-404 an der Video-Seite derselben Kennung nach —
**nur als zweiten Versuch**, denn DVDs und Blu-rays gibt es nur unter `/dp/`. Die alten Befunde
sind auf `unklar` zurückgestuft.

**Die Prüffrage bei jedem Befund „tot":** *Habe ich die Seite gefragt, die ein Besucher öffnet —
oder eine andere Form derselben Kennung?* Ein Anbieter mit zwei Adressformen antwortet nicht für
beide gleich.

**„Echte Auskunft“ des Link-Checks (25.10.2026):** Eine Regel, `istAuskunft` in `pipeline/lib/link-befund.ts`
(dort auch `istTot`: 404/region). Als Auskunft zählt ein HTTP-Status unter 500 außer 403/429, dazu
`region`; 5xx (503 = Dienst nicht erreichbar), `unklar`, `timeout`, `fehler` zählen nicht. Ein Lauf, der
nur 5xx liefert, meldet „nur Nichtauskünfte“ statt gesund. Stand `data/link-check.json`: 96 Einträge mit 503.
Ein 5xx-Befund wird beim nächsten Lauf fällig (`istFaellig` in `link-befund.ts`, wie `unklar`), nicht erst nach 30 Tagen. Drankommen heißt das noch nicht: der Wochenlauf in `refresh-weekly.yml` nimmt mit `--limit 400` die ältesten `geprueftAm` zuerst, und 5xx hat keinen Vorrang. Stand 25.10.2026 kommt keiner der 75 neu fälligen 503-Links in den nächsten Lauf (3.197 ältere stehen davor); die Änderung wirkt erst, wenn der Rückstand abgebaut ist. Alle 96 503-Befunde sind `www.amazon.de` (Bot-Abwehr, kein Ausfall) und zählen nicht für `SPERR_SCHWELLE` (zählt nur `unklar`).
