**Abgrenzung.** Die Wache (`delta-pruefen.mjs`) sieht Verluste zwischen zwei Ständen, die Invarianten
(`pipeline/lib/invarianten.ts`, PR 479) brechen den Bau bei innerem Widerspruch ab, `tools/daten-befund.mjs`
ist die alte Gegenprobe ohne Zweitquellen. Der Detektiv findet, was nur im Vergleich mit einer zweiten
Quelle oder über einen Zeitraum auffällt, und sagt je Regel, ob sie hart, weich oder gar nicht laufen soll.
