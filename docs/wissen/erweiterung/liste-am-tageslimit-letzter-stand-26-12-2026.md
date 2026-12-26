## Prüfliste am Tageslimit: letzter bekannter Stand statt eigener Rechnung (26.12.2026)

**Anlass:** Netflix zeigte nach dem Neuladen „68 Titel zu prüfen“, offen waren 3. Der Worker antwortete auf `?stand=1` mit 429 (Lese-Deckel).

**Ursache:** Ohne Stand rechnet `fertig()` in `melder.js` aus dem Paket: Offen ist jede Folge, die nicht einzeln gemeldet ist. TMDB nennt oft mehr Folgen, als Netflix hat (Angelo!: E27–338), und die Liste führt Titel, deren Meldung noch auf die Übernahme wartet. Prime und Disney+ haben denselben Rückfall.

**Jetzt:** `tageslimit.js` umhüllt ohnehin jeden Abruf an den Worker. Es merkt die letzte gute Antwort auf `?stand=1` (`akLetzterPruefstand`, rund 10 KB) und liefert sie bei 429 und 5xx aus, für alle drei Anbieter. Der Kopf der Netflix- und Prime-Liste nennt den Grund und die Uhrzeit: „Tageslimit erreicht, weiter ab 01:00 · Liste von 18:22“.

**Grenze:** Ein Titel, der nach dem gemerkten Stand neu auf die Liste kam, fehlt bis zum nächsten frischen Stand. Das ist unschädlich, weil Meldungen in dieser Zeit ohnehin abgewiesen werden. Ohne gemerkten Stand (Neuinstallation) bleibt der alte Rückfall.
