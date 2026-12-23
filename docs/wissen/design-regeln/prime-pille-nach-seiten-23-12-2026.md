## Prime-Pille nach Seiten, einheitliche Zeichen (23.12.2026)

Anlass (Daniel, DRAMAtical Murder): drei Knöpfe zur selben Prime-Seite, verteilt auf „Abo“ und „Weitere Anbieter“, derselbe Kanal einmal „Aniverse-Kanal“, einmal „Prime Video (Aniverse)“. Baut auf [eine-pille-je-anbieter-und-bereich](eine-pille-je-anbieter-und-bereich-22-12-2026.md) auf.

- **Name:** immer „Prime Video“. Den Zugang sagen Zeichen, überall dieselben (`prime-zugaenge.tsx`): blau mit Haken „In Prime enthalten“, gelb „X-Kanal“, neutral „Kauf / Leihe“. „nur mit X-Kanal“, „auch per Kanal“ und „Prime-Abo“ gibt es nicht mehr.
- **„In Prime enthalten“ nur mit Beleg:** `imPrimeAbo` setzt der Bau (`setzePrimeZugaenge`), wenn die jüngste Prüfung der Seite „Prime“ unter den Abos nennt. Ein fehlender Kanal belegt nichts: Von 363 Prime-Wegen ohne Kanal waren 202 in Prime, 104 nur über Kanäle, 57 ohne Angabe.
- **Ein Knopf je Seite:** Wege mit derselben Adresse stehen als Zeilen in einem Knopf (`SeitenKnopf`), Pfeil rechts. Sagen sie dasselbe, wird eine Zeile mit mehreren Zeichen daraus; bleibt nur eine, ist es die kompakte Pille. Mehrere Seiten: mehrere Knöpfe, „In Prime enthalten“ zuerst.
- **Bereich:** Ein Anbieter mit belegtem Abo-Weg oder Termin wird nicht aufgeteilt, seine offenen Wege stehen dabei mit „Sprache offen“, die belegten tragen dort „✓ Deutsch“. Ein Kaufweg auf der Abo-Seite steht im Abo, sonst unter „Kauf / Leihe“.
- **Termin:** entfällt, wenn ein Weg oder gebündelter Bezugsweg den Kanal schon nennt.

Tägliche Prüfung: DD-45 meldet auch zwei Knöpfe eines Anbieters zur selben Seite (0 am 23.12.). Tests: `check-pille-je-anbieter.ts`, `check-pille-je-shop.ts`, `check-stream-pillen-sichtbar.ts`, `check-prime-kanal-abos.ts`.
