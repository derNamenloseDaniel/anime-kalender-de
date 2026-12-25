## Disney+: beim Öffnen läuft nichts, ein Klick prüft und meldet (26.12.2026)

**Anlass.** Daniel: „beim öffnen einer titel seite soll nichts passieren. erst durch melde-button klick soll was passieren.“ Bis dahin fragte die Seite beim Öffnen von selbst jede Folge bei Disney+ ab. Der Klick danach fragte nichts neu, er schickte nur die Ergebnisse, mit fast demselben Fortschritt. Es sah aus, als sammle sie zweimal.

**Jetzt.** Ein offener Titel zeigt „▸ prüfen und melden“ (bei neuen Folgen mit den Nummern). Der Klick holt die Folgenliste, fragt je Folge einmal und meldet. Beim Öffnen fragt die Seite nur unseren Worker, was schon gemeldet ist. „Alle durchgehen“ beginnt ohne Klick, das Melden löst dort der Durchgang aus.

Stellen: `klaere` in `disney-beantwortet.js` (`sofort`), Ende von `vielleichtPruefen` in `disney.js`. Tests: `disney-ein-klick.test.cjs`, `disney.test.cjs`.

**Im selben Zug: „Prime-Liste veraltet — Erweiterung aktualisieren“ bei „Alles geprüft“** (4.32.292, die neueste Fassung). Der Knopf hielt die Liste für veraltet, sobald der Worker ein Ziel führte, das im Paket fehlte. Dieses Ziel steht aber in der Liste und läuft im Durchgang mit. Veraltet heißt jetzt nur noch: die Seite sagt es, und der Worker schweigt (`akPrimeListeVeraltet`).
